import { randomBytes } from 'node:crypto'
import type { Address, Hex } from 'viem'
import { z } from 'zod'
import { CELO_CHAIN_ID, TEXTILE } from './constants.js'
import type { TaggedWalletBundle } from './chain.js'

const REQUEST_TIMEOUT_MS = 75_000

export interface RfqParams {
  chainId?: number
  sellToken: Address
  buyToken: Address
  sellAmount?: string
  buyAmount?: string
}

const previewDataSchema = z.object({
  status: z.enum(['preview', 'quoted', 'no_quote']),
  sellAmount: z.string().optional(),
  buyAmount: z.string().optional(),
  takerPays: z.string().optional(),
  makerPays: z.string().optional(),
  feeAmount: z.string().optional(),
  rateRay: z.string().optional(),
  availableSellAmount: z.string().optional(),
  rate: z.union([z.string(), z.number()]).optional(),
  feeBps: z.number().optional(),
  reason: z.string().optional(),
  retryAfterMs: z.number().optional(),
})

const firmSwapTxSchema = z.object({
  to: z.string(),
  data: z.string(),
  value: z.string().default('0'),
})

const firmQuoteDataSchema = z.object({
  status: z.enum(['quoted', 'no_quote']),
  rfqId: z.string().optional(),
  claimToken: z.string().optional(),
  reactor: z.string().optional(),
  takerPays: z.string().optional(),
  makerPays: z.string().optional(),
  sellAmount: z.string().optional(),
  buyAmount: z.string().optional(),
  expiresAt: z.string().optional(),
  transactions: z
    .object({
      swap: firmSwapTxSchema.optional(),
    })
    .optional(),
  reason: z.string().optional(),
  retryAfterMs: z.number().optional(),
})

export type PreviewQuote = z.infer<typeof previewDataSchema>
export type FirmQuote = z.infer<typeof firmQuoteDataSchema>

export interface TakerProof {
  nonce: Hex
  issuedAt: number
  signature: Hex
}

export async function signTakerProof(
  wallet: TaggedWalletBundle,
  chainId: number = CELO_CHAIN_ID,
): Promise<TakerProof> {
  const nonce = `0x${randomBytes(32).toString('hex')}` as Hex
  const issuedAt = Date.now()

  const signature = await wallet.baseWallet.signTypedData({
    account: wallet.account,
    domain: {
      name: TEXTILE.takerControlDomainName,
      version: TEXTILE.takerControlDomainVersion,
      chainId,
    },
    types: {
      TakerControl: [
        { name: 'taker', type: 'address' },
        { name: 'chainId', type: 'uint256' },
        { name: 'nonce', type: 'bytes32' },
        { name: 'issuedAt', type: 'uint256' },
      ],
    },
    primaryType: 'TakerControl',
    message: {
      taker: wallet.account.address,
      chainId: BigInt(chainId),
      nonce,
      issuedAt: BigInt(issuedAt),
    },
  })

  return { nonce, issuedAt, signature }
}

function validateAmountPair(params: RfqParams): void {
  const hasSell = params.sellAmount !== undefined
  const hasBuy = params.buyAmount !== undefined
  if (hasSell === hasBuy) {
    throw new Error('Specify exactly one of sellAmount or buyAmount')
  }
}

function extractDataEnvelope(json: unknown): unknown {
  if (json && typeof json === 'object' && 'data' in json) {
    return (json as { data: unknown }).data
  }
  return json
}

export function computeRateFromQuote(buyAtomic: string, sellAtomic: string): number {
  const buy = Number(buyAtomic)
  const sell = Number(sellAtomic)
  if (!Number.isFinite(buy) || !Number.isFinite(sell) || sell <= 0) return 0
  return buy / sell
}

export class TextileClient {
  constructor(
    private readonly apiBase: string = TEXTILE.apiBase,
    private readonly apiKey?: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  private buildHeaders(extra: Record<string, string> = {}): Record<string, string> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...extra,
    }
    if (this.apiKey) {
      headers['X-Api-Key'] = this.apiKey
    }
    return headers
  }

  private async postJson(
    path: string,
    body: unknown,
    extraHeaders: Record<string, string> = {},
  ): Promise<{ status: number; json: unknown }> {
    const res = await this.fetchImpl(`${this.apiBase}${path}`, {
      method: 'POST',
      headers: this.buildHeaders(extraHeaders),
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    const json = await res.json().catch(() => ({}))
    return { status: res.status, json }
  }

  async preview(params: RfqParams): Promise<PreviewQuote> {
    validateAmountPair(params)
    const payload = {
      chainId: params.chainId ?? CELO_CHAIN_ID,
      sellToken: params.sellToken,
      buyToken: params.buyToken,
      ...(params.sellAmount !== undefined ? { sellAmount: params.sellAmount } : {}),
      ...(params.buyAmount !== undefined ? { buyAmount: params.buyAmount } : {}),
    }

    const { status, json } = await this.postJson('/rfq/preview', payload)
    if (status < 200 || status >= 300) {
      throw new Error(`Textile preview failed (${status}): ${JSON.stringify(json)}`)
    }
    return previewDataSchema.parse(extractDataEnvelope(json))
  }

  /**
   * Requests a firm RFQ quote. Sends unsigned first; if Textile returns 401
   * with `proof_of_control_required`, signs EIP-712 TakerControl and retries once.
   */
  async requestFirmQuote(params: RfqParams, wallet: TaggedWalletBundle): Promise<FirmQuote> {
    validateAmountPair(params)
    const chainId = params.chainId ?? CELO_CHAIN_ID
    const baseBody = {
      chainId,
      sellToken: params.sellToken,
      buyToken: params.buyToken,
      taker: wallet.account.address,
      ...(params.sellAmount !== undefined ? { sellAmount: params.sellAmount } : {}),
      ...(params.buyAmount !== undefined ? { buyAmount: params.buyAmount } : {}),
      ...(this.apiKey ? { includeAttribution: false } : {}),
    }

    let { status, json } = await this.postJson('/rfq/request', baseBody)

    if (status === 401) {
      const reason =
        (json as { error?: { details?: { reason?: string } } })?.error?.details?.reason ?? ''
      if (reason === 'proof_of_control_required') {
        const takerProof = await signTakerProof(wallet, chainId)
        const retry = await this.postJson('/rfq/request', {
          ...baseBody,
          takerProof,
        })
        status = retry.status
        json = retry.json
      }
    }

    if (status < 200 || status >= 300) {
      throw new Error(`Textile firm request failed (${status}): ${JSON.stringify(json)}`)
    }

    return firmQuoteDataSchema.parse(extractDataEnvelope(json))
  }

  async submitOrder(rfqId: string, txHash: Hex, claimToken?: string): Promise<unknown> {
    const headers: Record<string, string> = {}
    if (claimToken) headers['X-Rfq-Claim'] = claimToken

    const { status, json } = await this.postJson(`/rfq/${rfqId}/submit`, { txHash }, headers)
    if (status < 200 || status >= 300) {
      throw new Error(`Textile submit failed (${status}): ${JSON.stringify(json)}`)
    }
    return json
  }

  async getStatus(rfqId: string, claimToken?: string): Promise<unknown> {
    const headers = this.buildHeaders(claimToken ? { 'X-Rfq-Claim': claimToken } : {})
    const res = await this.fetchImpl(`${this.apiBase}/rfq/${rfqId}`, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    const json = await res.json().catch(() => ({}))
    if (!res.ok) {
      throw new Error(`Textile status failed (${res.status}): ${JSON.stringify(json)}`)
    }
    return json
  }
}
