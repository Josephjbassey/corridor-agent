# Corridor Agent

> An invoicing and payout agent for freelancers and agencies: a client pays in USD₮ on Celo, the agent converts to cNGN on Textile FX (ERC-8021 tagged) and pays Nigerian workers in cNGN, within hard spend caps and with human approval.

Built for the Celo **Agents Open for Business** hackathon, Track 1: Stablecoin Corridors (Textile FX).

## Who it's for

- TODO: named user and the real job (fill in after the first real job, with consent).

## How it works

```mermaid
flowchart LR
  C["Client Wallet"] -- "1. Pays USD₮" --> W["Agent Wallet (Celo Mainnet)"]
  W -- "2. Watcher detects Transfer" --> UI["Hono Admin UI + Policy Engine"]
  UI -- "3. Human Approve" --> TX["Textile FX v2 RFQ (USD₮ → cNGN)"]
  TX -- "4. Tagged Swap (ERC-8021)" --> W
  W -- "5. Tagged cNGN Transfers" --> F["Allowlisted Freelancer Wallets"]
  W -- "6. Atomic Record" --> L["data/ledger.json → evidence/"]
```

1. **Create Invoice**: Admin enters client name, USD₮ total, and NGN payout lines for allowlisted freelancer wallets.
2. **Detect Payment**: Watcher scans Celo `Transfer` logs on USD₮ (`0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e`) to the agent wallet.
3. **Quote & Policy Check**: Requests a Textile FX v2 `buyAmount` quote for the exact cNGN total and validates recipient allowlist, per-payout/daily/campaign USD caps, `MAX_SLIPPAGE_BPS`, quote expiry, and kill switch (`data/KILL`).
4. **Tagged Conversion & Payout**: Approves `LimitOrderReactor`, broadcasts `transactions.swap`, and sends cNGN (`0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f`) to each freelancer — all via `withAttribution(ATTRIBUTION_CODE)`.

## Safety model

- **Dry-run by default**: `DRY_RUN=true` and `MAINNET_ENABLED=false` in `src/lib/config.ts`; must be explicitly flipped by the owner in `.env`.
- **Spend caps enforced in code**: `PER_PAYOUT_CAP_USD`, `DAILY_CAP_USD`, `CAMPAIGN_CAP_USD`, `MAX_SLIPPAGE_BPS`, and `RECIPIENT_ALLOWLIST` in `src/lib/policy.ts`.
- **Human approval & kill switch**: Every payout requires approval in the `ADMIN_TOKEN`-protected UI; creating `data/KILL` halts all sends immediately.
- **Strict token & spender scope**: Only USD₮, cNGN, and Textile `LimitOrderReactor` (`0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3`) can be touched.

## On-chain identity and attribution

- **ERC-8004 Identity Registry (Celo mainnet)**: `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432` (Agent ID: `10241` — [registration tx](https://celoscan.io/tx/0x13d42b0400f2043879a4cfcb3da62e3726645bb58bc4efebd508e5094310ba65)).
- **ERC-8021 Attribution**: Wired into the viem wallet client via `@celo/attribution-tags` (`withAttribution`) with a fail-closed startup check (`codeFromRepo(GITHUB_REPO_SLUG) === ATTRIBUTION_CODE`).
- **Verify**: `npm run verify-tags`

## Run it

```bash
cp .env.example .env     # fill in your own keys/tokens locally
npm install
npm run typecheck
npm test
npm run preview-quote -- 5   # read-only Textile FX preview
npm run dev                  # Admin UI at http://localhost:3000
```

## Evidence

See `evidence/` for the redacted transaction list and `verify-tags` output (generated via `npm run export-evidence`).

## License

MIT
