import { codeFromRepo } from '@celo/attribution-tags'
import { describe, expect, it } from 'vitest'
import {
  assertAllowedSpender,
  assertAllowedToken,
  assertAttributionMatchesRepo,
} from '../src/lib/chain.js'
import { TEXTILE, TOKENS } from '../src/lib/constants.js'

describe('chain attribution & allowlists', () => {
  it('passes when attribution code matches codeFromRepo', () => {
    const slug = 'jabs/corridor-agent'
    const code = codeFromRepo(slug)
    expect(() => assertAttributionMatchesRepo(slug, code)).not.toThrow()
  })

  it('refuses when attribution code does not match repo slug', () => {
    expect(() => assertAttributionMatchesRepo('jabs/corridor-agent', 'celo_wrongcode')).toThrow(
      /Attribution code mismatch/,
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
