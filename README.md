<div align="center">

[![license](https://img.shields.io/github/license/lifinance/widget)](/LICENSE)
[![npm latest package](https://img.shields.io/npm/v/@lifi/widget/latest.svg)](https://www.npmjs.com/package/@lifi/widget)
[![npm downloads](https://img.shields.io/npm/dm/@lifi/widget.svg)](https://www.npmjs.com/package/@lifi/widget)
[![Follow on Twitter](https://img.shields.io/twitter/follow/lifiprotocol.svg?label=follow+LI.FI)](https://twitter.com/lifiprotocol)

</div>

<h1 align="center">LI.FI Widget</h1>

![GitHub_Repo_Card](https://github.com/user-attachments/assets/fd38be94-ba15-4d19-bfd7-13bcab4fa336)

[**LI.FI Widget**](https://docs.li.fi/widget/overview) is a set of prebuilt UI components for secure cross-chain bridging and swapping. The widget can be customized to match your web app's design and helps drive your multi-chain strategy by attracting users from all ecosystems.

[**LI.FI Widget**](https://docs.li.fi/widget/overview) features include:

- **Provider-based architecture** - Modular blockchain support with separate packages for Ethereum, Bitcoin, Solana, Sui, Tron, and Stellar, plus Zcash as a destination
- All ecosystems, chains, bridges, exchanges, and solvers that [LI.FI](https://docs.li.fi/introduction/chains) supports
- Embeddable variants - compact, wide, and drawer
- Options to allow or deny certain chains, tokens, bridges, and exchanges
- Pre-configured themes and lots of customization options with dark mode support so you can match the look and feel of your web app
- Built-in wallet management UI with support for external wallet providers ([Wagmi](https://wagmi.sh/), [Bigmi](https://github.com/lifinance/bigmi), [Wallet Standard](https://github.com/wallet-standard/wallet-standard), [@mysten/dapp-kit-react](https://sdk.mystenlabs.com/dapp-kit), [TronWallet Adapters](https://github.com/tronweb3/tronwallet-adapter), and [Stellar Wallets Kit](https://github.com/Creit-Tech/Stellar-Wallets-Kit))
- Supports widely adopted industry standards, including [EIP-5792](https://eips.ethereum.org/EIPS/eip-5792), [ERC-2612](https://eips.ethereum.org/EIPS/eip-2612), [EIP-712](https://eips.ethereum.org/EIPS/eip-712), [EIP-6963](https://eips.ethereum.org/EIPS/eip-6963), and [Permit2](https://github.com/Uniswap/permit2)
- View of transactions in progress and transaction history
- Curated wallet lists and wallet bookmarks
- Route settings for advanced users (stored locally)
- Complete UI translations to match your customer's preferred language
- Compatibility tested with React, Next.js, Vue, Nuxt.js, Svelte, Remix, Vite, RainbowKit, Reown AppKit, Privy, Dynamic

## Installation

### LI.FI Widget

LI.FI Widget is available as an [npm package](https://www.npmjs.com/package/@lifi/widget). The widget uses a provider-based architecture, allowing you to choose which blockchains to support.

**Core package:**

**pnpm:**

```sh
pnpm add @lifi/widget @tanstack/react-query
```

**npm:**

```sh
npm install @lifi/widget @tanstack/react-query
```

**yarn:**

```sh
yarn add @lifi/widget @tanstack/react-query
```

### Blockchain Providers

Install the provider packages for the blockchains you want to support:

**Ethereum/EVM chains:**

**pnpm:**

```sh
pnpm add @lifi/widget-provider-ethereum wagmi @wagmi/core
```

**npm:**

```sh
npm install @lifi/widget-provider-ethereum wagmi @wagmi/core
```

**yarn:**

```sh
yarn add @lifi/widget-provider-ethereum wagmi @wagmi/core
```

**Bitcoin:**

**pnpm:**

```sh
pnpm add @lifi/widget-provider-bitcoin @bigmi/react
```

**npm:**

```sh
npm install @lifi/widget-provider-bitcoin @bigmi/react
```

**yarn:**

```sh
yarn add @lifi/widget-provider-bitcoin @bigmi/react
```

**Solana:**

**pnpm:**

```sh
pnpm add @lifi/widget-provider-solana bs58
```

**npm:**

```sh
npm install @lifi/widget-provider-solana bs58
```

**yarn:**

```sh
yarn add @lifi/widget-provider-solana bs58
```

**Sui:**

**pnpm:**

```sh
pnpm add @lifi/widget-provider-sui @mysten/dapp-kit-react
```

**npm:**

```sh
npm install @lifi/widget-provider-sui @mysten/dapp-kit-react
```

**yarn:**

```sh
yarn add @lifi/widget-provider-sui @mysten/dapp-kit-react
```

**Tron:**

**pnpm:**

```sh
pnpm add @lifi/widget-provider-tron @tronweb3/tronwallet-adapter-react-hooks
```

**npm:**

```sh
npm install @lifi/widget-provider-tron @tronweb3/tronwallet-adapter-react-hooks
```

**yarn:**

```sh
yarn add @lifi/widget-provider-tron @tronweb3/tronwallet-adapter-react-hooks
```

**Stellar:**

**pnpm:**

```sh
pnpm add @lifi/widget-provider-stellar
```

**npm:**

```sh
npm install @lifi/widget-provider-stellar
```

**yarn:**

```sh
yarn add @lifi/widget-provider-stellar
```

**Zcash (destination only):**

**pnpm:**

```sh
pnpm add @lifi/widget-provider-zcash
```

**npm:**

```sh
npm install @lifi/widget-provider-zcash
```

**yarn:**

```sh
yarn add @lifi/widget-provider-zcash
```

**Note:** You only need to install the provider packages for the blockchains you want to support. Each provider package includes its required peer dependencies.

### LI.FI Wallet Management

LI.FI Wallet Management is available as an [npm package](https://www.npmjs.com/package/@lifi/wallet-management) and provides wallet management UI components.

**pnpm:**

```sh
pnpm add @lifi/wallet-management
```

**npm:**

```sh
npm install @lifi/wallet-management
```

**yarn:**

```sh
yarn add @lifi/wallet-management
```

### LI.FI Widget Light

LI.FI Widget Light is available as an [npm package](https://www.npmjs.com/package/@lifi/widget-light) and provides a lightweight, iframe-based integration. Your app manages wallets while the widget runs in a sandboxed iframe.

**pnpm:**

```sh
pnpm add @lifi/widget-light
```

**npm:**

```sh
npm install @lifi/widget-light
```

**yarn:**

```sh
yarn add @lifi/widget-light
```

Ecosystem handlers are available as subpath imports (`@lifi/widget-light/ethereum`, `@lifi/widget-light/solana`, `@lifi/widget-light/bitcoin`, `@lifi/widget-light/sui`, `@lifi/widget-light/tron`) — install the corresponding peer dependencies only for the chains you need. Zcash is not available in widget-light yet. See the [widget-light integration guide](/packages/widget-embedded/README.md) for full setup instructions.

## Architecture

The LI.FI Widget uses a **provider-based architecture** that allows you to selectively enable support for different blockchains:

- **`@lifi/widget`** - Core widget package with UI components and functionality
- **`@lifi/widget-provider`** - Base provider package with shared types and utilities
- **`@lifi/widget-provider-ethereum`** - Ethereum/EVM chains support (requires [Wagmi](https://wagmi.sh/))
- **`@lifi/widget-provider-bitcoin`** - Bitcoin support (requires [Bigmi](https://github.com/lifinance/bigmi))
- **`@lifi/widget-provider-solana`** - Solana support (requires [bs58](https://www.npmjs.com/package/bs58))
- **`@lifi/widget-provider-sui`** - Sui support (requires [@mysten/dapp-kit-react](https://sdk.mystenlabs.com/dapp-kit))
- **`@lifi/widget-provider-tron`** - Tron support (requires [@tronweb3/tronwallet-adapter-react-hooks](https://github.com/tronweb3/tronwallet-adapter))
- **`@lifi/widget-provider-stellar`** - Stellar support (bundles [Stellar Wallets Kit](https://github.com/Creit-Tech/Stellar-Wallets-Kit); no extra install)
- **`@lifi/widget-provider-zcash`** - Zcash as a destination chain: validates transparent (`t1`/`t3`) receivers and unified (`u1`) receivers that carry an Orchard receiver; no wallet connection and no extra install. Without it the widget offers no ZEC
- **`@lifi/wallet-management`** - Wallet management UI components
- **`@lifi/widget-light`** - Lightweight iframe-based integration ([docs](https://docs.li.fi/widget/widget-light-overview))

This architecture provides:
- **Modularity**: Only install and bundle what you need
- **Flexibility**: Mix and match blockchain support
- **Extensibility**: Easy to add support for new blockchains
- **Tree-shaking**: Unused providers are automatically excluded from your bundle

## Getting started with LI.FI Widget

**Version 5 requires `apiKey`.** Create a public widget key for your integration in the [LI.FI Partner Portal](https://portal.li.fi/) and set it as a prop or in `config`. `integrator` must be the ID of the integration the key belongs to. The widget throws `Required property "apiKey" is missing.` during initialization if the key is absent or blank.

Here is an example of a basic app using LI.FI Widget with Ethereum support:

```tsx
import { LiFiWidget, WidgetConfig } from '@lifi/widget';
import { EthereumProvider } from '@lifi/widget-provider-ethereum';

const widgetConfig: WidgetConfig = {
  apiKey: 'YOUR_LIFI_API_KEY',
  providers: [
    EthereumProvider(),
  ],
  theme: {
    container: {
      border: '1px solid rgb(234, 234, 234)',
      borderRadius: '16px',
    },
  },
};

export const WidgetPage = () => {
  return (
    <LiFiWidget integrator="your-integration-id" config={widgetConfig} />
  );
};
```

**Multi-chain example** (Ethereum, Solana, Bitcoin, Sui, Tron, and Stellar, plus Zcash as a destination):

```tsx
import { LiFiWidget, WidgetConfig } from '@lifi/widget';
import { BitcoinProvider } from '@lifi/widget-provider-bitcoin';
import { EthereumProvider } from '@lifi/widget-provider-ethereum';
import { SolanaProvider } from '@lifi/widget-provider-solana';
import { StellarProvider } from '@lifi/widget-provider-stellar';
import { SuiProvider } from '@lifi/widget-provider-sui';
import { TronProvider } from '@lifi/widget-provider-tron';
import { ZcashProvider } from '@lifi/widget-provider-zcash';

const widgetConfig: WidgetConfig = {
  apiKey: 'YOUR_LIFI_API_KEY',
  providers: [
    EthereumProvider(),
    SolanaProvider(),
    BitcoinProvider(),
    ZcashProvider(),
    SuiProvider(),
    TronProvider(),
    StellarProvider(),
  ],
  theme: {
    container: {
      border: '1px solid rgb(234, 234, 234)',
      borderRadius: '16px',
    },
  },
};

export const WidgetPage = () => {
  return (
    <LiFiWidget integrator="your-integration-id" config={widgetConfig} />
  );
};
```

Please refer to our [documentation](https://docs.li.fi/widget/compatibility) if you encounter any issues with importing.

You can also refer to the [examples](/examples) folder in this repository to see how to import the widget in your specific context.

## Examples

Visit our [playground](https://playground.li.fi) to see how you can customize your [LI.FI Widget](https://www.npmjs.com/package/@lifi/widget) experience. Additionally, see [examples](/examples) folder in this repository.

## Documentation

Please visit [LI.FI Widget Documentation](https://docs.li.fi/widget/install-widget).

## Translations

The widget has 17 languages. The person or the AI agent that changes an English text in `en.json` also translates it into the 16 other languages, in the same PR. To fix a translation, open a PR that changes the locale file. Follow [TRANSLATING.md](./TRANSLATING.md).

## Changelog

The [changelog](/CHANGELOG.md) is regularly updated to reflect what's changed in each new release.
