import { RUNNER_LIMITS, truncateOutput } from './runnerTypes.js'

function makeRequestId() {
  return `r-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

const PYODIDE_ASSETS = 'https://cdn.jsdelivr.net/pyodide/v0.27.7/full/'
const RUNNER_STATUSES = new Set(['ok', 'limit', 'runtime'])

function runnerResult(payload, maxResults) {
  return {
    passed: payload?.passed === true,
    results: Array.isArray(payload?.results) ? payload.results.slice(0, maxResults).map(row => ({
      id: truncateOutput(row?.id, 128),
      name: truncateOutput(row?.name, 128),
      visible: row?.visible !== false,
      passed: row?.passed === true,
      error: truncateOutput(row?.error),
      output: truncateOutput(row?.output),
    })) : [],
    error: truncateOutput(payload?.error),
    status: RUNNER_STATUSES.has(payload?.status) ? payload.status : 'runtime',
  }
}

/** Create a classic blob worker in an opaque frame so it cannot access site storage or APIs. */
function spawnPyodideWorker() {
  const frame = document.createElement('iframe')
  const channel = new MessageChannel()
  const abort = new AbortController()
  const queued = []
  let connected = false
  const worker = {
    onmessage: null,
    onerror: null,
    postMessage(message) {
      if (connected) channel.port1.postMessage(message)
      else queued.push(message)
    },
    terminate() {
      abort.abort()
      window.removeEventListener('message', connect)
      channel.port1.close()
      if (!connected) channel.port2.close()
      queued.length = 0
      frame.remove()
    },
  }

  async function connect(event) {
    if (event.source !== frame.contentWindow || event.origin !== 'null'
      || event.data?.type !== 'python-runner-ready') return
    window.removeEventListener('message', connect)
    try {
      const response = await fetch('/algo-pyodide-worker.js', { signal: abort.signal, credentials: 'omit' })
      if (!response.ok) throw new Error('Python worker could not be loaded')
      const source = await response.text()
      if (abort.signal.aborted) return

      // Opaque origins cannot be named as a target. The validated frame transfers
      // a dedicated port, so Python code never communicates in the window bus.
      frame.contentWindow.postMessage({ type: 'python-runner-connect', source }, '*', [channel.port2])
      connected = true
      for (const message of queued) channel.port1.postMessage(message)
      queued.length = 0
    } catch {
      if (!abort.signal.aborted) worker.onerror?.(new Error('Python worker could not be loaded'))
    }
  }

  channel.port1.onmessage = (event) => {
    if (event.data?.type === 'bridge-error') worker.onerror?.(new Error('Python worker failed'))
    else worker.onmessage?.(event)
  }
  channel.port1.onmessageerror = () => worker.onerror?.(new Error('Python runner response was invalid'))

  // The only executable scripts and network resources in the sandbox are the
  // same-origin bridge and the pinned Pyodide runtime. Blob workers inherit CSP.
  const bridge = new URL('/algo-pyodide-frame.js', window.location.origin).href
  const policy = `default-src 'none'; script-src ${bridge} ${PYODIDE_ASSETS} 'wasm-unsafe-eval'; connect-src ${PYODIDE_ASSETS}; worker-src blob:; base-uri 'none'; form-action 'none'`
  frame.hidden = true
  frame.title = 'Python execution runtime'
  frame.setAttribute('sandbox', 'allow-scripts')
  frame.referrerPolicy = 'no-referrer'
  frame.srcdoc = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${policy}"><script src="${bridge}"></script>`
  window.addEventListener('message', connect)
  document.body.append(frame)
  return worker
}

/**
 * Pyodide-backed PythonRunner.
 * - Executes only inside a Web Worker
 * - Timeouts terminate + recreate the worker
 * - reset() clears the Python env (or recreates worker after timeout)
 *
 * @param {{ createWorker?: () => Worker }} [options]
 * @returns {import('./runnerTypes.js').PythonRunner}
 */
