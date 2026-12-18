import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createPlaygroundServer } from './playground.mjs'

const password = 'local-test-password'
const authorization = `Basic ${Buffer.from(`tester:${password}`).toString('base64')}`
const config = { apiKey: 'integration-key', password }

async function start(t, upstream = async () => Response.json({ routes: [] })) {
  const calls = []
  const directory = mkdtempSync(join(tmpdir(), 'playground-test-'))
  writeFileSync(join(directory, 'index.html'), 'test app')
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  const server = createPlaygroundServer(
    { ...config, directory },
    async (url, init) => {
      calls.push({ url: String(url), ...init })
      return upstream(url, init)
    }
  )
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise((resolve) => server.close(resolve)))
  const origin = `http://127.0.0.1:${server.address().port}`
  const post = (path, headers = {}) =>
    fetch(`${origin}/api/v1/${path}`, {
      method: 'POST',
      headers: {
        authorization,
        origin,
        'content-type': 'application/json',
        ...headers,
      },
      body: '{"fromChainId":1776}',
    })
  return { calls, origin, post }
}

test('the private app requires independent tester credentials and a server key', () => {
  assert.throws(
    () => createPlaygroundServer({ password }),
    /PLAYGROUND_API_KEY/
  )
  assert.throws(
    () => createPlaygroundServer({ apiKey: 'integration-key' }),
    /PLAYGROUND_PASSWORD/
  )
  assert.throws(
    () => createPlaygroundServer({ apiKey: password, password }),
    /separate/
  )
})

test('anonymous and cross-origin requests never reach LI.FI', async (t) => {
  const { post, calls, origin } = await start(t)
  assert.equal((await fetch(`${origin}/`)).status, 401)
  const app = await fetch(`${origin}/`, { headers: { authorization } })
  assert.equal(await app.text(), 'test app')
  assert.equal(
    (await post('advanced/routes', { authorization: 'Basic incorrect' }))
      .status,
    401
  )
  assert.equal(
    (await post('advanced/routes', { origin: 'https://other.example' })).status,
    403
  )
  assert.equal(calls.length, 0)
})

test('routes and step creation get the same server identity and no browser credentials', async (t) => {
  const { post, calls } = await start(t)
  for (const path of [
    'advanced/routes',
    'advanced/stepTransaction?jitoBundle=true',
  ]) {
    const response = await post(path, {
      'x-lifi-api-key': 'browser-value',
      cookie: 'app=private',
      'x-lifi-integrator': 'li.fi-playground',
    })
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { routes: [] })
    const call = calls.at(-1)
    assert.equal(call.url, `https://li.quest/v1/${path}`)
    assert.equal(call.method, 'POST')
    assert.equal(call.redirect, 'error')
    const headers = new Headers(call.headers)
    assert.equal(headers.get('x-lifi-api-key'), config.apiKey)
    assert.equal(headers.get('x-lifi-integrator'), 'li.fi-playground')
    assert.equal(headers.has('cookie'), false)
    assert.equal(headers.has('authorization'), false)
    assert.equal(String(call.body), '{"fromChainId":1776}')
  }
})

test('metadata stays public and unsupported writes are rejected', async (t) => {
  const { origin, post, calls } = await start(t)
  const response = await fetch(`${origin}/api/v1/chains?chainTypes=EVM`, {
    headers: { authorization },
  })
  assert.equal(response.status, 200)
  assert.equal(calls[0].url, 'https://li.quest/v1/chains?chainTypes=EVM')
  assert.equal(new Headers(calls[0].headers).has('x-lifi-api-key'), false)
  assert.equal((await post('other')).status, 404)
  assert.equal(calls.length, 1)
})

test('upstream errors keep their status and never forward private headers', async (t) => {
  const { post } = await start(t, async () =>
    Response.json(
      { message: 'slow down' },
      {
        status: 429,
        headers: { 'retry-after': '60', 'set-cookie': 'upstream=value' },
      }
    )
  )
  const response = await post('advanced/routes')
  assert.equal(response.status, 429)
  assert.equal(response.headers.get('retry-after'), '60')
  assert.equal(response.headers.get('set-cookie'), null)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  assert.deepEqual(await response.json(), { message: 'slow down' })
})

test('the widget gas suggestion includes a chain ID and stays public', async (t) => {
  const { origin, calls } = await start(t)
  const response = await fetch(
    `${origin}/api/v1/gas/suggestion/1776?fromChain=42161`,
    { headers: { authorization } }
  )
  assert.equal(response.status, 200)
  assert.equal(
    calls[0].url,
    'https://li.quest/v1/gas/suggestion/1776?fromChain=42161'
  )
  assert.equal(new Headers(calls[0].headers).has('x-lifi-api-key'), false)
})

test('a non-JSON request does not use the key', async (t) => {
  const { post, calls } = await start(t)
  assert.equal(
    (await post('advanced/routes', { 'content-type': 'text/plain' })).status,
    415
  )
  assert.equal(calls.length, 0)
})

test('a failed upstream request returns a generic error', async (t) => {
  const { post } = await start(t, async () => {
    throw new Error('test failure')
  })
  const response = await post('advanced/routes')
  assert.equal(response.status, 502)
  assert.equal(await response.text(), '')
})
