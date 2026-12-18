import { timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { fileURLToPath } from 'node:url'
import sirv from 'sirv'

const dist = fileURLToPath(new URL('../dist-authenticated/', import.meta.url))
const protectedPaths = new Set([
  '/v1/advanced/routes',
  '/v1/advanced/stepTransaction',
])
const metadataPaths = new Set([
  '/v1/chains',
  '/v1/connections',
  '/v1/status',
  '/v1/token',
  '/v1/tokens',
  '/v1/tools',
])

async function proxy(req, res, apiKey, upstream) {
  const url = new URL(`https://li.quest${req.url.slice('/api'.length)}`)
  const authenticated =
    req.method === 'POST' && protectedPaths.has(url.pathname)
  const metadata =
    req.method === 'GET' &&
    (metadataPaths.has(url.pathname) ||
      /^\/v1\/gas\/suggestion\/\d+$/.test(url.pathname))
  if (!authenticated && !metadata) {
    return res.writeHead(404).end()
  }

  const headers = new Headers()
  for (const name of ['x-lifi-integrator', 'x-lifi-sdk', 'x-lifi-widget']) {
    if (req.headers[name]) {
      headers.set(name, req.headers[name])
    }
  }

  let body
  if (authenticated) {
    if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
      return res.writeHead(415).end()
    }
    const chunks = []
    let size = 0
    for await (const chunk of req) {
      size += chunk.length
      if (size > 1024 * 1024) {
        return res.writeHead(413).end()
      }
      chunks.push(chunk)
    }
    body = Buffer.concat(chunks)
    headers.set('content-type', 'application/json')
    headers.set('x-lifi-api-key', apiKey)
  }

  const result = await upstream(url, {
    method: req.method,
    headers,
    body,
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
  })
  for (const name of ['content-type', 'retry-after']) {
    const value = result.headers.get(name)
    if (value) {
      res.setHeader(name, value)
    }
  }
  res.writeHead(result.status)
  if (!result.body) {
    return res.end()
  }
  await pipeline(Readable.fromWeb(result.body), res)
}

export function createPlaygroundServer(
  { apiKey, password, origin, directory = dist },
  upstream = fetch
) {
  if (!apiKey?.trim() || !password?.trim() || password === apiKey) {
    throw new Error(
      'Provide separate PLAYGROUND_API_KEY and PLAYGROUND_PASSWORD values'
    )
  }
  if (
    origin !== undefined &&
    (new URL(origin).origin !== origin || !origin.startsWith('https://'))
  ) {
    throw new Error('PLAYGROUND_ORIGIN must be an HTTPS origin')
  }

  const expected = Buffer.from(
    `Basic ${Buffer.from(`tester:${password}`).toString('base64')}`
  )
  const assets = sirv(directory, { single: true })
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    const site = origin ?? `http://127.0.0.1:${req.socket.localPort}`
    if (
      req.headers.host !== new URL(site).host ||
      (req.method === 'POST' && req.headers.origin !== site)
    ) {
      return res.writeHead(403).end()
    }
    const actual = Buffer.from(req.headers.authorization ?? '')
    if (
      actual.length !== expected.length ||
      !timingSafeEqual(actual, expected)
    ) {
      return res
        .writeHead(401, { 'WWW-Authenticate': 'Basic realm="Playground"' })
        .end()
    }

    if (!req.url.startsWith('/api/')) {
      if (!['GET', 'HEAD'].includes(req.method)) {
        return res.writeHead(405).end()
      }
      return assets(req, res)
    }
    try {
      await proxy(req, res, apiKey, upstream)
    } catch {
      if (res.headersSent) {
        res.destroy()
      } else {
        res.writeHead(502).end()
      }
    }
  })
}

if (import.meta.main) {
  const server = createPlaygroundServer({
    apiKey: process.env.PLAYGROUND_API_KEY,
    password: process.env.PLAYGROUND_PASSWORD,
    origin: process.env.PLAYGROUND_ORIGIN,
  })
  server.listen(Number(process.env.PORT ?? 4174), '127.0.0.1')
}
