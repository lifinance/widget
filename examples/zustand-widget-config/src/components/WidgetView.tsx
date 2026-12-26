import { LiFiWidget } from '@lifi/widget'
import { useWidgetConfig } from '../store/useWidgetConfig.ts'

export function WidgetView() {
  const { config } = useWidgetConfig()
  return (
    <LiFiWidget
      integrator="vite-example"
      apiKey="YOUR_LIFI_API_KEY"
      config={config}
    />
  )
}
