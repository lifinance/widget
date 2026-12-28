import { LiFiWidget } from '@lifi/widget'
import { useWidgetConfig } from '../store/useWidgetConfig.ts'

export function WidgetView() {
  const { config } = useWidgetConfig()
  return (
    <LiFiWidget
      integrator="vite-example"
      apiKey={import.meta.env.VITE_API_KEY}
      config={config}
    />
  )
}
