---
name: hackathon-submission
description: Checklist and evidence collection for submitting to Celo "Agents Open for Business" Track 1 on Loops. Use when preparing evidence, README, demo video, or the Loops entry form.
---

# Hackathon submission checklist (Track 1: Stablecoin Corridors)

Source: https://www.loops.house/agents-open-for-business and the Celo DevRel newsletter of Dec 3 2026 (https://celo-devs.beehiiv.com/p/agents-open-for-business-final-days-to-ship). Deadline **Mon Dec 7 2026, 09:00 GMT = 10:00 WAT**. Our internal target is Sun Dec 6, 22:00 WAT.

## Track 1 requirements (project is not scored in the track if it misses one)

- [ ] At least one **tagged Textile FX conversion on Celo mainnet** in a listed corridor (USD₮ ↔ cNGN), used in the product flow.
- [ ] A **local-stablecoin payment (cNGN) that reaches a recipient outside the team**.
- [ ] **ERC-8004 identity** registered (agent ID).
- [ ] Not arbitrage, not self-trading, not acting as a Textile maker.
- [ ] In the entry: **the wallets, corridors and sample conversion hashes**.

## Every-track entry checklist

- [ ] Public GitHub repo that resolves at judging; code written from 20 Nov 2026.
- [ ] Celo mainnet only (testnet references fine).
- [ ] Project details: logo, tagline, description, screenshots, demo URL, short walkthrough video.
- [ ] ERC-8004 agent ID (and Self Agent ID recommended).
- [ ] Attribution tag on every tx we want counted (x402 PayTo not needed for us).
- [ ] **Who uses your agent**: the named person or business, the job done, and how you reached your users and volume (be honest).
- [ ] Payout wallet on Celo (prizes are paid in CELO).
- [ ] Team contacts and X handles; follow @Celo and @CeloDevs on X.
- [ ] Claim perks if wanted: Chainstack Growth Plan 3 months (code on the hackathon page).

## Judging (Track 1): 25% each

Quality of execution · clear value proposition · initial traction with tagged onchain activity · a named user with a real job done. Textile and Celo Core Co. judge. Celo DevRel shortlists from onchain data and a Loops judge's reading of the repo, so the README and the code must be legible.

## Evidence to keep (commit a redacted copy to `evidence/`)

- Agent wallet address, recipient wallet addresses (with the recipient's consent), corridor (USD₮→cNGN, chain 42220).
- Hashes: the client's USD₮ payment, the approval, the Textile swap, each cNGN transfer, the ERC-8004 registration. Celoscan links for each.
- `verifyTx` output for each counted hash.
- Named user: name (with consent), what job, date, amount, screenshot from their side.

## Independent-user rules (from the FAQ)

An independent user is a wallet outside the team that was not funded by us or our main funder. Liquidity pools, routers, Textile makers and exchange wallets don't count. Arbitrage and self-trading score zero. Activity is reviewed before judging; "tell us in your submission where your users and volume came from". Gas that a relayer pays is not our contribution; describe the architecture.

## Open items to confirm (TODO-verify)

- Demo video length/format limits on the Loops form.
- Exact Loops form fields (log in and read the enroll form before Sunday).
- Whether AskBots round 2 ran Dec 3 18:00 GMT (newsletter) or Dec 4 (hackathon page); check the repo's GitHub issues either way and fix what's actionable.