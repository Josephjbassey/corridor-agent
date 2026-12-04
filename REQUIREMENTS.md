# Verified requirements: Track 1, Stablecoin Corridors (Textile FX)

Verified 2026-12-04 (WAT) by reading the pages linked below. Items marked TODO-verify are unconfirmed.

## Event facts

- Event: Agents Open for Business (Celo DevRel / Loops House). Page: https://www.loops.house/agents-open-for-business
- Prize pool $5,000 across four tracks. **Track 1 Stablecoin Corridors (Textile FX): 1st $1,000, 2nd $600, 3rd $400** (paid in CELO at the USD equivalent to the payout wallet).
- Build opened Fri Nov 20 2026, 14:00 GMT. **Submissions close Mon Dec 7 2026, 09:00 GMT (10:00 WAT).** Winners Fri Dec 11.
- One project can enter all four tracks and win in up to two; one placement per track.

## Track 1 brief

An agent that pays, gets paid, or pays out in a local stablecoin for a **named person or business**, converting on Textile FX between USD₮ and cNGN, IDRX, or Ripio's wFIAT (wARS, wBRL, wMXN, wCOP). Our idea: freelancer/agency invoicing and payout agent paying Nigerian workers in cNGN.

## Track 1 requirements (miss one and the project isn't scored in the track)

1. At least one tagged Textile FX conversion on Celo mainnet in a listed corridor, used in the product flow.
2. Payments in a local stablecoin reach a recipient outside the team.
3. ERC-8004 identity.
4. Arbitrage, self-trading and acting as a Textile maker do not count.
5. Entry must include the wallets, corridors and sample conversion hashes.

## Judging (Track 1): 25% each

Quality of execution; a clear value proposition; initial traction with tagged onchain activity; a named user with a real job done. Textile and Celo Core Co. judge Track 1. Celo DevRel shortlists from onchain data and the Loops judge's reading of the repo.

## Rules (all tracks)

- Celo mainnet only (testnet references in the repo are fine).
- Every entry registers its agent on ERC-8004. Self Agent ID is recommended.
- Public GitHub repo at registration that still resolves at judging.
- Attribution tag in every transaction to be counted. (x402 sellers also register a PayTo address; not relevant to us.)
- Code written during the hackathon, from 20 Nov.
- Sponsored gas is not a builder contribution.
- Follow @Celo and @CeloDevs on X.
- "Independent user": a wallet outside the team and not funded by the team or its main funder. Pools, routers, Textile makers and exchange wallets don't count.

## Submission contents (Loops entry)

Project on Celo mainnet; public repo; logo, tagline, description, screenshots, demo URL, short walkthrough video; ERC-8004 agent ID; attribution tag on every counted tx; who uses the agent (person or business, job, how users and volume were reached); payout wallet on Celo; team contacts and X handles.

## Key constants (Celo mainnet, chainId 42220)

| Item | Value |
| --- | --- |
| USD₮ | `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e` (6 decimals, verified on chain) |
| cNGN | `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f` (6 decimals, verified on chain) |
| Textile LimitOrderReactor | `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3` |
| ERC-8004 Identity Registry | `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` |
| ERC-8004 Reputation Registry | `0x8004BAa17C55a88189AE136b182e5fdA19dE9b63` |
| Self Agent ID registry (mainnet) | `0xaC3DF9ABf80d0F5c020C06B04Cced27763355944` |
| Textile RFQ API | `https://api.textilecredit.com/v2` (preview needs no auth) |
| RPC | `https://forno.celo.org` |

Other corridor tokens on Celo (wFIAT tokens use 18 decimals per the hackathon page): IDRX `0x18Bc5bcC660cf2B9cE3cd51a404aFe1a0cBD3C22`, wARS `0x0DC4F92879B7670e5f4e4e6e3c801D229129D90D`, wBRL `0xD76f5Faf6888e24D9F04Bf92a0c8B921FE4390e0`, wMXN `0x337E7456B420bD3481e7FA61fA9850343d610d34`, wCOP `0x8a1D45e102e886510e891d2Ec656a708991e2D76`.

## Faucets (open until Dec 7; Celo mainnet)

- CELO: https://app.faucetdrops.io/faucet/celo-agentic-hackathons-celo-3585, code `PM2M4C`, 0.25 CELO per claim.
- USD₮: https://app.faucetdrops.io/faucet/celo-agentic-hackathons-usdt-c654, code `QXO4ND` (third character is the letter O), 0.10 USD₮ per claim, first come first served.
- Textile's minimum RFQ on mainnet is about $1, so 0.10 USD₮ claims are not enough for a swap on their own (TODO-verify claim limits per address).

## Textile FX facts

- Docs: https://fx-docs.textilecredit.com , llms.txt: https://fx-docs.textilecredit.com/llms.txt , full docs: https://docs.textilecredit.com/llms-full.txt
- Celo corridors: cNGN↔USDT, wARS↔USDT, wBRL↔USDT, wMXN↔USDT, wCOP↔USDT, COPM↔USDT, IDRX↔USDT, VGBP↔USDT, VCHF↔USDT, G$↔USDT, cNGN↔G$, USAT↔USDT, USDC↔USDT, CELO↔USDT, WETH↔USDT.
- v2 RFQ API (preview, request, submit, status, cancel). The v1 limit-order API is deprecated.
- Wallet-only (keyless) works: sign a `TakerControl` EIP-712 proof; a Textile API key is optional.
- Taker fee 2 bps on Celo. No Celo testnet for Textile (BSC testnet 97 and Base Sepolia 84532 only).
- Hackathon FAQ on tagging Textile: request quotes with your wallet (no API key) and append your tag to `transactions.swap.data` before sending; if you use a Textile API key, leave `includeAttribution` off so your tag is the only one.

## Attribution tag

- ERC-8021 code appended to calldata. Repo: https://github.com/celo-org/attribution-tags (BUILDERS.md). npm: `@celo/attribution-tags`.
- Issued at enrollment; the Loops platform derives it from the GitHub `owner/repo` slug (`codeFromRepo`). Can't be added later.

## ERC-8004

- Guide: https://docs.celo.org/build-on-celo/build-with-ai/8004 · Explorer: https://8004scan.io · Spec: https://eips.ethereum.org/EIPS/eip-8004 · Contracts: https://github.com/erc-8004/erc-8004-contracts

## Self Agent ID (recommended, optional)

- https://docs.self.xyz/docs/agent-id/overview · SDK `@selfxyz/agent-sdk` · Nigeria is listed under full document support (TODO-verify passport type).

## Useful links

- Celopedia: https://celopedia.celo.org (optional skill: `npx skills add celo-org/celopedia-skills`)
- Kickoff/track livestreams: Celo YouTube; Stablecoin Corridors session with Textile was Tue Dec 1 14:00 GMT.
- Telegram: https://t.me/celoagenthackathons · Office hours Thursdays 12:00 GMT.
- DevRel newsletters: https://celo-devs.beehiiv.com/p/agents-open-for-business · .../agents-open-for-business-9-days-left-to-ship-your-agent · .../agents-open-for-business-final-days-to-ship
- Optional stretch (real-use credit in the FAQ): paid calls on buy, https://usebuy.ai/docs, `npm install -g @celo/buy` (Node 22+).

## Known inconsistencies / TODO-verify

- AskBots round 2: hackathon page says Fri Dec 4; the Dec 3 newsletter says Dec 3 at 18:00 GMT. Check the repo's issues.
- Loops enroll form fields and video limits: log in and read before Sunday.
- Whether "ERC-8004 identity" can be satisfied through the Self registry: don't rely on it.