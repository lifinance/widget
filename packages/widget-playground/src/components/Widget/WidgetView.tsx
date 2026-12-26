import type {
  Appearance,
  FieldNames,
  FormState,
  WidgetDrawer,
} from '@lifi/widget'
import {
  LiFiWidget,
  useWidgetEvents,
  WidgetEvent,
  WidgetSkeleton,
} from '@lifi/widget'
import type { JSX } from 'react'
import { useCallback, useEffect, useRef } from 'react'
import { widgetBaseConfig } from '../../defaultWidgetConfig.js'
import { useFormValues } from '../../store/editTools/useFormValues.js'
import { useSkeletonToolValues } from '../../store/editTools/useSkeletonToolValues.js'
import { useConfig } from '../../store/widgetConfig/useConfig.js'
import { useConfigActions } from '../../store/widgetConfig/useConfigActions.js'
import { usePlaygroundWidgetMode } from '../../store/widgetConfig/useConfigValues.js'
import { CheckoutWidgetView } from './CheckoutWidgetView.js'

import { WidgetViewContainer } from './WidgetViewContainer.js'

export function WidgetView(): JSX.Element {
  const { config } = useConfig()
  const { playgroundWidgetMode } = usePlaygroundWidgetMode()
  const { setAppearance } = useConfigActions()
  const widgetEvents = useWidgetEvents()
  const drawerRef = useRef<WidgetDrawer>(null)
  const formRef = useRef<FormState>(null)
  const { isSkeletonShown } = useSkeletonToolValues()
  const { formValues } = useFormValues()

  const toggleDrawer = useCallback(() => {
    drawerRef?.current?.toggleDrawer()
  }, [])

  useEffect(() => {
    const handleAppearanceChanged = (appearance: Appearance) => {
      setAppearance(appearance)
    }
    widgetEvents.on(WidgetEvent.AppearanceChanged, handleAppearanceChanged)
    return () => {
      widgetEvents.off(WidgetEvent.AppearanceChanged, handleAppearanceChanged)
    }
  }, [widgetEvents, setAppearance])

  useEffect(() => {
    if (formRef.current && formValues) {
      Object.entries(formValues).forEach(([fieldName, fieldValue]) => {
        if (fieldName !== 'formUpdateKey') {
          formRef.current?.setFieldValue(fieldName as FieldNames, fieldValue, {
            setUrlSearchParam: true,
          })
        }
      })
    }
  }, [formValues])

  if (playgroundWidgetMode === 'checkout') {
    return (
      <WidgetViewContainer>
        <CheckoutWidgetView />
      </WidgetViewContainer>
    )
  }

  return (
    <WidgetViewContainer toggleDrawer={toggleDrawer}>
      {!isSkeletonShown ? (
        <LiFiWidget
          config={config}
          ref={drawerRef}
          integrator="li.fi-playground"
          apiKey={config?.apiKey ?? widgetBaseConfig.apiKey}
          formRef={formRef}
          open
        />
      ) : null}
      {isSkeletonShown ? <WidgetSkeleton config={config} /> : null}
    </WidgetViewContainer>
  )
}
