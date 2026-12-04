// Verified 2026-12-04. Sources: hackathon page (Stablecoin Corridors), Textile address book,
// docs.celo.org ERC-8004 page, docs.self.xyz. Decimals for USDT and cNGN read from chain (both 6).
export const CELO_CHAIN_ID = 42220 as const

export const TOKENS = {
  USDT: { address: '0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e', decimals: 6, symbol: 'USDT' },
  CNGN: { address: '0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f', decimals: 6, symbol: 'cNGN' },
} as const

export const TEXTILE = {
  apiBase: 'https://api.textilecredit.com/v2',
  limitOrderReactor: '0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3',
  permit2: '0x000000000022D473030F116dDEE9F6B43aC78BA3',
  takerControlDomainName: 'Textile Taker Control',
  takerControlDomainVersion: '1',
} as const

export const ERC8004 = {
  identityRegistry: '0x8004A169FB4a3325136EB29fA0ceB6D2e539a432',
  reputationRegistry: '0x8004BAa17C55a88189AE136b182e5fdA19dE9b63',
} as const

// Self Agent ID (optional). TODO-verify before use.
export const SELF_AGENT_ID_REGISTRY = '0xaC3DF9ABf80d0F5c020C06B04Cced27763355944' as const

export const DEFAULT_RPC = 'https://forno.celo.org'