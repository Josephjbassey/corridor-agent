import 'dotenv/config'
import { getAddress, isAddress, type Address, type Hex } from 'viem'
import { z } from 'zod'
import { DEFAULT_RPC, TEXTILE } from './constants.js'

const boolFromEnv = (defaultValue: boolean) =>
  z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val.trim() === '') return defaultValue
      const normalized = val.trim().toLowerCase()
      if (normalized === 'true' || normalized === '1') return true
      if (normalized === 'false' || normalized === '0') return false
      throw new Error(`Invalid boolean env value: "${val}"`)
    })

const positiveNumFromEnv = (defaultValue: number) =>
  z
    .string()
    .optional()
    .transform((val) => {
      if (val === undefined || val.trim() === '') return defaultValue
      const n = Number(val)
      if (!Number.isFinite(n) || n <= 0) {
        throw new Error(`Expected positive number, got "${val}"`)
      }
      return n
    })

const addressListFromEnv = z
  .string()
  .optional()
  .transform((val): Address[] => {
    if (!val || val.trim() === '') return []
    return val
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((addr) => {
        if (!isAddress(addr)) {
          throw new Error(`Invalid address in RECIPIENT_ALLOWLIST: "${addr}"`)
        }
        return getAddress(addr)
      })
  })

const optionalPrivateKey = z
  .string()
  .optional()
  .transform((val): Hex | undefined => {
    if (!val || val.trim() === '') return undefined
    const trimmed = val.trim()
    if (!/^0x[0-9a-fA-F]{64}$/.test(trimmed)) {
      throw new Error('AGENT_PRIVATE_KEY must be a 0x-prefixed 32-byte hex string')
    }
    return trimmed as Hex
  })

const envSchema = z.object({
  // Identity / Attribution
  ATTRIBUTION_CODE: z
    .string()
    .regex(/^[a-z0-9_]{1,32}$/, 'ATTRIBUTION_CODE must match ^[a-z0-9_]{1,32}$')
    .optional(),
  GITHUB_REPO_SLUG: z.string().min(3).optional(),
  ERC8004_AGENT_ID: z.string().optional(),

  // Chain
  CELO_RPC_URL: z
    .string()
    .optional()
    .transform((val) => (val && val.trim() !== '' ? val.trim() : DEFAULT_RPC)),
  AGENT_PRIVATE_KEY: optionalPrivateKey,

  // Textile FX
  TEXTILE_API_BASE: z
    .string()
    .optional()
    .transform((val) => (val && val.trim() !== '' ? val.trim() : TEXTILE.apiBase)),
  TEXTILE_API_KEY: z.string().optional(),

  // Safety defaults: fail closed
  DRY_RUN: boolFromEnv(true),
  MAINNET_ENABLED: boolFromEnv(false),
  REQUIRE_HUMAN_APPROVAL: boolFromEnv(true),
  RECIPIENT_ALLOWLIST: addressListFromEnv,
  PER_PAYOUT_CAP_USD: positiveNumFromEnv(10),
  DAILY_CAP_USD: positiveNumFromEnv(25),
  CAMPAIGN_CAP_USD: positiveNumFromEnv(50),
  MAX_SLIPPAGE_BPS: positiveNumFromEnv(100),

  // Admin UI
  PORT: z
    .string()
    .optional()
    .transform((val) => {
      if (!val || val.trim() === '') return 3000
      const p = Number(val)
      if (!Number.isInteger(p) || p < 1 || p > 65535) {
        throw new Error(`Invalid PORT: "${val}"`)
      }
      return p
    }),
  ADMIN_TOKEN: z.string().optional(),

  // Optional
  LLM_API_KEY: z.string().optional(),
  LLM_MODEL: z.string().optional(),
  SELF_AGENT_ID: z.string().optional(),
})

export type AppConfig = z.infer<typeof envSchema>

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  return envSchema.parse(env)
}

/**
 * Assert that live mainnet config is complete before any signing/broadcasting.
 * Fails closed if private key, attribution code, or repo slug are missing.
 */
export function assertMainnetReady(config: AppConfig): asserts config is AppConfig & {
  AGENT_PRIVATE_KEY: Hex
  ATTRIBUTION_CODE: string
  GITHUB_REPO_SLUG: string
} {
  if (config.DRY_RUN) {
    throw new Error('Refusing mainnet action: DRY_RUN is true')
  }
  if (!config.MAINNET_ENABLED) {
    throw new Error('Refusing mainnet action: MAINNET_ENABLED is false')
  }
  if (!config.AGENT_PRIVATE_KEY) {
    throw new Error('Refusing mainnet action: AGENT_PRIVATE_KEY is missing')
  }
  if (!config.ATTRIBUTION_CODE) {
    throw new Error('Refusing mainnet action: ATTRIBUTION_CODE is missing')
  }
  if (!config.GITHUB_REPO_SLUG) {
    throw new Error('Refusing mainnet action: GITHUB_REPO_SLUG is missing')
  }
}
