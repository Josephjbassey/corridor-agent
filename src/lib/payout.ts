import type { Address, Hex } from 'viem'
import { celo } from 'viem/chains'
import {
  ensureReactorAllowance,
  getErc20Balance,
  sendTaggedErc20Transfer,
  type CeloPublicClient,
  type TaggedWalletBundle,
} from './chain.js'
import { assertMainnetReady, type AppConfig } from './config.js'
import { TEXTILE, TOKENS } from './constants.js'
import { totalCngnAtomicForInvoice } from './invoice.js'
import type { Invoice, JsonLedger } from './ledger.js'
import { assertPayoutPolicy, atomicUsdtToUsd, evaluatePayoutPolicy } from './policy.js'
import { computeRateFromQuote, TextileClient } from './textile.js'

export interface PayoutPlan {
  invoiceId: string
  dryRun: boolean
  totalCngnAtomic: string
  totalNgn: number
  previewTakerPaysAtomic: string
  previewTakerPaysUsd: number
  previewRate: number
  policyAllowed: boolean
  policyReasons: string[]
  recipients: Array<{
    name: string
    address: string
    amountNgn: number
    amountCngnAtomic: string
  }>
}

export async function planInvoicePayout(
  config: AppConfig,
  ledger: JsonLedger,
  textile: TextileClient,
  invoice: Invoice,
  humanApproved: boolean,
): Promise<PayoutPlan> {
  const totalCngn = totalCngnAtomicForInvoice(invoice)
  const preview = await textile.preview({
    sellToken: TOKENS.USDT.address,
    buyToken: TOKENS.CNGN.address,
    buyAmount: totalCngn.toString(),
  })

  if (preview.status === 'no_quote' || !preview.takerPays) {
    throw new Error(`Textile preview unavailable (${preview.status}): ${preview.reason ?? 'no_quote'}`)
  }

  const takerPaysAtomic = BigInt(preview.takerPays)
  const previewRate = computeRateFromQuote(totalCngn.toString(), preview.takerPays)
  const { dailyUsd, campaignUsd } = ledger.getSpendTotals()

  const policy = evaluatePayoutPolicy(config, {
    recipientAddresses: invoice.lines.map((l) => l.recipientAddress as Address),
    sellToken: TOKENS.USDT.address,
    buyToken: TOKENS.CNGN.address,
    reactorAddress: TEXTILE.limitOrderReactor,
    takerPaysAtomic,
    previewRate,
    firmRate: previewRate,
    dailySpentUsd: dailyUsd,
    campaignSpentUsd: campaignUsd,
    humanApproved,
  })

  return {
    invoiceId: invoice.id,
    dryRun: config.DRY_RUN || !config.MAINNET_ENABLED,
    totalCngnAtomic: totalCngn.toString(),
    totalNgn: invoice.lines.reduce((s, l) => s + l.amountNgn, 0),
    previewTakerPaysAtomic: preview.takerPays,
    previewTakerPaysUsd: atomicUsdtToUsd(takerPaysAtomic),
    previewRate,
    policyAllowed: policy.allowed,
    policyReasons: policy.reasons,
    recipients: invoice.lines.map((l) => ({
      name: l.recipientName,
      address: l.recipientAddress,
      amountNgn: l.amountNgn,
      amountCngnAtomic: l.amountCngnAtomic,
    })),
  }
}

