import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { JsonLedger } from '../src/lib/ledger.js'

const tempDirs: string[] = []
afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('JsonLedger', () => {
  it('records transactions idempotently by txHash and computes spend totals', () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'corridor-ledger-'))
    tempDirs.push(dir)
    const ledger = new JsonLedger(path.join(dir, 'ledger.json'))

    const now = new Date().toISOString()
    const txHash = '0x' + 'a'.repeat(64)

    const first = ledger.recordTransaction({
      txHash,
      kind: 'swap',
      token: 'USDT->cNGN',
      amountAtomic: '5000000',
      usdValue: 5,
      attributionVerified: true,
      attributionCodes: ['celo_test'],
      createdAt: now,
    })
    const dup = ledger.recordTransaction({
      txHash,
      kind: 'swap',
      token: 'USDT->cNGN',
      amountAtomic: '5000000',
      usdValue: 5,
      attributionVerified: true,
      attributionCodes: ['celo_test'],
      createdAt: now,
    })

    expect(first.inserted).toBe(true)
    expect(dup.inserted).toBe(false)
    expect(ledger.read().transactions).toHaveLength(1)

    const totals = ledger.getSpendTotals(new Date(now))
    expect(totals.dailyUsd).toBe(5)
    expect(totals.campaignUsd).toBe(5)
  })
})
