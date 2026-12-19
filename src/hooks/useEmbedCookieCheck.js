import { useCallback, useEffect, useState } from 'react'
import { apiUrl, IS_HOSTED_SERVER } from '../services/apiClient'

// The karaoke server is another site, like YouTube's player: a tiny page of
// its own (/api/embed-check), embedded here, says whether this browser lets
// embedded sites use their normal cookies. YouTube's player needs exactly
// that to see a Premium sign-in (and skip ads).
const CHECK_TIMEOUT_MS = 20000 // the free server may need a moment to wake

// status: 'checking' | 'allowed' | 'blocked' | 'unknown'
//   unknown: couldn't check (server unreachable, or the app and its server
//   share one address, e.g. at home on http://localhost).
export function useEmbedCookieCheck(enabled) {
  const [status, setStatus] = useState(IS_HOSTED_SERVER ? 'checking' : 'unknown')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!enabled || !IS_HOSTED_SERVER) return undefined
    setStatus('checking')
    const src = apiUrl('/api/embed-check')
    const origin = new URL(src, window.location.href).origin
    const frame = document.createElement('iframe')
    frame.hidden = true
    frame.title = 'YouTube Premium check'
    frame.src = src
    const onMessage = (event) => {
      if (event.origin !== origin || event.data?.type !== 'mkh-embed-check') return
      setStatus(event.data.ok === true ? 'allowed' : 'blocked')
      cleanup()
    }
    const timer = window.setTimeout(() => {
      setStatus('unknown')
      cleanup()
    }, CHECK_TIMEOUT_MS)
    function cleanup() {
      window.clearTimeout(timer)
      window.removeEventListener('message', onMessage)
      frame.remove()
    }
    window.addEventListener('message', onMessage)
    document.body.appendChild(frame)
    return cleanup
  }, [enabled, attempt])

  const recheck = useCallback(() => setAttempt((n) => n + 1), [])
  return { status, recheck }
}
