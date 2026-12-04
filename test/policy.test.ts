import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { loadConfig } from '../src/lib/config.js'
import { TEXTILE, TOKENS } from '../src/lib/constants.js'
import { evaluatePayoutPolicy } from '../src/lib/policy.js'

const ALLOWLISTED = '0x1111111111111111111111111111111111111111'
const UNLISTED = '0x2222222222222222222222222222222222222222'

const baseConfig = loadConfig({
  DRY_RUN: 'true',
  MAINNET_ENABLED: 'false',
  REQUIRE_HUMAN_APPROVAL: 'true',
  RECIPIENT_ALLOWLIST: ALLOWLISTED,
  PER_PAYOUT_CAP_USD: '10',
  DAILY_CAP_USD: '25',
  CAMPAIGN_CAP_USD: '50',
  MAX_SLIPPAGE_BPS: '100',
})

const tempDirs: string[] = []
afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('policy engine', () => {
  it('allows valid payout within caps and allowlist', () => {
    const res = evaluatePayoutPolicy(baseConfig, {
      recipientAddresses: [ALLOWLISTED],
      sellToken: TOKENS.USDT.address,
      buyToken: TOKENS.CNGN.address,
      reactorAddress: TEXTILE.limitOrderReactor,
      takerPaysAtomic: 5_000_000n, // $5
      previewRate: 1450,
      firmRate: 1445,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      dailySpentUsd: 0,
      campaignSpentUsd: 0,
      humanApproved: true,
      killSwitchPath: '/tmp/nonexistent-kill-file-12345',
    })
    expect(res.allowed).toBe(true)
    expect(res.reasons).toEqual([])
  })

  it('refuses unlisted recipient', () => {
    const res = evaluatePayoutPolicy(baseConfig, {
      recipientAddresses: [UNLISTED],
      sellToken: TOKENS.USDT.address,
      buyToken: TOKENS.CNGN.address,
      takerPaysAtomic: 5_000_000n,
      dailySpentUsd: 0,
      campaignSpentUsd: 0,
      humanApproved: true,
      killSwitchPath: '/tmp/nonexistent-kill-file-12345',
    })
    expect(res.allowed).toBe(false)
    expect(res.reasons.some((r) => r.includes('RECIPIENT_ALLOWLIST'))).toBe(true)
  })

  it('refuses when per-payout, daily, or campaign caps are exceeded', () => {
    const res = evaluatePayoutPolicy(baseConfig, {
      recipientAddresses: [ALLOWLISTED],
      sellToken: TOKENS.USDT.address,
      buyToken: TOKENS.CNGN.address,
      takerPaysAtomic: 12_000_000n, // $12 > $10 per-payout cap
      dailySpentUsd: 20, // 20 + 12 = $32 > $25 daily cap
      campaignSpentUsd: 45, // 45 + 12 = $57 > $50 campaign cap
      humanApproved: true,
      killSwitchPath: '/tmp/nonexistent-kill-file-12345',
    })
    expect(res.allowed).toBe(false)
    expect(res.reasons.some((r) => r.includes('PER_PAYOUT_CAP_USD'))).toBe(true)
    expect(res.reasons.some((r) => r.includes('DAILY_CAP_USD'))).toBe(true)
    expect(res.reasons.some((r) => r.includes('CAMPAIGN_CAP_USD'))).toBe(true)
  })

  it('refuses excessive slippage and expired quotes', () => {
    const now = Date.now()
    const res = evaluatePayoutPolicy(baseConfig, {
      recipientAddresses: [ALLOWLISTED],
      sellToken: TOKENS.USDT.address,
      buyToken: TOKENS.CNGN.address,
      takerPaysAtomic: 5_000_000n,
      previewRate: 1500,
      firmRate: 1450, // 333 bps > 100 bps
      expiresAt: new Date(now - 1000).toISOString(),
      dailySpentUsd: 0,
      campaignSpentUsd: 0,
      humanApproved: true,
      killSwitchPath: '/tmp/nonexistent-kill-file-12345',
      nowMs: now,
    })
    expect(res.allowed).toBe(false)
    expect(res.reasons.some((r) => r.includes('MAX_SLIPPAGE_BPS'))).toBe(true)
    expect(res.reasons.some((r) => r.includes('expired'))).toBe(true)
  })

  it('refuses when kill switch file exists or human approval missing', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'corridor-kill-'))
    tempDirs.push(dir)
    const killFile = path.join(dir, 'KILL')
    writeFileSync(killFile, 'stop', 'utf8')

    const res = evaluatePayoutPolicy(baseConfig, {
      recipientAddresses: [ALLOWLISTED],
      sellToken: TOKENS.USDT.address,
      buyToken: TOKENS.CNGN.address,
      takerPaysAtomic: 5_000_000n,
      dailySpentUsd: 0,
      campaignSpentUsd: 0,
      humanApproved: false,
      killSwitchPath: killFile,
    })
    expect(res.allowed).toBe(false)
    expect(res.reasons.some((r) => r.includes('Kill switch'))).toBe(true)
    expect(res.reasons.some((r) => r.includes('Human approval'))).toBe(true)
  })
})
