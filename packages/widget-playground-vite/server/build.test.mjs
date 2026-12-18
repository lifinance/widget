import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { resolveConfig } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const resolveBuild = (mode) =>
  resolveConfig({ root, mode, logLevel: 'silent' }, 'build')

test('the private build refuses a browser API key and development still accepts one', async (t) => {
  const prior = process.env.VITE_API_KEY
  t.after(() => {
    if (prior === undefined) {
      delete process.env.VITE_API_KEY
    } else {
      process.env.VITE_API_KEY = prior
    }
  })
  process.env.VITE_API_KEY = 'browser-only-test-value'
  await assert.rejects(resolveBuild('authenticated'), /VITE_API_KEY/)
  await assert.doesNotReject(resolveBuild('dev'))
  process.env.VITE_API_KEY = ''
  const publicConfig = await resolveBuild('production')
  const privateConfig = await resolveBuild('authenticated')
  assert.equal(publicConfig.build.outDir, 'dist')
  assert.equal(privateConfig.build.outDir, 'dist-authenticated')
})
