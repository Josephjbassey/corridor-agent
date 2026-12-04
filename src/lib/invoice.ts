import { randomUUID } from 'node:crypto'
import { getAddress, isAddress } from 'viem'
import { z } from 'zod'
import { TOKENS } from './constants.js'
import type { Invoice, PayoutLine } from './ledger.js'

export const createInvoiceInputSchema = z.object({
  clientName: z.string().trim().min(1, 'Client name is required'),
  description: z.string().trim().optional().default(''),
  totalUsdt: z.coerce.number().positive('Total USD₮ must be positive'),
  lines: z
    .array(
      z.object({
        recipientName: z.string().trim().min(1, 'Recipient name is required'),
        recipientAddress: z
          .string()
          .trim()
          .refine((a) => isAddress(a), 'Invalid Celo address')
          .transform((a) => getAddress(a)),
        amountNgn: z.coerce.number().positive('NGN amount must be positive'),
      }),
    )
    .min(1, 'At least one payout line is required'),
})

export type CreateInvoiceInput = z.infer<typeof createInvoiceInputSchema>

export function toAtomic6(amount: number, decimals: number = 6): string {
  return BigInt(Math.round(amount * 10 ** decimals)).toString()
}

export function buildInvoice(rawInput: unknown): Invoice {
  const input = createInvoiceInputSchema.parse(rawInput)
  const now = new Date().toISOString()

  const lines: PayoutLine[] = input.lines.map((line, index) => ({
    id: `line_${index + 1}_${randomUUID().slice(0, 6)}`,
    recipientName: line.recipientName,
    recipientAddress: line.recipientAddress,
    amountNgn: line.amountNgn,
    amountCngnAtomic: toAtomic6(line.amountNgn, TOKENS.CNGN.decimals),
    status: 'pending',
  }))

  return {
    id: `inv_${randomUUID().slice(0, 8)}`,
    clientName: input.clientName,
    description: input.description,
    totalUsdt: input.totalUsdt,
    totalUsdtAtomic: toAtomic6(input.totalUsdt, TOKENS.USDT.decimals),
    status: 'awaiting_payment',
    lines,
    createdAt: now,
    updatedAt: now,
  }
}

export function totalCngnAtomicForInvoice(invoice: Invoice): bigint {
  return invoice.lines.reduce((acc, line) => acc + BigInt(line.amountCngnAtomic), 0n)
}
