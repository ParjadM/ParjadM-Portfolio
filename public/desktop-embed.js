const frame = document.querySelector('iframe')

function navigate() {
  if (window.parent === window) return
  frame.removeAttribute('src')
  try {
    const url = new URL(decodeURIComponent(location.hash.slice(1)))
    if (url.protocol !== 'https:' || url.username || url.password || url.origin === location.origin) return
    frame.src = url.href
  } catch { /* Leave invalid navigations blank. */ }
}

window.addEventListener('hashchange', navigate)
navigate()