export async function executeInvoicePayout(opts: {
  config: AppConfig
  ledger: JsonLedger
  textile: TextileClient
  publicClient: CeloPublicClient
  wallet?: TaggedWalletBundle
  invoice: Invoice
  humanApproved: boolean
}): Promise<{
  mode: 'dry_run' | 'mainnet'
  plan: PayoutPlan
  swapTxHash?: Hex
  payoutTxHashes?: Hex[]
}> {
  const { config, ledger, textile, publicClient, wallet, invoice, humanApproved } = opts
  const plan = await planInvoicePayout(config, ledger, textile, invoice, humanApproved)

  if (config.DRY_RUN || !config.MAINNET_ENABLED) {
    return { mode: 'dry_run', plan }
  }

  assertMainnetReady(config)
  if (!wallet) {
    throw new Error('Tagged wallet bundle is required for mainnet execution')
  }

  const totalCngn = totalCngnAtomicForInvoice(invoice)
  const firm = await textile.requestFirmQuote(
    {
      sellToken: TOKENS.USDT.address,
      buyToken: TOKENS.CNGN.address,
      buyAmount: totalCngn.toString(),
    },
    wallet,
  )

  if (firm.status !== 'quoted' || !firm.takerPays || !firm.transactions?.swap || !firm.rfqId) {
    throw new Error(`Firm quote failed (${firm.status}): ${firm.reason ?? 'no_quote'}`)
  }

  const takerPaysAtomic = BigInt(firm.takerPays)
  const firmRate = computeRateFromQuote(totalCngn.toString(), firm.takerPays)
  const { dailyUsd, campaignUsd } = ledger.getSpendTotals()

  // Enforce all policy checks against firm quote before any approval or swap
  assertPayoutPolicy(config, {
    recipientAddresses: invoice.lines.map((l) => l.recipientAddress as Address),
    sellToken: TOKENS.USDT.address,
    buyToken: TOKENS.CNGN.address,
    reactorAddress: (firm.reactor as Address | undefined) ?? TEXTILE.limitOrderReactor,
    takerPaysAtomic,
    previewRate: plan.previewRate,
    firmRate,
    expiresAt: firm.expiresAt,
    dailySpentUsd: dailyUsd,
    campaignSpentUsd: campaignUsd,
    humanApproved,
  })

  // 1. Approve USD₮ for LimitOrderReactor (exact takerPays)
  const approveHashes = await ensureReactorAllowance(
    publicClient,
    wallet,
    TOKENS.USDT.address,
    TEXTILE.limitOrderReactor,
    takerPaysAtomic,
  )
  for (const h of approveHashes) {
    ledger.recordTransaction({
      txHash: h,
      kind: 'approve',
      invoiceId: invoice.id,
      token: 'USDT',
      amountAtomic: takerPaysAtomic.toString(),
      from: wallet.account.address,
      to: TEXTILE.limitOrderReactor,
      attributionVerified: false,
      attributionCodes: [],
      createdAt: new Date().toISOString(),
    })
  }

  // 2. Re-check quote expiry right before broadcasting swap
  if (firm.expiresAt && Date.now() >= Date.parse(firm.expiresAt)) {
    throw new Error(`Firm quote ${firm.rfqId} expired at ${firm.expiresAt}; aborting before swap`)
  }

  const cngnBefore = await getErc20Balance(publicClient, TOKENS.CNGN.address, wallet.account.address)

  // 3. Broadcast transactions.swap via attributedWallet
  const swapTxHash = await wallet.attributedWallet.sendTransaction({
    to: firm.transactions.swap.to as Address,
    data: firm.transactions.swap.data as Hex,
    value: BigInt(firm.transactions.swap.value || '0'),
    account: wallet.account,
    chain: celo,
  })
  await publicClient.waitForTransactionReceipt({ hash: swapTxHash })

  // Courtesy submit to Textile
  await textile.submitOrder(firm.rfqId, swapTxHash, firm.claimToken).catch(() => undefined)

  const takerPaysUsd = atomicUsdtToUsd(takerPaysAtomic)
  ledger.recordTransaction({
    txHash: swapTxHash,
    kind: 'swap',
    invoiceId: invoice.id,
    token: 'USDT->cNGN',
    amountAtomic: takerPaysAtomic.toString(),
    usdValue: takerPaysUsd,
    from: wallet.account.address,
    to: firm.transactions.swap.to,
    attributionVerified: false,
    attributionCodes: [],
    createdAt: new Date().toISOString(),
  })

  const cngnAfter = await getErc20Balance(publicClient, TOKENS.CNGN.address, wallet.account.address)
  if (cngnAfter - cngnBefore < totalCngn) {
    throw new Error(
      `cNGN received (${(cngnAfter - cngnBefore).toString()}) is less than required (${totalCngn.toString()})`,
    )
  }

  // 4. Transfer cNGN to each allowlisted recipient
  const payoutTxHashes: Hex[] = []
  for (const line of invoice.lines) {
    const hash = await sendTaggedErc20Transfer(
      publicClient,
      wallet,
      TOKENS.CNGN.address,
      line.recipientAddress as Address,
      BigInt(line.amountCngnAtomic),
    )
    payoutTxHashes.push(hash)
    line.txHash = hash
    line.status = 'sent'

    ledger.recordTransaction({
      txHash: hash,
      kind: 'payout',
      invoiceId: invoice.id,
      token: 'cNGN',
      amountAtomic: line.amountCngnAtomic,
      from: wallet.account.address,
      to: line.recipientAddress,
      attributionVerified: false,
      attributionCodes: [],
      createdAt: new Date().toISOString(),
    })
  }

  invoice.status = 'completed'
  invoice.swapTxHash = swapTxHash
  invoice.swapRfqId = firm.rfqId
  invoice.takerPaysUsd = takerPaysUsd
  invoice.updatedAt = new Date().toISOString()
  ledger.upsertInvoice(invoice)

  return { mode: 'mainnet', plan, swapTxHash, payoutTxHashes }
}
