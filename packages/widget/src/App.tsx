'use client'
import type { JSX, Ref } from 'react'
import { useMemo } from 'react'
import { AppDefault } from './AppDefault.js'
import type { WidgetDrawer } from './AppDrawer.js'
import { AppDrawer } from './AppDrawer.js'
import { AppProvider } from './AppProvider.js'
import type {
  FormRefProps,
  WidgetApiKeyProps,
  WidgetConfig,
  WidgetDrawerProps,
  WidgetProps,
} from './types/widget.js'

type HostedWidgetProps = WidgetDrawerProps &
  Partial<WidgetConfig> &
  FormRefProps & { ref?: Ref<WidgetDrawer> }

export const App = (
  props: WidgetProps & WidgetApiKeyProps & { ref?: Ref<WidgetDrawer> }
): JSX.Element => {
  const { apiKey } = { ...props, ...props.config }
  if (!apiKey?.trim()) {
    throw new Error('Required property "apiKey" is missing.')
  }
  return <HostedWidget {...props} />
}

/**
 * The widget without the API key check. Only for the app served at
 * widget.li.fi: every published `@lifi/widget-light` version loads it, and v4
 * hosts may not send a key.
 */
export const HostedWidget = (props: HostedWidgetProps): JSX.Element => {
  const config: WidgetConfig = useMemo(() => {
    const config = { ...props, ...props.config } as WidgetConfig
    if (config.variant === 'drawer') {
      config.theme = {
        ...config.theme,
        container: {
          height: '100%',
          ...config.theme?.container,
        },
      }
    }
    return config
  }, [props])

  if (config.variant === 'drawer') {
    return (
      <AppProvider config={config} formRef={props.formRef}>
        <AppDrawer
          ref={props.ref}
          elementRef={props.elementRef}
          config={config}
          open={props.open}
          onClose={props.onClose}
        >
          <AppDefault />
        </AppDrawer>
      </AppProvider>
    )
  }

  return (
    <AppProvider config={config} formRef={props.formRef}>
      <AppDefault />
    </AppProvider>
  )
}
