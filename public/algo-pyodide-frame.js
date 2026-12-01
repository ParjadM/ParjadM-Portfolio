// Runs in a sandboxed frame with an opaque origin. Only the expected parent
// can pass in the static worker source and the dedicated message port.
const parentOrigin = new URL(document.currentScript.src).origin

function connect(event) {
  if (event.source !== window.parent || event.origin !== parentOrigin
    || event.data?.type !== 'python-runner-connect' || typeof event.data.source !== 'string'
    || event.ports.length !== 1) return

  window.removeEventListener('message', connect)
  const [port] = event.ports
  const url = URL.createObjectURL(new Blob([event.data.source], { type: 'text/javascript' }))
  try {
    const worker = new Worker(url, { name: 'algo-memorizer-pyodide' })
    worker.onmessage = ({ data }) => port.postMessage(data)
    worker.onerror = () => port.postMessage({ type: 'bridge-error' })
    port.onmessage = ({ data }) => worker.postMessage(data)
  } catch {
    port.postMessage({ type: 'bridge-error' })
  } finally {
    URL.revokeObjectURL(url)
  }
}

if (window.parent !== window) {
  window.addEventListener('message', connect)
  window.parent.postMessage({ type: 'python-runner-ready' }, parentOrigin)
}
