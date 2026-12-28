import type { WidgetDrawer } from '@lifi/widget'
import { LiFiWidget, WidgetSkeleton } from '@lifi/widget'
import {
  useConfig,
  useSkeletonToolValues,
  WidgetViewContainer,
} from '@lifi/widget-playground'
import { useCallback, useMemo, useRef } from 'react'
import { ClientOnly } from './ClientOnly.js'

export function WidgetNextView() {
  const { config: playgroundConfig } = useConfig()
  const config = useMemo(
    () => ({
      ...playgroundConfig,
      apiKey: process.env.NEXT_PUBLIC_LIFI_API_KEY ?? '',
    }),
    [playgroundConfig]
  )
  const drawerRef = useRef<WidgetDrawer>(null)
  const { isSkeletonShown } = useSkeletonToolValues()

  const toggleDrawer = useCallback(() => {
    drawerRef?.current?.toggleDrawer()
  }, [])

  return (
    <WidgetViewContainer toggleDrawer={toggleDrawer}>
      {!isSkeletonShown ? (
        <ClientOnly fallback={<WidgetSkeleton config={config} />}>
          <LiFiWidget
            config={config}
            integrator="li.fi-playground"
            ref={drawerRef}
            open
          />
        </ClientOnly>
      ) : null}
      {isSkeletonShown ? <WidgetSkeleton config={config} /> : null}
    </WidgetViewContainer>
  )
}
