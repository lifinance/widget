import { describe, expect, it } from 'vitest'
import type { WidgetLightConfig } from '../shared/protocol.js'
import { assertWidgetLightConfig } from './assertWidgetLightConfig.js'

describe('WidgetLight required configuration', () => {
  it('requires an API key before creating the iframe', () => {
    expect(() =>
      assertWidgetLightConfig({ integrator: 'test' } as WidgetLightConfig)
    ).toThrow('Required property "apiKey" is missing.')
  })

  it('rejects a whitespace-only API key', () => {
    expect(() =>
      assertWidgetLightConfig({ integrator: 'test', apiKey: '   ' })
    ).toThrow('Required property "apiKey" is missing.')
  })

  it('accepts an integrator and API key', () => {
    expect(() =>
      assertWidgetLightConfig({ integrator: 'test', apiKey: 'test' })
    ).not.toThrow()
  })
})
