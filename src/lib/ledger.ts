import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { z } from 'zod'

export const DEFAULT_LEDGER_PATH = path.resolve(process.cwd(), 'data', 'ledger.json')

export const payoutLineSchema = z.object({
  id: z.string().min(1),
  recipientName: z.string().min(1),
  recipientAddress: z.string().regex(/^0x[0-9a-fA-F]{40}$/),
  amountNgn: z.number().positive(),
  amountCngnAtomic: z.string(),
  txHash: z.string().optional(),
  status: z.enum(['pending', 'sent', 'failed']).default('pending'),
})

export const invoiceSchema = z.object({
  id: z.string().min(1),
  clientName: z.string().min(1),
  description: z.string().default(''),
  totalUsdt: z.number().positive(),
  totalUsdtAtomic: z.string(),
  paymentTxHash: z.string().optional(),
  paidAt: z.string().optional(),
  status: z
    .enum(['draft', 'awaiting_payment', 'paid', 'approved', 'completed', 'rejected'])
    .default('awaiting_payment'),
  lines: z.array(payoutLineSchema).min(1),
  swapTxHash: z.string().optional(),
  swapRfqId: z.string().optional(),
  takerPaysUsd: z.number().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const txRecordSchema = z.object({
  txHash: z.string().regex(/^0x[0-9a-fA-F]{64}$/),
  kind: z.enum(['payment_in', 'approve', 'swap', 'payout', 'register_8004', 'self_test']),
  invoiceId: z.string().optional(),
  token: z.string(),
  amountAtomic: z.string(),
  usdValue: z.number().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  attributionVerified: z.boolean().default(false),
  attributionCodes: z.array(z.string()).default([]),
  createdAt: z.string(),
})

export const ledgerSchema = z.object({
  version: z.literal(1),
  invoices: z.array(invoiceSchema),
  transactions: z.array(txRecordSchema),
})

export type PayoutLine = z.infer<typeof payoutLineSchema>
export type Invoice = z.infer<typeof invoiceSchema>
export type TxRecord = z.infer<typeof txRecordSchema>
export type LedgerData = z.infer<typeof ledgerSchema>

export function emptyLedger(): LedgerData {
  return { version: 1, invoices: [], transactions: [] }
}

export class JsonLedger {
  constructor(private readonly filePath: string = DEFAULT_LEDGER_PATH) {}

  read(): LedgerData {
    try {
      const raw = readFileSync(this.filePath, 'utf8')
      return ledgerSchema.parse(JSON.parse(raw))
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code === 'ENOENT') {
        return emptyLedger()
      }
      throw err
    }
  }

  write(data: LedgerData): void {
    const validated = ledgerSchema.parse(data)
    const dir = path.dirname(this.filePath)
    mkdirSync(dir, { recursive: true })
    const tmp = `${this.filePath}.tmp`
    writeFileSync(tmp, JSON.stringify(validated, null, 2) + '\n', 'utf8')
    renameSync(tmp, this.filePath)
  }

  /**
   * Idempotent by txHash: if a transaction with the same hash already exists,
   * returns `{ inserted: false, record }` without duplicating.
   */
  recordTransaction(record: TxRecord): { inserted: boolean; record: TxRecord } {
    const data = this.read()
    const existing = data.transactions.find(
      (t) => t.txHash.toLowerCase() === record.txHash.toLowerCase(),
    )
    if (existing) {
      return { inserted: false, record: existing }
    }
    const parsed = txRecordSchema.parse(record)
    data.transactions.push(parsed)
    this.write(data)
    return { inserted: true, record: parsed }
  }

  upsertInvoice(invoice: Invoice): Invoice {
    const data = this.read()
    const parsed = invoiceSchema.parse(invoice)
    const idx = data.invoices.findIndex((i) => i.id === parsed.id)
    if (idx >= 0) {
      data.invoices[idx] = parsed
    } else {
      data.invoices.push(parsed)
    }
    this.write(data)
    return parsed
  }

  getInvoice(id: string): Invoice | undefined {
    return this.read().invoices.find((i) => i.id === id)
  }

  getSpendTotals(now: Date = new Date()): { dailyUsd: number; campaignUsd: number } {
    const dayPrefix = now.toISOString().slice(0, 10)
    const data = this.read()
    let dailyUsd = 0
    let campaignUsd = 0

    for (const tx of data.transactions) {
      if (tx.kind === 'swap' && typeof tx.usdValue === 'number') {
        campaignUsd += tx.usdValue
        if (tx.createdAt.startsWith(dayPrefix)) {
          dailyUsd += tx.usdValue
        }
      }
    }
    return { dailyUsd, campaignUsd }
  }
}
