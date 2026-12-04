---
name: celo-textile-fx
description: Convert USD₮ to cNGN (and back) on Celo mainnet through Textile FX's v2 RFQ API, with attribution tagging and spend-cap checks. Use when writing or debugging src/lib/textile.ts, the payout flow, or any quote/approve/swap code.
---

# Celo + Textile FX conversion

Verified 2026-12-04 from https://docs.textilecredit.com/llms-full.txt and a live `preview` call. Re-check anything marked TODO-verify before relying on it.

## Facts

- Chain: Celo mainnet, chainId `42220`. RPC for reads: `https://forno.celo.org`.
- Textile API base: `https://api.textilecredit.com/v2`. Docs: https://fx-docs.textilecredit.com (RFQ page: https://docs.textilecredit.com/api/v2/rfq).
- Live corridors on Celo include `cNGN ↔ USDT`, `wARS ↔ USDT`, `wBRL ↔ USDT`, `wMXN ↔ USDT`, `wCOP ↔ USDT`, `IDRX ↔ USDT`.
- Tokens (Celo): USD₮ `0x48065fbBE25f71C9282ddf5e1cD6D6A887483D5e` (6 decimals, verified on chain); cNGN `0xF6829D7393dAe24509eb1E52eE8e572e2E271a4f` (6 decimals, verified on chain).
- Textile `LimitOrderReactor` on Celo: `0xa9AA0a64769cBed4d3B1Ceb4Df01CdE915C235b3`. Permit2 (canonical): `0x000000000022D473030F116dDEE9F6B43aC78BA3`.
- Taker fee on Celo: 2 bps, already inside the quoted rate.
- **No Celo testnet for Textile.** Textile sandboxes are only BSC testnet (97) and Base Sepolia (84532). Any real Celo test is mainnet.
- Mainnet minimum is about **$1 of notional** per RFQ; below that is a 400. The hackathon USD₮ faucet gives only 0.10 per claim, so source more USD₮ for testing.
- Preview sample (2026-12-04 ~01:50 WAT): selling 5 USD₮ previewed about 7,220 cNGN, published depth about 37,052 USD₮. Rates move; never hardcode.

## Flow (keyless, wallet-only; no Textile API key needed)

1. `POST /v2/rfq/preview` (free, no taker): body `{ chainId: 42220, sellToken, buyToken, sellAmount | buyAmount }`. Send exactly one of `sellAmount` (exact input, gross including fee) or `buyAmount` (exact output). Amounts are strings in atomic units. For payouts in an exact naira amount use `buyAmount` with cNGN as `buyToken`.
2. `POST /v2/rfq/request` with the same body plus `taker` = agent wallet. Set a **75 s client timeout**. The first firm request needs `takerProof` (EIP-712 signature by the taker wallet): send it unsigned first; if the response is `401` with `error.details.reason === "proof_of_control_required"`, sign and resend. A verified proof covers that wallet + chain for about 12 hours.
   - EIP-712 domain: `{ name: "Textile Taker Control", version: "1", chainId }`; type `TakerControl { taker: address, chainId: uint256, nonce: bytes32, issuedAt: uint256 }`; `nonce` = 32 random bytes; `issuedAt` = Unix **milliseconds**, within 60 s of Textile's clock. Send `{ nonce, issuedAt, signature }` as `takerProof`.
   - The taker must hold the sell token at request time (proof of funds).
3. Response `data.status` is `quoted` or `no_quote` (a 200, not an error). Handle `no_quote` with backoff (use `retryAfterMs` if present; retrying `no_makers_online` in a tight loop is wrong).
4. **Store `rfqId` and `claimToken` immediately** (returned once). Keyless callers send `X-Rfq-Claim: <claimToken>` on `submit`, `cancel` and `GET /v2/rfq/{id}`.
5. **Run the policy checks** (caps, allowlist, slippage vs preview, `expiresAt` not passed). Then, with Joseph's approval:
   a. Read allowance of the sell token for `quote.reactor`. Approve **`quote.takerPays`** only if the allowance is lower. USDT-style tokens may reject nonzero→nonzero approvals: if the allowance is above 0, approve 0 first. Wait for the approval receipt before the swap.
   b. Re-check `Date.now() < Date.parse(quote.expiresAt)`. If expired, get a new quote. Do not send.
   c. Send `transactions.swap` exactly as returned (`to`, `data`, `value` "0"). **Always broadcast `transactions.swap`, never the top-level `encodedOrder`** (it is only the first order of a split quote).
   d. `POST /v2/rfq/{id}/submit` with `{ txHash }` (a courtesy; settlement is reconciled on chain).
6. Confirm the receipt, read the cNGN balance change, then `transfer` cNGN to each allowlisted recipient. Record every hash.

## Attribution (important)

- With no Textile API key, Textile does **not** add a tag. Our wallet client is built with `withAttribution(ATTRIBUTION_CODE)`, so the swap, approval and transfer are all tagged. Send `transactions.swap.data` as returned and let the client add the suffix.
- If a Textile API key is ever used, leave `includeAttribution` off, so our tag is the only one. Never append a second suffix by hand.
- After the first mainnet swap, run `verifyTx` on the hash and confirm `codes` includes our code.

## Pitfalls

- Do not arbitrage, loop USD₮→cNGN→USD₮, or trade against yourself; it scores zero.
- The agent must use `buyAmount` (exact naira out) for payouts so each worker gets the promised amount; cap in USD using `takerPays`.
- Quotes lock maker inventory: do not spam `request`; use `preview` while exploring.
- cNGN and USD₮ both have 6 decimals; still read `decimals()` in tests rather than assuming.
- Do not trust numbers from model output for amounts; amounts come from the validated invoice record.
- TODO-verify: exact `submit` response body; whether `cancel` is needed for abandoned quotes (the docs say it only releases the reservation).