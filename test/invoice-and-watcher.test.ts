import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CeloPublicClient } from '../src/lib/chain.js'
import { buildInvoice, totalCngnAtomicForInvoice } from '../src/lib/invoice.js'
import { JsonLedger } from '../src/lib/ledger.js'
import { scanIncomingUsdtPayments } from '../src/lib/payment-watcher.js'

const tempDirs: string[] = []
afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    rmSync(dir, { recursive: true, force: true })
  }
})

describe('invoice & payment-watcher', () => {
  it('builds validated invoice with 6-decimal atomic amounts', () => {
    const inv = buildInvoice({
      clientName: 'Acme Studio',
      description: 'Sprint 1',
      totalUsdt: 5,
      lines: [
        {
          recipientName: 'Ada',
          recipientAddress: '0x1111111111111111111111111111111111111111',
          amountNgn: 3000,
        },
        {
          recipientName: 'Tunde',
          recipientAddress: '0x2222222222222222222222222222222222222222',
          amountNgn: 2000,
        },
      ],
    })

    expect(inv.totalUsdtAtomic).toBe('5000000')
    expect(totalCngnAtomicForInvoice(inv)).toBe(5_000_000_000n)
    expect(inv.status).toBe('awaiting_payment')
  })

  it('matches incoming USD₮ Transfer logs idempotently', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'corridor-watch-'))
    tempDirs.push(dir)
    const ledger = new JsonLedger(path.join(dir, 'ledger.json'))

    const inv = buildInvoice({
      clientName: 'Acme Studio',
      totalUsdt: 5,
      lines: [
        {
          recipientName: 'Ada',
          recipientAddress: '0x1111111111111111111111111111111111111111',
          amountNgn: 5000,
        },
      ],
    })
    ledger.upsertInvoice(inv)

    const txHash = ('0x' + 'b'.repeat(64)) as `0x${string}`
    const mockClient = {
      getBlockNumber: vi.fn().mockResolvedValue(1000n),
      getLogs: vi.fn().mockResolvedValue([
        {
          transactionHash: txHash,
          args: {
            from: '0x3333333333333333333333333333333333333333',
            to: '0x4444444444444444444444444444444444444444',
            value: 5_000_000n,
          },
        },
      ]),
    } as unknown as CeloPublicClient

    const first = await scanIncomingUsdtPayments(
      mockClient,
      ledger,
      '0x4444444444444444444444444444444444444444',
    )
    expect(first.matchedInvoices).toEqual([inv.id])
    expect(ledger.getInvoice(inv.id)?.status).toBe('paid')
    expect(ledger.getInvoice(inv.id)?.paymentTxHash).toBe(txHash)

    // Second scan should be idempotent
    const second = await scanIncomingUsdtPayments(
      mockClient,
      ledger,
      '0x4444444444444444444444444444444444444444',
    )
    expect(second.matchedInvoices).toEqual([])
    expect(ledger.read().transactions).toHaveLength(1)
  })
})
