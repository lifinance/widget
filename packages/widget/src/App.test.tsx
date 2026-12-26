/** @vitest-environment happy-dom */

import {
  act,
  type ComponentProps,
  type JSX,
  type PropsWithChildren,
} from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WidgetConfig } from './types/widget.js'

let rendered: WidgetConfig | undefined
vi.mock('./AppProvider.js', () => ({
  AppProvider: ({
    children,
    config,
  }: PropsWithChildren<{ config: WidgetConfig }>) => {
    rendered = config
    return children
  },
}))
vi.mock('./AppDefault.js', () => ({ AppDefault: () => null }))
vi.mock('./AppDrawer.js', () => ({ AppDrawer: () => null }))

import { App, HostedWidget } from './App.js'

const MISSING_KEY = 'Required property "apiKey" is missing.'

let root: Root
const render = (element: JSX.Element) => act(async () => root.render(element))

describe('widget API key', () => {
  beforeEach(() => {
    rendered = undefined
    root = createRoot(document.createElement('div'))
  })

  afterEach(() => act(async () => root.unmount()))

  it('rejects a missing key', async () => {
    const props = { integrator: 'test' } as ComponentProps<typeof App>
    await expect(render(<App {...props} />)).rejects.toThrow(MISSING_KEY)
  })

  it('rejects a blank key', async () => {
    await expect(
      render(<App integrator="test" apiKey="   " />)
    ).rejects.toThrow(MISSING_KEY)
  })

  it('accepts the key as a prop or inside config', async () => {
    await render(<App integrator="test" apiKey="prop" />)
    expect(rendered?.apiKey).toBe('prop')

    await render(<App integrator="test" config={{ apiKey: 'config' }} />)
    expect(rendered?.apiKey).toBe('config')
  })

  // widget.li.fi serves every published widget-light version, and v4 hosts may
  // send no key. Throwing here would take those sites down on deploy.
  it('renders the hosted iframe widget without a key', async () => {
    await render(<HostedWidget integrator="v4-site" config={{ toChain: 10 }} />)
    expect(rendered).toMatchObject({ integrator: 'v4-site', toChain: 10 })
    expect(rendered?.apiKey).toBeUndefined()
  })
})