export function createPyodidePythonRunner(options = {}) {
  const createWorker = options.createWorker || (() => spawnPyodideWorker())

  /** @type {Worker | null} */
  let worker = null
  let disposed = false
  let generation = 0
  /** @type {Map<string, { resolve: Function, reject: Function, timer?: ReturnType<typeof setTimeout> }>} */
  const pending = new Map()

  function clearPending(errorMessage) {
    for (const [id, entry] of pending) {
      if (entry.timer) clearTimeout(entry.timer)
      entry.reject(new Error(errorMessage || 'Runner cancelled'))
      pending.delete(id)
    }
  }

  function attachWorker(w) {
    worker = w
    w.onmessage = (event) => {
      const data = event.data || {}
      const entry = pending.get(data.requestId)
      if (!entry) return
      if (entry.timer) clearTimeout(entry.timer)
      pending.delete(data.requestId)
      if (data.type === 'error') {
        entry.reject(new Error(data.error || 'Worker error'))
        return
      }
      if (data.type === 'ready') {
        entry.resolve(true)
        return
      }
      if (data.type === 'result') {
        entry.resolve(data.payload)
        return
      }
      entry.reject(new Error(`Unexpected worker message: ${data.type}`))
    }
    w.onerror = (err) => {
      clearPending(err?.message || 'Worker crashed')
      terminateWorker()
    }
  }

  function terminateWorker() {
    if (!worker) return
    try {
      worker.terminate()
    } catch { /* ignore */ }
    worker = null
    generation += 1
  }

  function recreateWorker() {
    terminateWorker()
    clearPending('Worker restarted')
    const w = createWorker()
    attachWorker(w)
    return w
  }

  function callWorker(type, payload = {}, timeoutMs = RUNNER_LIMITS.defaultTimeoutMs) {
    if (disposed) return Promise.reject(new Error('Runner disposed'))
    if (!worker) recreateWorker()

    const requestId = makeRequestId()
    const gen = generation

    return new Promise((resolve, reject) => {
      const entry = {
        resolve: (value) => {
          if (generation !== gen && type === 'run') {
            // Stale generation after timeout recreate
            reject(new Error('Worker was restarted'))
            return
          }
          resolve(value)
        },
        reject,
        timer: undefined,
      }

      if (timeoutMs > 0) {
        entry.timer = setTimeout(() => {
          if (!pending.has(requestId)) return
          pending.delete(requestId)
          terminateWorker()
          try {
            recreateWorker()
          } catch { /* ignore */ }
          reject(Object.assign(new Error('Execution timed out'), { code: 'TIMEOUT' }))
        }, timeoutMs)
      }

      pending.set(requestId, entry)
      try {
        worker.postMessage({ type, requestId, ...payload })
      } catch (err) {
        if (entry.timer) clearTimeout(entry.timer)
        pending.delete(requestId)
        reject(err)
      }
    })
  }

  return {
    kind: 'pyodide',

    async init() {
      if (disposed) throw new Error('Runner disposed')
      if (!worker) recreateWorker()
      // First Pyodide download can take a while
      await callWorker('init', {}, 120_000)
    },

    async reset() {
      if (disposed) return
      if (!worker) {
        recreateWorker()
        return
      }
      try {
        await callWorker('reset', {}, 15_000)
      } catch {
        // If reset hangs/fails, hard recreate
        recreateWorker()
      }
    },

    async runTests({ code, testCases, timeoutMs = RUNNER_LIMITS.defaultTimeoutMs }) {
      if (disposed) {
        return { passed: false, results: [], error: 'Runner disposed', status: 'runtime' }
      }
      if (String(code || '').length > RUNNER_LIMITS.maxCodeLength) {
        return {
          passed: false,
          results: [],
          error: 'Code exceeds maximum length',
          status: 'limit',
        }
      }

      try {
        if (!worker) {
          await this.init()
        }
        const cases = Array.isArray(testCases) ? testCases : []
        const payload = await callWorker(
          'run',
          {
            code: String(code || ''),
            testCases: cases,
          },
          timeoutMs,
        )
        return runnerResult(payload, cases.length)
      } catch (err) {
        const timedOut = err?.code === 'TIMEOUT' || /timed out/i.test(String(err?.message || ''))
        return {
          passed: false,
          results: [],
          error: truncateOutput(err?.message || 'Runtime error'),
          status: timedOut ? 'timeout' : 'runtime',
        }
      }
    },

    dispose() {
      disposed = true
      clearPending('Runner disposed')
      terminateWorker()
    },
  }
}
