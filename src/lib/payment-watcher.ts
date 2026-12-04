import type { Address } from 'viem'
import { ERC20_TRANSFER_EVENT_ABI, type CeloPublicClient } from './chain.js'
import { TOKENS } from './constants.js'
import type { JsonLedger } from './ledger.js'

export interface ScanResult {
  scannedFromBlock: string
  scannedToBlock: string
  matchedInvoices: string[]
}

/**
 * Scans recent Celo blocks for USD₮ Transfer events to `agentAddress` and
 * matches them idempotently to `awaiting_payment` invoices by exact `totalUsdtAtomic`.
 */
export async function scanIncomingUsdtPayments(
  publicClient: CeloPublicClient,
  ledger: JsonLedger,
  agentAddress: Address,
  lookbackBlocks: bigint = 500n,
): Promise<ScanResult> {
  const latestBlock = await publicClient.getBlockNumber()
  const fromBlock = latestBlock > lookbackBlocks ? latestBlock - lookbackBlocks : 0n

  const logs = await publicClient.getLogs({
    address: TOKENS.USDT.address,
    event: ERC20_TRANSFER_EVENT_ABI[0],
    args: { to: agentAddress },
    fromBlock,
    toBlock: latestBlock,
  })

  const data = ledger.read()
  const matchedInvoices: string[] = []

  for (const log of logs) {
    const txHash = log.transactionHash
    const value = log.args.value
    const from = log.args.from
    if (!txHash || value === undefined) continue

    // Skip if already recorded in ledger
    const alreadyRecorded = data.transactions.some(
      (t) => t.txHash.toLowerCase() === txHash.toLowerCase(),
    )
    if (alreadyRecorded) continue

    const invoice = data.invoices.find(
      (inv) =>
        inv.status === 'awaiting_payment' && BigInt(inv.totalUsdtAtomic) === value,
    )
    if (!invoice) continue

    const now = new Date().toISOString()
    ledger.recordTransaction({
      txHash,
      kind: 'payment_in',
      invoiceId: invoice.id,
      token: 'USDT',
      amountAtomic: value.toString(),
      usdValue: Number(value) / 10 ** TOKENS.USDT.decimals,
      from,
      to: agentAddress,
      attributionVerified: false,
      attributionCodes: [],
      createdAt: now,
    })

    invoice.status = 'paid'
    invoice.paymentTxHash = txHash
    invoice.paidAt = now
    invoice.updatedAt = now
    ledger.upsertInvoice(invoice)
    matchedInvoices.push(invoice.id)
  }

  return {
    scannedFromBlock: fromBlock.toString(),
    scannedToBlock: latestBlock.toString(),
    matchedInvoices,
  }
}
