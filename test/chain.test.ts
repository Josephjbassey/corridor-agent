import { codeFromRepo } from '@celo/attribution-tags'
import { describe, expect, it } from 'vitest'
import {
  assertAllowedSpender,
  assertAllowedToken,
  assertAttributionMatchesRepo,
} from '../src/lib/chain.js'
import { TEXTILE, TOKENS } from '../src/lib/constants.js'

describe('chain attribution & allowlists', () => {
  it('returns true when attribution code matches codeFromRepo', () => {
    const slug = 'Josephjbassey/corridor-agent'
    const code = codeFromRepo(slug)
    expect(assertAttributionMatchesRepo(slug, code)).toBe(true)
  })

  it('allows valid Loops-issued tag even when it differs from codeFromRepo', () => {
    expect(assertAttributionMatchesRepo('Josephjbassey/corridor-agent', 'celo_bce73ae00a78')).toBe(
      false,
    )
  })

  it('rejects malformed attribution codes', () => {
    expect(() => assertAttributionMatchesRepo('Josephjbassey/corridor-agent', 'INVALID-TAG!')).toThrow(
      /Invalid ATTRIBUTION_CODE/,
    )
  })

  it('allows only USD₮ and cNGN tokens', () => {
    expect(() => assertAllowedToken(TOKENS.USDT.address)).not.toThrow()
    expect(() => assertAllowedToken(TOKENS.CNGN.address)).not.toThrow()
    expect(() =>
      assertAllowedToken('0x0000000000000000000000000000000000000001'),
    ).toThrow(/only USD₮ and cNGN/)
  })

  it('allows only Textile LimitOrderReactor as spender', () => {
    expect(() => assertAllowedSpender(TEXTILE.limitOrderReactor)).not.toThrow()
    expect(() =>
      assertAllowedSpender('0x0000000000000000000000000000000000000002'),
    ).toThrow(/only Textile LimitOrderReactor/)
  })
})
