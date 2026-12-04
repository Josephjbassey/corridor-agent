# 3-day plan (all times WAT, UTC+1)

Deadline Mon Dec 7, 10:00 WAT (09:00 GMT). **Submit by Sun Dec 6, 22:00 WAT.** Feature freeze Sun 15:30. Monday 07:00 to 09:30 is emergency buffer only; plan never to use it.

Mark each block done in this file as you go. Rule: if a block runs over by more than 30 minutes, cut scope, not sleep.

## Scope in one line

Client pays an invoice in USD₮ on Celo → agent converts exactly the needed amount to cNGN on Textile FX (tagged) → agent pays each Nigerian freelancer in cNGN (tagged), within hard spend caps and with Joseph's approval. One named user, one real job, at least one independent recipient wallet.

Must-have for Track 1: tagged USD₮→cNGN swap on mainnet in the product flow; cNGN received by a wallet outside the team; ERC-8004 ID; evidence (wallets, corridor, hashes). Everything else is nice-to-have.

## Day 1: Fri Dec 4. Foundations and the first tagged swap (hard gate)

- 08:00–08:30 Preflight. Confirm on Loops: repo URL and slug, attribution tag (copy it), entry fields. Join the Telegram. Confirm `node -v` ≥ 22. Confirm git identity is Joseph Bassey John.
- 08:30–09:30 Run the Hermes prompt. Fill `.env` yourself (dedicated agent wallet; leave `DRY_RUN=true`, `MAINNET_ENABLED=false`). Run `npm run typecheck`.
- 09:30–10:30 Funds. Create the dedicated agent wallet. Claim CELO (faucet, 0.25) and USD₮ (faucet, 0.10 per claim). **Start sourcing real USD₮ on Celo now (about $5 to $10)**, because Textile's minimum is about $1 and withdrawals can take hours. Options to check (TODO-verify which works for you): withdraw USD₮ to Celo from an exchange that supports the Celo network; Celopedia's stablecoin guide; ask in the hackathon Telegram. Joseph does this himself.
- 10:30–12:00 `src/lib/config.ts` (zod env, fail closed), `src/lib/chain.ts` (public + wallet client with `withAttribution`, repo/tag assertion). Tests for the assertion. Tiny tagged self-transfer test: Joseph runs it after confirming, then `verifyTx`.
- 12:00–13:00 Break.
- 13:00–15:00 `src/lib/textile.ts`: preview, firm request with `takerProof`, approve, swap, submit, status. Mock-based tests from recorded fixtures. `scripts/preview-quote.ts` (read-only).
- 15:00–16:00 `src/lib/policy.ts` (allowlist, per-payout/daily/campaign caps, slippage guard, kill switch) with refusal-path tests.
- 16:00–17:00 **First real conversion**: about $1 to $2 USD₮→cNGN on Celo mainnet. Joseph runs it after stating amount/token/chain and replying "confirm". Save hash. Run `verifyTx` and confirm the tag shows. Commit.
- 17:00–18:00 ERC-8004: finish `docs/agent-registration.json`, host it (raw GitHub URL after Joseph pushes), run `scripts/register-8004.ts` (Joseph runs it). Record `agentId`. Add the agent wallet on the Loops entry. Update the JSON with `registrations`.
- 18:00–19:00 Rest / dinner.
- 19:00–21:00 `src/lib/ledger.ts` (JSON ledger, idempotent by tx hash), `src/lib/invoice.ts` (zod schema; payout lines in NGN; USD₮ total), `src/lib/payout.ts` (orchestrator: one conversion for the invoice total via `buyAmount`, then N cNGN transfers; dry-run prints the plan).
- 21:00–22:30 **Recruit the named user** (Joseph does the outreach himself): one real freelancer, agency or client with a real invoice to pay in the next 24 hours, and at least one recipient with their own wallet that you did not fund. Get their consent to be named. Collect recipient addresses. (MiniPay is a common Nigerian wallet; TODO-verify it shows cNGN.) Push to GitHub. Stop by 22:30.

## Day 2: Sat Dec 5. Product and the real job

- 08:00–10:00 Admin UI (Hono + HTMX): create invoice, list invoices, show payment status, payout plan, approve/reject buttons, tx links to Celoscan. Banner when `DRY_RUN`. Protected by `ADMIN_TOKEN`.
- 10:00–11:30 Payment detection: poll or watch USD₮ `Transfer` events to the agent wallet, match to invoice by amount/reference, idempotent.
- 11:30–13:00 Approval flow + caps in UI, kill switch, refusal messages shown to the user. Tests.
- 13:00–14:00 Break.
- 14:00–16:00 Mainnet rehearsal with small amounts (self-run, not counted as traction): full path invoice → pay → convert → payout to an allowlisted wallet. Fix bugs.
- 16:00–18:00 **REAL JOB #1** with the named user: their client (or they) pays the invoice in USD₮; agent converts and pays cNGN to the freelancer(s). Capture hashes and the recipient's screenshot. Joseph runs sends after "confirm".
- 18:00–19:00 `scripts/export-evidence.ts` (redacted ledger → `evidence/transactions.json` + markdown table), `scripts/verify-tags.ts`. Run both.
- 19:00–21:00 Optional: LLM instruction parser ("pay Ada ₦50,000 and Tunde ₦30,000 from invoice 3") that only produces a zod-validated draft; policy and approval unchanged. Skip if behind.
- 21:00–22:30 README with architecture diagram, run instructions, safety model. Push. Check repo issues for AskBots feedback.

## Day 3: Sun Dec 6. Prove, polish, submit

- 08:00–09:30 **REAL JOB #2 and #3** (more independent wallets if possible). Never fund recipient wallets yourself.
- 09:30–11:00 Fix AskBots/GitHub issues; tests green; `npm run typecheck`; secret scan (`git log -p | grep -iE "private|seed|0x[0-9a-f]{64}"` and a manual look).
- 11:00–12:30 Optional only if everything above is done: Self Agent ID registration (Joseph's choice, needs his passport in the Self app) or one paid call on buy.
- 12:30–13:30 Break.
- 13:30–15:30 Record the demo video using the script in `SUBMISSION.md` (screen + voiceover). Take screenshots, make the logo.
- **15:30 FEATURE FREEZE.**
- 15:30–17:00 Fill the Loops entry: logo, tagline, description, screenshots, demo URL, video, ERC-8004 ID, wallets, corridor, sample hashes, who uses the agent, payout wallet, team contacts + X handles. Follow @Celo and @CeloDevs.
- 17:00–18:30 Final checks: repo public in a private browser window; fresh clone runs `npm install && npm test`; every counted hash passes `verifyTx`; README claims match what happened; no secrets.
- 18:30–19:30 **Submit on Loops.** Screenshot the confirmation.
- 19:30–22:00 Buffer (**hard stop for submission: 22:00**). Then sleep.

## Mon Dec 7

- 07:00–09:30 Emergency only: re-open the entry, fix a typo, confirm the repo still resolves. No new features, no new transactions.
- 10:00 Deadline.

## Risks

1. USD₮ sourcing (faucet gives 0.10; Textile minimum about $1). Mitigation: start Fri morning.
2. No Celo testnet on Textile. Mitigation: every real test is mainnet and tiny; dry-run mode and preview for everything else.
3. No independent recipient by Saturday evening. Mitigation: recruit Friday night; have a backup freelancer.
4. Attribution code mismatch. Mitigation: startup assertion and `verifyTx` after the first swap.
5. Quote expiry (about 27 to 60 s). Mitigation: request quote only after approval is ready; re-check `expiresAt`.