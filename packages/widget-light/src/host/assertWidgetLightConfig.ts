import type { WidgetLightConfig } from '../shared/protocol.js'

export function assertWidgetLightConfig(config: WidgetLightConfig): void {
  if (!config.integrator?.trim()) {
    throw new Error('Required property "integrator" is missing.')
  }
  if (!config.apiKey?.trim()) {
    throw new Error('Required property "apiKey" is missing.')
  }
}
