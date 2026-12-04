# Corridor Agent (working title)

> An invoicing and payout agent for freelancers and agencies: a client pays in USD₮ on Celo, the agent converts to cNGN on Textile FX and pays Nigerian workers, within hard spend caps and with human approval.

Built for the Celo **Agents Open for Business** hackathon, Track 1: Stablecoin Corridors (Textile FX).

## Status

Work in progress during the hackathon. See `PLAN.md`.

## Who it's for

TODO: named user and the real job (fill in after the first real job, honestly).

## How it works

TODO: diagram (invoice → USD₮ payment → Textile FX quote → conversion → cNGN payouts → ledger/evidence).

## Safety model

- Dry-run by default; mainnet must be enabled by the owner in `.env`.
- Recipient allowlist; per-payout, daily and campaign spend caps; slippage guard; human approval; kill switch.
- Only USD₮ and cNGN and the Textile reactor can be touched. Secrets only in `.env`.

## On-chain identity and attribution

- ERC-8004 agent ID: TODO (Celo mainnet, Identity Registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`).
- Every transaction carries an ERC-8021 attribution tag via `@celo/attribution-tags`.
- Verify: `npm run verify-tags`.

## Run it

```bash
cp .env.example .env     # then fill it in yourself
npm install
npm test
npm run preview-quote    # read-only Textile quote
npm run dev              # admin UI (dry-run by default)
```

## Evidence

See `evidence/` for the redacted transaction list, wallets, corridor and hashes.

## License

TODO: choose (MIT suggested).