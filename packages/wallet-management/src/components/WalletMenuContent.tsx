import { ChainType } from '@lifi/sdk'
import type { WalletConnector } from '@lifi/widget-provider'
import ArrowBack from '@mui/icons-material/ArrowBack'
import Close from '@mui/icons-material/Close'
import {
  Alert,
  AlertTitle,
  Box,
  Collapse,
  DialogContent,
  DialogTitle,
  Fade,
  IconButton,
  List,
  Typography,
} from '@mui/material'
import { useEffect, useMemo, useReducer, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useAccount } from '../hooks/useAccount.js'
import type { CombinedWallet } from '../hooks/useCombinedWallets.js'
import { useCombinedWallets } from '../hooks/useCombinedWallets.js'
import { useRefreshWalletsOnOpen } from '../hooks/useRefreshWalletsOnOpen.js'
import type { WalletMenuOpenArgs } from '../providers/WalletMenuProvider/types.js'
import type { WalletTagType } from '../types/walletTagType.js'
import { ElementId } from '../utils/elements.js'
import { getConnectorId } from '../utils/getConnectorId.js'
import { getSortedByTags } from '../utils/getSortedByTags.js'
import { getConnectorTagType, getWalletTagType } from '../utils/walletTags.js'
import { BitcoinListItemButton } from './BitcoinListItemButton.js'
import { CardListItemButton } from './CardListItemButton.js'
import { EthereumListItemButton } from './EthereumListItemButton.js'
import { SolanaListItemButton } from './SolanaListItemButton.js'
import { StellarListItemButton } from './StellarListItemButton.js'
import { SuiListItemButton } from './SuiListItemButton.js'
import { TronListItemButton } from './TronListItemButton.js'
import type { WalletListItemButtonProps } from './types.js'
import { WalletConnectPairing } from './WalletConnectPairing.js'
import { WalletInfoDisplay } from './WalletInfoDisplay.js'
import { WalletMenuContentEmpty } from './WalletMenuContentEmpty.js'
import { walletMenuReducer, type WalletMenuState } from './walletMenuReducer.js'

interface WalletMenuContentProps {
  onClose: () => void
  walletChainArgs?: WalletMenuOpenArgs
}

