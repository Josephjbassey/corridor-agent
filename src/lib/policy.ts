import { existsSync } from 'node:fs'
import path from 'node:path'
import { getAddress, type Address } from 'viem'
import type { AppConfig } from './config.js'
import { TEXTILE, TOKENS } from './constants.js'

export const DEFAULT_KILL_SWITCH_PATH = path.resolve(process.cwd(), 'data', 'KILL')

export interface PolicyCheckInput {
  recipientAddresses: Address[]
  sellToken: Address
  buyToken: Address
  reactorAddress?: Address
  /** USD₮ amount in 6-decimal atomic units */
  takerPaysAtomic: bigint
  /** Preview quote rate (buyAtomic / sellAtomic), optional for slippage guard */
  previewRate?: number
  /** Firm quote rate (buyAtomic / sellAtomic), optional for slippage guard */
  firmRate?: number
  /** ISO timestamp of firm quote expiry */
  expiresAt?: string
  /** Current daily USD spent (from ledger) */
  dailySpentUsd: number
  /** Current campaign USD spent (from ledger) */
  campaignSpentUsd: number
  /** Human approval obtained for this payout */
  humanApproved: boolean
  /** Override kill switch file path (for testing) */
  killSwitchPath?: string
  /** Override current time ms (for testing) */
  nowMs?: number
}

export interface PolicyResult {
  allowed: boolean
  reasons: string[]
  takerPaysUsd: number
  slippageBps?: number
}

export function atomicUsdtToUsd(atomic: bigint): number {
  return Number(atomic) / 10 ** TOKENS.USDT.decimals
}

export function isKillSwitchActive(killSwitchPath = DEFAULT_KILL_SWITCH_PATH): boolean {
  return existsSync(killSwitchPath)
}

export function computeSlippageBps(previewRate: number, firmRate: number): number {
  if (previewRate <= 0) return Infinity
  // Positive bps means firm quote gives fewer buy tokens per sell token than preview
  return ((previewRate - firmRate) / previewRate) * 10_000
}

export function evaluatePayoutPolicy(config: AppConfig, input: PolicyCheckInput): PolicyResult {
  const reasons: string[] = []
  const now = input.nowMs ?? Date.now()
  const killPath = input.killSwitchPath ?? DEFAULT_KILL_SWITCH_PATH

  // 1. Kill switch
  if (isKillSwitchActive(killPath)) {
    reasons.push(`Kill switch active (${killPath} exists)`)
  }

  // 2. Token allowlist (USD₮ -> cNGN only)
  if (input.sellToken.toLowerCase() !== TOKENS.USDT.address.toLowerCase()) {
    reasons.push(`Sell token ${input.sellToken} is not USD₮`)
  }
  if (input.buyToken.toLowerCase() !== TOKENS.CNGN.address.toLowerCase()) {
    reasons.push(`Buy token ${input.buyToken} is not cNGN`)
  }

  // 3. Reactor spender check
  if (
    input.reactorAddress &&
    input.reactorAddress.toLowerCase() !== TEXTILE.limitOrderReactor.toLowerCase()
  ) {
    reasons.push(`Reactor ${input.reactorAddress} does not match verified LimitOrderReactor`)
  }

  // 4. Recipient allowlist
  if (input.recipientAddresses.length === 0) {
    reasons.push('At least one recipient address is required')
  }
  const allowSet = new Set(config.RECIPIENT_ALLOWLIST.map((a) => getAddress(a).toLowerCase()))
  for (const addr of input.recipientAddresses) {
    if (!allowSet.has(getAddress(addr).toLowerCase())) {
      reasons.push(`Recipient ${addr} is not in RECIPIENT_ALLOWLIST`)
    }
  }

  // 5. Spend caps (in USD from takerPays)
  const takerPaysUsd = atomicUsdtToUsd(input.takerPaysAtomic)
  if (takerPaysUsd <= 0) {
    reasons.push('takerPays must be greater than 0')
  }
  if (takerPaysUsd > config.PER_PAYOUT_CAP_USD) {
    reasons.push(
      `Payout $${takerPaysUsd.toFixed(2)} exceeds PER_PAYOUT_CAP_USD ($${config.PER_PAYOUT_CAP_USD})`,
    )
  }
  if (input.dailySpentUsd + takerPaysUsd > config.DAILY_CAP_USD) {
    reasons.push(
      `Daily spend $${(input.dailySpentUsd + takerPaysUsd).toFixed(2)} exceeds DAILY_CAP_USD ($${config.DAILY_CAP_USD})`,
    )
  }
  if (input.campaignSpentUsd + takerPaysUsd > config.CAMPAIGN_CAP_USD) {
    reasons.push(
      `Campaign spend $${(input.campaignSpentUsd + takerPaysUsd).toFixed(2)} exceeds CAMPAIGN_CAP_USD ($${config.CAMPAIGN_CAP_USD})`,
    )
  }

  // 6. Slippage guard
  let slippageBps: number | undefined
  if (input.previewRate !== undefined && input.firmRate !== undefined) {
    slippageBps = computeSlippageBps(input.previewRate, input.firmRate)
    if (slippageBps > config.MAX_SLIPPAGE_BPS) {
      reasons.push(
        `Slippage ${slippageBps.toFixed(1)} bps exceeds MAX_SLIPPAGE_BPS (${config.MAX_SLIPPAGE_BPS})`,
      )
    }
  }

  // 7. Quote expiry guard
  if (input.expiresAt !== undefined) {
    const expMs = Date.parse(input.expiresAt)
    if (!Number.isFinite(expMs) || now >= expMs) {
      reasons.push(`Quote expired at ${input.expiresAt}`)
    }
  }

  // 8. Human approval gate
  if (config.REQUIRE_HUMAN_APPROVAL && !input.humanApproved) {
    reasons.push('Human approval is required before execution')
  }

  return {
    allowed: reasons.length === 0,
    reasons,
    takerPaysUsd,
    slippageBps,
  }
}

export function assertPayoutPolicy(config: AppConfig, input: PolicyCheckInput): PolicyResult {
  const result = evaluatePayoutPolicy(config, input)
  if (!result.allowed) {
    throw new Error(`Policy refused payout:\n- ${result.reasons.join('\n- ')}`)
  }
  return result
}
