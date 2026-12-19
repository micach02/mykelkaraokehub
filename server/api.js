// HTTP API for the karaoke app, as a connect-style middleware
// (req, res, next). Used by the Vite dev/preview servers via vitePlugin.js.
//
//   GET  /api/status                          server + YouTube status, LAN addresses
//   GET  /api/embed-check                     tiny page for the YouTube Premium check (iframe)
//   GET  /api/youtube/search?q=&mode=live|full|cache   karaoke search (see youtubeSearch.js)
//   GET  /api/youtube/recent                  recent searches (free to repeat)
//   POST /api/rooms                           create a room (TV) → { code, hostToken }
//   GET  /api/rooms/:code                     room info
//   GET  /api/rooms/:code/events              SSE stream (?role=host&token=… or ?role=remote)
//   POST /api/rooms/:code/state               TV publishes its queue (header X-Host-Token)
//   POST /api/rooms/:code/commands            phone sends a command
//   POST /api/rooms/:code/mic                 phone mic: pitch analysis for the TV's score

import { ApiError, openEventStream, readJson, sendError, sendJson } from './http.js'
import { getLanOrigins, portFromHostHeader } from './network.js'

const ROOM_ROUTE = /^\/api\/rooms\/([^/]+)(?:\/(events|state|commands|mic))?$/

// hasStorageAccess(): can this embedded page use its unpartitioned cookies?
// (Where it's missing, a cookie write/read stands in.)
const EMBED_CHECK_PAGE = `<!doctype html><meta charset="utf-8"><title>check</title><script>
(async () => {
  let ok = null
  try { if (document.hasStorageAccess) ok = await document.hasStorageAccess() } catch (e) { ok = null }
  if (ok === null) {
    try { document.cookie = 'mkh_check=1; Max-Age=60; SameSite=None; Secure'; ok = document.cookie.includes('mkh_check=1') } catch (e) { ok = false }
  }
  parent.postMessage({ type: 'mkh-embed-check', ok: ok === true }, '*')
})()
</script>`

export function createKaraokeApi({ youtube, rooms, getLanOriginsFn = getLanOrigins }) {
  async function handle(req, res) {
    const url = new URL(req.url, 'http://localhost')
    const { pathname, searchParams } = url
    const method = req.method ?? 'GET'

    if (pathname === '/api/status' && method === 'GET') {
      const port = portFromHostHeader(req.headers.host)
      return sendJson(res, 200, { ok: true, youtube: youtube.status(), lanOrigins: getLanOriginsFn(port) })
    }

    // YouTube Premium check: loaded in a hidden iframe by the web app (another
    // site), it reports whether this browser lets embedded sites use their
    // normal cookies, which is what YouTube's player needs to see a Premium
    // sign-in. Its only message goes back to the page that embeds it.
    if (pathname === '/api/embed-check' && method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(EMBED_CHECK_PAGE)
      return undefined
    }

    if (pathname === '/api/youtube/search' && method === 'GET') {
      const result = await youtube.search(searchParams.get('q'), {
        mode: searchParams.get('mode') ?? 'full',
        cacheOnly: searchParams.get('cacheOnly') === '1',
      })
      return sendJson(res, 200, result)
    }

    if (pathname === '/api/youtube/recent' && method === 'GET') {
      return sendJson(res, 200, { queries: youtube.recent() })
    }

    if (pathname === '/api/rooms' && method === 'POST') {
      // Optional body { code, hostToken }: the TV's room before a restart.
      return sendJson(res, 201, rooms.createRoom(await readJson(req)))
    }

    const match = ROOM_ROUTE.exec(pathname)
    if (match) {
      const [, code, action] = match
      if (!action && method === 'GET') return sendJson(res, 200, rooms.getRoomInfo(decodeURIComponent(code)))

      if (action === 'events' && method === 'GET') {
        const role = searchParams.get('role')
        const token = searchParams.get('token')
        // Validate before opening the stream so errors come back as JSON.
        if (role === 'host') rooms.assertHost(code, token)
        else if (role === 'remote') rooms.getRoomInfo(code)
        else throw new ApiError(400, 'bad-role', 'role must be host or remote.')
        const stream = openEventStream(res)
        if (role === 'host') rooms.attachHost(code, token, stream)
        else rooms.attachRemote(code, stream)
        return undefined
      }

      if (action === 'state' && method === 'POST') {
        const body = await readJson(req)
        rooms.publishState(code, req.headers['x-host-token'], body)
        return sendJson(res, 200, { ok: true })
      }

      if (action === 'commands' && method === 'POST') {
        const body = await readJson(req)
        const command = rooms.sendCommand(code, body)
        return sendJson(res, 202, { ok: true, type: command.type })
      }

      if (action === 'mic' && method === 'POST') {
        rooms.sendMic(code, await readJson(req))
        return sendJson(res, 202, { ok: true })
      }
    }

    throw new ApiError(404, 'not-found', 'Unknown API endpoint.')
  }

  return {
    middleware(req, res, next) {
      if (!req.url?.startsWith('/api/')) return next()
      handle(req, res).catch((error) => {
        if (!res.headersSent) sendError(res, error)
        else res.end()
      })
      return undefined
    },
    close() {
      youtube.close?.()
      rooms.close?.()
    },
  }
}
