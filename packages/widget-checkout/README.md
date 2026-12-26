<div align="center">

[![license](https://img.shields.io/github/license/lifinance/widget)](/LICENSE)
[![npm latest package](https://img.shields.io/npm/v/@lifi/widget-checkout/latest.svg)](https://www.npmjs.com/package/@lifi/widget-checkout)

</div>

<h1 align="center">LI.FI Widget Checkout</h1>

[**LI.FI Widget Checkout**](https://docs.li.fi/checkout/overview) (`@lifi/widget-checkout`) is a prebuilt, modal checkout experience built on top of [`@lifi/widget`](https://www.npmjs.com/package/@lifi/widget). It lets users fund a single destination token from whatever they have: a connected wallet, crypto held elsewhere, a centralized exchange account, or cash (card / bank transfer).

Use it when you want a focused "deposit into X" flow (a vault, a game balance, a perps account, …) rather than a general-purpose swap/bridge UI.

## Features

- A single `LifiWidgetCheckout` component you can drive with controlled `open` / `onClose` props or an imperative ref (`open()`, `close()`, `isOpen()`)
- Four funding sources: pay from wallet, transfer crypto, cash, and exchanges
- On-ramp providers shipped as **optional, tree-shakeable packages**: you only bundle what you pass in
- Pending-checkout persistence so an interrupted deposit can resume on the next mount
- Reuses the LI.FI Widget for theming, i18n, wallet management, and SDK execution

## Installation

```sh
pnpm add @lifi/widget-checkout @lifi/widget @tanstack/react-query
```

On-ramp providers are optional and installed separately:

```sh
# Cash (card / bank transfer), powered by Transak
pnpm add @lifi/widget-provider-transak

# Exchange transfers, powered by Mesh
pnpm add @lifi/widget-provider-mesh
```

Each provider SDK stays out of your bundle unless you call its factory and pass it to `onRampProviders`.

## Usage

```tsx
import { LifiWidgetCheckout } from '@lifi/widget-checkout'
import { transakProvider } from '@lifi/widget-provider-transak'
import { meshProvider } from '@lifi/widget-provider-mesh'
import { useState } from 'react'

export const CheckoutButton = () => {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button onClick={() => setOpen(true)}>Deposit</button>
      <LifiWidgetCheckout
        integrator="your-integration-id"
        open={open}
        onClose={() => setOpen(false)}
        onRampProviders={[transakProvider(), meshProvider()]}
        config={{
          toChain: 1,
          toToken: '0x...',
          apiKey: '<YOUR_LIFI_API_KEY>',
        }}
        onSuccess={(result) => console.warn('Checkout completed', result)}
        onError={(error) => console.error('Checkout failed', error)}
      />
    </>
  )
}
```

You can also control the modal imperatively via a ref:

```tsx
import { LifiWidgetCheckout, type CheckoutModalRef } from '@lifi/widget-checkout'
import { useRef } from 'react'

export const CheckoutButton = () => {
  const ref = useRef<CheckoutModalRef>(null)

  return (
    <>
      <button onClick={() => ref.current?.open()}>Deposit</button>
      <LifiWidgetCheckout
        ref={ref}
        integrator="your-integration-id"
        config={{
          toChain: 1,
          toToken: '0x...',
          apiKey: '<YOUR_LIFI_API_KEY>',
        }}
      />
    </>
  )
}
```

The ref exposes `open()`, `close()`, and `isOpen()`.

## Key props

| Prop | Type | Description |
| --- | --- | --- |
| `integrator` | `string` | ID of the integration `config.apiKey` belongs to. The default `lifi-widget-checkout` doesn't match your key. |
| `config` | `Partial<WidgetConfig> & Pick<WidgetConfig, 'apiKey'>` | Widget overrides: destination token (`toChain`/`toToken`, required), `apiKey` (required), theme, allow/deny lists. |
| `onRampProviders` | `OnRampProvider[]` | On-ramp providers to enable (`transakProvider()`, `meshProvider()`). Defaults to `[]`. |
| `onSuccess` | `(result: CheckoutResult) => void` | Called when a deposit completes. |
| `onError` | `(error: CheckoutError) => void` | Called when a deposit fails. |
| `resumePending` | `boolean` | Persist and resume pending checkouts. Defaults to `true`. |
| `open` / `onClose` | `boolean` / `() => void` | Controlled modal state. |
| `ref` | `Ref<CheckoutModalRef>` | Imperative `isOpen()` / `open()` / `close()`. |

> `config.apiKey` is required. Create a public widget key for your integration in the [LI.FI Partner Portal](https://portal.li.fi/).

## Funding sources

- **Pay from wallet** and **Transfer crypto** are built in and need no provider package.
- **Cash** (via Transak) supports cards, Apple Pay, Google Pay, and bank transfers; the exact methods depend on the user's region. See [Cash](https://docs.li.fi/checkout/funding-sources/use-cash).
- **Exchanges** (via Mesh) supports transfers from Coinbase, Binance, Bitfinex, Robinhood, Uphold, and more. See [Exchanges](https://docs.li.fi/checkout/funding-sources/connect-exchange).

## Documentation

- Partner docs: https://docs.li.fi/checkout/overview