export const WalletMenuContent: React.FC<WalletMenuContentProps> = ({
  onClose,
  walletChainArgs,
}) => {
  const { t } = useTranslation()
  useRefreshWalletsOnOpen()
  const installedWallets = useCombinedWallets()
  const selectedWalletRef = useRef<CombinedWallet>(null)

  const { accounts } = useAccount()
  const connectedConnectorIds: string[] = useMemo(() => {
    return accounts
      .filter((account) => account.isConnected)
      .map((account) => getConnectorId(account.connector, account.chainType))
      .filter(Boolean)
  }, [accounts])

  const openedWithWalletId = Boolean(walletChainArgs?.walletId)

  const [state, dispatch] = useReducer(
    walletMenuReducer,
    undefined,
    (): WalletMenuState => {
      const walletId = walletChainArgs?.walletId
      if (!walletId) {
        return { view: 'wallet-list' }
      }
      const wallet = installedWallets.find((w) => w.id === walletId)
      if (!wallet) {
        return { view: 'wallet-list' }
      }
      return { view: 'multi-ecosystem', selectedWalletId: walletId }
    }
  )

  const handleMultiEcosystem = (id: string) => {
    dispatch({ type: 'SHOW_MULTI_ECOSYSTEM', id })
  }

  const cancelConnectRef = useRef<() => void>(undefined)

  const cancelConnect = () => {
    cancelConnectRef.current?.()
    cancelConnectRef.current = undefined
  }

  // The menu unmounts on close: a pairing QR code that nobody sees must not stay pending.
  useEffect(() => cancelConnect, [])

  const handleConnecting = (
    id: string,
    cancel?: () => void,
    pairing?: boolean
  ) => {
    // The user can pick another wallet while the list still closes.
    cancelConnect()
    cancelConnectRef.current = cancel
    dispatch({ type: 'SHOW_CONNECTING', id, pairing })
  }

  const handleDisplayUri = (id: string, uri: string) => {
    dispatch({ type: 'SHOW_PAIRING_URI', id, uri })
  }

  const handleBack = () => {
    cancelConnect()
    if (openedWithWalletId) {
      if (state.view === 'connecting') {
        dispatch({
          type: 'SHOW_MULTI_ECOSYSTEM',
          id: state.selectedWalletId!,
        })
      } else {
        onClose()
      }
    } else {
      dispatch({ type: 'SHOW_WALLET_LIST' })
    }
  }

  const handleError = (id: string, walletName: string, error: unknown) => {
    console.error('Wallet connection failed:', error)
    dispatch({ type: 'HANDLE_ERROR', id, walletName, error })
  }

  const walletChainLabel = useMemo(() => {
    if (!walletChainArgs) {
      return undefined
    }
    if (walletChainArgs.chain) {
      return walletChainArgs.chain.name
    }
    return walletChainArgs.chainType
  }, [walletChainArgs])

  const filteredWallets = useMemo(() => {
    if (!walletChainArgs) {
      return installedWallets
    }

    const targetChainType =
      walletChainArgs.chain?.chainType ?? walletChainArgs.chainType

    if (!targetChainType) {
      return installedWallets
    }

    return installedWallets
      .map((wallet) => {
        const filteredConnectors = wallet.connectors.filter(
          (c) => c.chainType === targetChainType
        )
        return filteredConnectors.length
          ? { ...wallet, connectors: filteredConnectors }
          : null
      })
      .filter(Boolean) as typeof installedWallets
  }, [installedWallets, walletChainArgs])

  const filteredWalletsRef = useRef(filteredWallets)
  filteredWalletsRef.current = filteredWallets

  useEffect(() => {
    // This effect leaves the connecting view, so a pending pairing must stop.
    cancelConnectRef.current?.()
    cancelConnectRef.current = undefined
    const walletId = walletChainArgs?.walletId
    if (!walletId) {
      dispatch({ type: 'SHOW_WALLET_LIST' })
      return
    }
    const wallet = filteredWalletsRef.current.find((w) => w.id === walletId)
    if (!wallet) {
      dispatch({ type: 'SHOW_WALLET_LIST' })
      return
    }
    dispatch({ type: 'SHOW_MULTI_ECOSYSTEM', id: walletId })
  }, [walletChainArgs?.walletId])

  const isMultiEcosystem = state.view === 'multi-ecosystem'
  const isConnecting = state.view === 'connecting'
  const showsPairing = Boolean(state.pairing || state.pairingUri)

  // We need to preserve selectedWallet between re-renders to avoid empty state once wallet is connected
  let selectedWallet = state.selectedWalletId
    ? filteredWallets.find((wallet) => wallet.id === state.selectedWalletId)
    : null
  selectedWalletRef.current = selectedWallet || selectedWalletRef.current
  selectedWallet = selectedWalletRef.current

  const filteredWalletsWithTagTypes = useMemo(
    () =>
      getSortedByTags(
        filteredWallets
          .filter((wallet) => wallet.connectors?.length)
          .map((wallet) => {
            return {
              ...wallet,
              tagType: getWalletTagType(wallet, connectedConnectorIds),
            }
          })
      ),
    [filteredWallets, connectedConnectorIds]
  )

  const getWalletButton = (
    id: string,
    name: string,
    chainType: ChainType,
    connector: WalletConnector,
    ecosystemSelection?: boolean,
    tagType?: WalletTagType
  ) => {
    const key = `${name}${ecosystemSelection ? `-${chainType}` : ''}`

    let ListItemButtonComponent: React.FC<WalletListItemButtonProps> | null =
      null
    switch (chainType) {
      case ChainType.EVM:
        ListItemButtonComponent = EthereumListItemButton
        break
      case ChainType.UTXO:
        ListItemButtonComponent = BitcoinListItemButton
        break
      case ChainType.SVM:
        ListItemButtonComponent = SolanaListItemButton
        break
      case ChainType.MVM:
        ListItemButtonComponent = SuiListItemButton
        break
      case ChainType.TVM:
        ListItemButtonComponent = TronListItemButton
        break
      case ChainType.STL:
        ListItemButtonComponent = StellarListItemButton
        break
    }

    return ListItemButtonComponent ? (
      <ListItemButtonComponent
        key={key}
        ecosystemSelection={ecosystemSelection}
        tagType={tagType}
        connector={connector}
        onConnected={onClose}
        onConnecting={(cancel) =>
          handleConnecting(id, cancel, connector.pairsByUri)
        }
        onDisplayUri={(uri) => handleDisplayUri(id, uri)}
        onError={(error) => handleError(id, name, error)}
      />
    ) : null
  }

  const selectedWalletConnectors = useMemo(() => {
    return getSortedByTags(
      selectedWallet?.connectors?.map((connector) => {
        const connectorId = getConnectorId(
          connector.connector,
          connector.chainType
        )
        return {
          ...connector,
          tagType: connectorId
            ? getConnectorTagType(
                connectorId,
                connectedConnectorIds.includes(connectorId)
              )
            : undefined,
        }
      }) || []
    )
  }, [selectedWallet, connectedConnectorIds])

  return (
    <>
      <DialogTitle
        sx={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: 2,
        }}
      >
        {isMultiEcosystem || isConnecting ? (
          <IconButton onClick={handleBack}>
            <ArrowBack />
          </IconButton>
        ) : (
          <Box
            sx={{
              height: 40,
              width: 40,
            }}
          />
        )}
        <Typography
          sx={{
            fontWeight: 700,
            fontSize: '18px',
            margin: 'auto',
          }}
        >
          {isMultiEcosystem
            ? t('title.selectEcosystem')
            : isConnecting
              ? showsPairing
                ? t('title.scanQrCode')
                : t('title.connecting')
              : walletChainLabel
                ? t('title.selectWalletWithChain', {
                    chainLabel: walletChainLabel,
                  })
                : t('title.selectWallet')}
        </Typography>
        <IconButton onClick={onClose}>
          <Close />
        </IconButton>
      </DialogTitle>
      <DialogContent sx={{ padding: 3 }} id={ElementId.WalletModalContent}>
        <Collapse
          in={state.view === 'wallet-list'}
          timeout={{ appear: 225, enter: 225, exit: 225 }}
        >
          <Fade
            in={state.view === 'wallet-list'}
            timeout={{ appear: 225, enter: 100, exit: 225 }}
          >
            <Box>
              {state.error ? (
                <Alert
                  severity="error"
                  sx={{ marginBottom: 2, wordBreak: 'break-word' }}
                >
                  <AlertTitle>
                    {t('title.connectionFailed', {
                      walletName: state.error.walletName,
                    })}
                  </AlertTitle>
                  {state.error.message ?? t('message.connectionFailed')}
                </Alert>
              ) : null}
              <List
                component="div"
                sx={{
                  padding: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                {filteredWalletsWithTagTypes.length ? (
                  filteredWalletsWithTagTypes.map(
                    ({ id, name, icon, connectors, tagType }) => {
                      if (connectors.length === 1) {
                        const { chainType, connector } = connectors[0]
                        return getWalletButton(
                          getConnectorId(connector, chainType),
                          name,
                          chainType,
                          connector,
                          false,
                          tagType
                        )
                      }
                      return (
                        <CardListItemButton
                          key={name}
                          onClick={() => handleMultiEcosystem(id ?? name)}
                          title={name}
                          icon={icon ?? ''}
                          tagType={tagType}
                        />
                      )
                    }
                  )
                ) : (
                  <WalletMenuContentEmpty />
                )}
              </List>
            </Box>
          </Fade>
        </Collapse>
        {/* Multi Ecosystem View */}
        <Collapse
          in={state.view === 'multi-ecosystem'}
          timeout={{ appear: 225, enter: 225, exit: 225 }}
        >
          <Fade
            in={state.view === 'multi-ecosystem'}
            timeout={{ appear: 225, enter: 225, exit: 100 }}
          >
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              <WalletInfoDisplay
                selectedWallet={selectedWallet}
                message={t('message.multipleEcosystems', {
                  walletName: selectedWallet?.name,
                })}
              />
              <List
                sx={{
                  padding: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                {selectedWalletConnectors.map(
                  ({ chainType, tagType, connector }) =>
                    getWalletButton(
                      state.selectedWalletId!,
                      selectedWallet?.name || '',
                      chainType,
                      connector,
                      true,
                      tagType
                    )
                )}
              </List>
            </Box>
          </Fade>
        </Collapse>
        {/* Connecting View */}
        <Collapse
          in={state.view === 'connecting'}
          timeout={{ appear: 225, enter: 225, exit: 225 }}
        >
          <Fade
            in={state.view === 'connecting'}
            timeout={{ appear: 225, enter: 225, exit: 100 }}
          >
            <div>
              {showsPairing ? (
                <WalletConnectPairing uri={state.pairingUri} />
              ) : (
                <WalletInfoDisplay
                  selectedWallet={selectedWallet}
                  title={t('title.waitingForWallet', {
                    walletName: selectedWallet?.name,
                  })}
                  message={t('message.connecting')}
                />
              )}
            </div>
          </Fade>
        </Collapse>
      </DialogContent>
    </>
  )
}
