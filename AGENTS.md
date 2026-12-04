# Project rules (read this first, every session)

Project: a freelancer/agency **invoicing and payout agent** for the Celo "Agents Open for Business" hackathon, Track 1 (Stablecoin Corridors, Textile FX). A client pays an invoice in USD₮ on Celo; the agent converts on Textile FX to cNGN and pays Nigerian freelancers in cNGN. Owner: Joseph Bassey John (Akure, Nigeria, WAT, UTC+1).

Deadline: Mon Dec 7 2026, 09:00 GMT (10:00 WAT). Internal submit target: Sun Dec 6, 22:00 WAT. See PLAN.md.

## Hard rules

1. **No secrets in code or chat.** Never write a private key, seed phrase, API key, token or password into source, tests, docs, commit messages, logs, screenshots or chat. Secrets live only in a gitignored `.env`. `.env.example` is committed and contains variable names only. Never print the contents of `.env` or any env value that is a secret. Public addresses and tx hashes are fine to log.
2. **Joseph owns the wallet.** Joseph creates, connects and funds his own dev/agent wallet and fills `.env` himself. No agent (Antigravity, Hermes or any other) asks for a seed phrase or private key, or tries to read `.env`. Use a dedicated low-balance agent wallet, never Joseph's main wallet.
3. **AI coding agents never send mainnet transactions.** You may write code, tests, dry-run modes and scripts. You must NOT run any script that signs or broadcasts a transaction (register, approve, swap, transfer) and must NOT run anything with `MAINNET_ENABLED=true`. Joseph runs those commands himself, after stating the exact amount, token, recipient and chain, and after replying "confirm" in this chat. Read-only calls (RPC reads, Textile `preview`, `verifyTx`) are fine.
4. **Spend cap on the payout agent (enforced in code, not just docs).**
   - `DRY_RUN=true` and `MAINNET_ENABLED=false` by default. Both must be flipped by Joseph in `.env`.
   - Recipient **allowlist** (`RECIPIENT_ALLOWLIST`): a payout to any address not on it is refused.
   - Per-payout cap (`PER_PAYOUT_CAP_USD`, suggested 10), daily cap (`DAILY_CAP_USD`, suggested 25), campaign total cap (`CAMPAIGN_CAP_USD`, suggested 50). Caps are checked in USD terms against the quote's `takerPays` (USD₮, 6 decimals).
   - Only two tokens may ever be moved: USD₮ and cNGN (addresses in `src/lib/constants.ts`). Only approve the Textile `LimitOrderReactor` address from constants, never an address that only appears in an API response.
   - Slippage guard: refuse a firm quote whose rate is worse than the preview by more than `MAX_SLIPPAGE_BPS` (suggested 100).
   - Human approval required for every payout (`REQUIRE_HUMAN_APPROVAL=true`), via the admin UI protected by `ADMIN_TOKEN`.
   - Kill switch: if the file `data/KILL` exists, the agent refuses all sends.
   - Caps and allowlist have unit tests, including the refusal paths.
5. **Commits** are made as `Joseph Bassey John <josephjbassey@gmail.com>` with **no AI attribution and no co-author trailer** anywhere. Commit locally; Joseph pushes. Never force-push, never amend commits that are already pushed.
6. **Code must be written during the hackathon (from 20 Nov 2026).** Do not copy code from older projects (kane-intake, Invoice Fingerprint Vault, Domus Basel). Ideas are fine; paste-ins are not.
7. **No invented facts.** Package names, addresses, endpoints and amounts come from REQUIREMENTS.md or the skills. Anything unconfirmed is written as `TODO-verify` and checked before it is relied on. Never claim traction, users or transactions that did not happen. Never self-trade, arbitrage, or act as a Textile maker (these score zero and risk disqualification). Do not fund the recipient or "client" wallets that are meant to count as independent users.
8. **Attribution tag on every mainnet transaction we send** (approve, swap, transfer, register). It is wired where the wallet client is built (`withAttribution`). Never bypass that client. See `.agent/skills/erc8004-attribution/SKILL.md`.
9. Celo **mainnet** only for anything that should count. Testnet references in the repo are fine.
10. Keep the stack small and boring. If a feature isn't on the critical path in PLAN.md, don't start it.

## Stack

TypeScript on Node 22+, `viem`, `@celo/attribution-tags`, `hono` + `@hono/node-server` for the API and a server-rendered HTML + HTMX admin UI, `zod` for validation, `vitest` for tests, `tsx` to run scripts. Storage is a JSON ledger file in `data/` (gitignored); a redacted export goes to `evidence/` (committed).

## Where things are

- `REQUIREMENTS.md`: verified track requirements, judging criteria, links.
- `PLAN.md`: hour-by-hour plan.
- `SUBMISSION.md`: checklist and demo-video script.
- `.agent/skills/*/SKILL.md`: `celo-textile-fx`, `erc8004-attribution`, `hackathon-submission`.
- `src/lib/constants.ts`: verified chain constants.