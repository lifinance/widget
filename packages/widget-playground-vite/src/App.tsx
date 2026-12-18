import {
  DrawerControls,
  EditToolsProvider,
  EnvVariablesProvider,
  FontLoaderProvider,
  PlaygroundThemeProvider,
  WidgetConfigProvider,
  WidgetView,
} from '@lifi/widget-playground'
import { defaultWidgetConfig } from '@lifi/widget-playground/widget-config'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { JSX, PropsWithChildren } from 'react'

const queryClient = new QueryClient()

const playgroundConfig =
  import.meta.env.MODE === 'authenticated'
    ? {
        ...defaultWidgetConfig,
        apiKey: undefined,
        sdkConfig: {
          ...defaultWidgetConfig.sdkConfig,
          apiUrl: new URL('/api/v1', window.location.origin).href,
        },
      }
    : defaultWidgetConfig

const AppProvider = ({ children }: PropsWithChildren) => {
  const checkoutToChainRaw = import.meta.env.VITE_CHECKOUT_TO_CHAIN
  const checkoutToChain = checkoutToChainRaw
    ? Number(checkoutToChainRaw)
    : undefined

  return (
    <EnvVariablesProvider
      EVMWalletConnectId={import.meta.env.VITE_EVM_WALLET_CONNECT}
      TVMWalletConnectId={import.meta.env.VITE_TVM_WALLET_CONNECT}
      checkoutIntegrator={import.meta.env.VITE_CHECKOUT_INTEGRATOR || undefined}
      checkoutToChain={
        Number.isNaN(checkoutToChain) ? undefined : checkoutToChain
      }
      checkoutToToken={import.meta.env.VITE_CHECKOUT_TO_TOKEN || undefined}
      checkoutToAddress={import.meta.env.VITE_CHECKOUT_TO_ADDRESS || undefined}
    >
      <QueryClientProvider client={queryClient}>
        <WidgetConfigProvider defaultWidgetConfig={playgroundConfig}>
          <EditToolsProvider>
            <PlaygroundThemeProvider>
              <FontLoaderProvider>{children}</FontLoaderProvider>
            </PlaygroundThemeProvider>
          </EditToolsProvider>
        </WidgetConfigProvider>
      </QueryClientProvider>
    </EnvVariablesProvider>
  )
}

export const App = (): JSX.Element => {
  return (
    <AppProvider>
      <div style={{ display: 'flex', flexGrow: '1' }}>
        <DrawerControls />
        <WidgetView />
      </div>
    </AppProvider>
  )
}

if (!import.meta.env.VITE_EVM_WALLET_CONNECT) {
  console.error(
    'VITE_EVM_WALLET_CONNECT is require in your .env.local file for external wallet management'
  )
}

if (
  (import.meta.env.MODE === 'dev' || import.meta.env.MODE === 'staging') &&
  !import.meta.env.VITE_API_KEY
) {
  throw new Error(
    `VITE_API_KEY is required when running in "${import.meta.env.MODE}" mode. ` +
      `Please set it in your .env.${import.meta.env.MODE}.local file.`
  )
}
