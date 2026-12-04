import { codeFromRepo, verifyTx, withAttribution } from '@celo/attribution-tags'
import {
  createPublicClient,
  createWalletClient,
  erc20Abi,
  http,
  parseAbi,
  type Address,
  type Hex,
} from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { celo } from 'viem/chains'
import type { AppConfig } from './config.js'
import { TEXTILE, TOKENS } from './constants.js'

export const ERC20_TRANSFER_EVENT_ABI = parseAbi([
  'event Transfer(address indexed from, address indexed to, uint256 value)',
])

/**
 * Startup check: verifies the attribution code format and logs if it differs
 * from `codeFromRepo(repoSlug)` (Loops may issue a project-specific tag).
 */
export function assertAttributionMatchesRepo(repoSlug: string, attributionCode: string): boolean {
  if (!/^[a-z0-9_]{1,32}$/.test(attributionCode)) {
    throw new Error(`Invalid ATTRIBUTION_CODE "${attributionCode}": must match ^[a-z0-9_]{1,32}$`)
  }
  const derived = codeFromRepo(repoSlug)
  if (derived !== attributionCode) {
    console.warn(
      `[attribution] Using Loops-issued ATTRIBUTION_CODE="${attributionCode}" (codeFromRepo("${repoSlug}")="${derived}").`,
    )
    return false
  }
  return true
}

export function createCeloPublicClient(rpcUrl: string) {
  return createPublicClient({
    chain: celo,
    transport: http(rpcUrl),
  })
}

export function createTaggedWallet(config: AppConfig) {
  if (!config.AGENT_PRIVATE_KEY) {
    throw new Error('AGENT_PRIVATE_KEY is required to build a wallet client')
  }
  if (!config.ATTRIBUTION_CODE || !config.GITHUB_REPO_SLUG) {
    throw new Error('ATTRIBUTION_CODE and GITHUB_REPO_SLUG are required to build a tagged wallet')
  }

  assertAttributionMatchesRepo(config.GITHUB_REPO_SLUG, config.ATTRIBUTION_CODE)

  const account = privateKeyToAccount(config.AGENT_PRIVATE_KEY)
  const baseWallet = createWalletClient({
    account,
    chain: celo,
    transport: http(config.CELO_RPC_URL),
  })

  const attributedWallet = baseWallet.extend(withAttribution(config.ATTRIBUTION_CODE))

  return {
    account,
    baseWallet,
    attributedWallet,
    attributionCode: config.ATTRIBUTION_CODE,
  }
}

export type CeloPublicClient = ReturnType<typeof createCeloPublicClient>
export type TaggedWalletBundle = ReturnType<typeof createTaggedWallet>

const ALLOWED_TOKEN_SET = new Set<string>([
  TOKENS.USDT.address.toLowerCase(),
  TOKENS.CNGN.address.toLowerCase(),
])

export function assertAllowedToken(token: Address): void {
  if (!ALLOWED_TOKEN_SET.has(token.toLowerCase())) {
    throw new Error(`Refusing token ${token}: only USD₮ and cNGN are permitted`)
  }
}

export function assertAllowedSpender(spender: Address): void {
  if (spender.toLowerCase() !== TEXTILE.limitOrderReactor.toLowerCase()) {
    throw new Error(
      `Refusing approval for ${spender}: only Textile LimitOrderReactor (${TEXTILE.limitOrderReactor}) is permitted`,
    )
  }
}

export async function getErc20Balance(
  publicClient: CeloPublicClient,
  token: Address,
  owner: Address,
): Promise<bigint> {
  assertAllowedToken(token)
  return publicClient.readContract({
    address: token,
    abi: erc20Abi,
    functionName: 'balanceOf',
    args: [owner],
  })
}

export async function getErc20Allowance(
  publicClient: CeloPublicClient,
  token: Address,
  owner: Address,
  spender: Address,
): Promise<bigint> {
  assertAllowedToken(token)
  return publicClient.readContract({
    address: token,
    abi: erc20Abi,
    functionName: 'allowance',
    args: [owner, spender],
  })
}

/**
 * Ensures USD₮ allowance for Textile LimitOrderReactor >= requiredAmount.
 * Handles USDT-style nonzero->nonzero approval guards by resetting to 0 first if needed.
 * All write txs go through `attributedWallet`.
 */
export async function ensureReactorAllowance(
  publicClient: CeloPublicClient,
  wallet: TaggedWalletBundle,
  token: Address,
  spender: Address,
  requiredAmount: bigint,
): Promise<Hex[]> {
  assertAllowedToken(token)
  assertAllowedSpender(spender)

  const current = await getErc20Allowance(publicClient, token, wallet.account.address, spender)
  if (current >= requiredAmount) return []

  const hashes: Hex[] = []

  if (current > 0n) {
    const resetHash = await wallet.attributedWallet.writeContract({
      address: token,
      abi: erc20Abi,
      functionName: 'approve',
      args: [spender, 0n],
      account: wallet.account,
      chain: celo,
    })
    await publicClient.waitForTransactionReceipt({ hash: resetHash })
    hashes.push(resetHash)
  }

  const approveHash = await wallet.attributedWallet.writeContract({
    address: token,
    abi: erc20Abi,
    functionName: 'approve',
    args: [spender, requiredAmount],
    account: wallet.account,
    chain: celo,
  })
  await publicClient.waitForTransactionReceipt({ hash: approveHash })
  hashes.push(approveHash)

  return hashes
}

export async function sendTaggedErc20Transfer(
  publicClient: CeloPublicClient,
  wallet: TaggedWalletBundle,
  token: Address,
  recipient: Address,
  amount: bigint,
): Promise<Hex> {
  assertAllowedToken(token)
  const hash = await wallet.attributedWallet.writeContract({
    address: token,
    abi: erc20Abi,
    functionName: 'transfer',
    args: [recipient, amount],
    account: wallet.account,
    chain: celo,
  })
  await publicClient.waitForTransactionReceipt({ hash })
  return hash
}

export async function verifyTxAttribution(publicClient: CeloPublicClient, hash: Hex) {
  return verifyTx({ client: publicClient, hash })
}
