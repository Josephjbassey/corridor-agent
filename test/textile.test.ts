import { describe, expect, it, vi } from 'vitest'
import { privateKeyToAccount } from 'viem/accounts'
import type { TaggedWalletBundle } from '../src/lib/chain.js'
import { TEXTILE, TOKENS } from '../src/lib/constants.js'
import { TextileClient } from '../src/lib/textile.js'

const TEST_PK = '0x1111111111111111111111111111111111111111111111111111111111111111' as const

function mockWallet(): TaggedWalletBundle {
  const account = privateKeyToAccount(TEST_PK)
  return {
    account,
    attributionCode: 'celo_test1234',
    baseWallet: {
      signTypedData: vi.fn().mockResolvedValue('0x' + 'ab'.repeat(65)),
    } as unknown as TaggedWalletBundle['baseWallet'],
    attributedWallet: {} as TaggedWalletBundle['attributedWallet'],
  }
}

describe('TextileClient', () => {
  it('parses preview quote response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: {
            status: 'quoted',
            sellAmount: '5000000',
            buyAmount: '7220000000',
            takerPays: '5000000',
          },
        }),
        { status: 200 },
      ),
    )

    const client = new TextileClient(TEXTILE.apiBase, undefined, fetchMock as typeof fetch)
    const q = await client.preview({
      sellToken: TOKENS.USDT.address,
      buyToken: TOKENS.CNGN.address,
      sellAmount: '5000000',
    })
    expect(q.status).toBe('quoted')
    expect(q.buyAmount).toBe('7220000000')
  })

  it('signs TakerControl proof and retries on 401 proof_of_control_required', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { details: { reason: 'proof_of_control_required' } },
          }),
          { status: 401 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: {
              status: 'quoted',
              rfqId: 'rfq_123',
              claimToken: 'claim_abc',
              reactor: TEXTILE.limitOrderReactor,
              takerPays: '5000000',
              expiresAt: new Date(Date.now() + 30_000).toISOString(),
              transactions: {
                swap: {
                  to: TEXTILE.limitOrderReactor,
                  data: '0xdeadbeef',
                  value: '0',
                },
              },
            },
          }),
          { status: 200 },
        ),
      )

    const client = new TextileClient(TEXTILE.apiBase, undefined, fetchMock as typeof fetch)
    const wallet = mockWallet()
    const firm = await client.requestFirmQuote(
      {
        sellToken: TOKENS.USDT.address,
        buyToken: TOKENS.CNGN.address,
        buyAmount: '7220000000',
      },
      wallet,
    )

    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(firm.status).toBe('quoted')
    expect(firm.rfqId).toBe('rfq_123')
  })
})
