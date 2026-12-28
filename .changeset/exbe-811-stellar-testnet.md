---
'@lifi/widget-provider-stellar': minor
'@lifi/wallet-management': patch
---

Support Stellar Testnet: a wallet on Mainnet or Testnet can connect, and the account's chain (`XLM` or `XLMT`) follows the wallet's network. Wallets on other Stellar networks are refused at connect. The connected-wallet event now reports the chain the wallet returned.
