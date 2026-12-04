---
name: erc8004-attribution
description: Register the agent on ERC-8004 on Celo mainnet and tag every transaction with the hackathon attribution code (ERC-8021 via @celo/attribution-tags). Use when writing the wallet client, the registration script, the registration JSON, or tx verification.
---

# ERC-8004 registration + attribution tag

Verified 2026-12-04 from https://docs.celo.org/build-on-celo/build-with-ai/8004 and https://github.com/celo-org/attribution-tags (BUILDERS.md, sdk/README.md).

## Attribution tag (ERC-8021)

- Package: `@celo/attribution-tags` (npm, needs `viem` ^2). Exports: `toDataSuffix`, `withAttribution`, `codeFromHostname`, `codeFromRepo`, `fromDataSuffix`, `verifyTx`.
- The hackathon issues each entry a tag when you enroll (looks like `celo_xxxxxxxxxxxx`), shown on the Loops entry. It is derived from the GitHub `owner/repo` slug. **A tag can't be added to a transaction later.** Wire it in before the first transaction.
- Build the wallet client once and tag everything:

```ts
import { withAttribution } from '@celo/attribution-tags'
import { createWalletClient, http } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { celo } from 'viem/chains'

const wallet = createWalletClient({
  account: privateKeyToAccount(process.env.AGENT_PRIVATE_KEY as `0x${string}`),
  chain: celo,
  transport: http(process.env.CELO_RPC_URL),
}).extend(withAttribution(process.env.ATTRIBUTION_CODE!))
```

- Startup assertion (fail closed): `codeFromRepo(process.env.GITHUB_REPO_SLUG!) === process.env.ATTRIBUTION_CODE`, otherwise refuse to send anything and tell Joseph. If the tag from Loops doesn't match the repo slug, stop and ask in the hackathon Telegram (https://t.me/celoagenthackathons) before sending any transaction.
- Codes must match `[a-z0-9_]`, 1 to 32 chars.
- `withAttribution` doesn't cover EIP-5792 `sendCalls`; we don't use it.
- Verify after sending: `verifyTx({ client: publicClient, hash })` returns `{ codes, schemaId }` or `null`. Write `scripts/verify-tags.ts` to run it over every hash in the ledger and fail if any counted tx is untagged.
- x402 payments don't carry tags (not used in this project).

## ERC-8004 identity (required in every track)

- Celo mainnet (42220) Identity Registry: `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`. Reputation Registry: `0x8004BAa17C55a88189AE136b182e5fdA19dE9b63`.
- Celo Sepolia (testnet) Identity Registry: `0x8004A818BFB912233c491871b3d84c89A494BD9e`.
- `register(string agentURI) returns (uint256 agentId)` mints the identity NFT to `msg.sender` and sets `agentWallet = msg.sender`. **Register from the agent wallet** (the key that should own the identity). The hackathon asks you to add the agent's wallet to your entry and register from that wallet.
- Registration file (JSON, hosted at an HTTPS URL, IPFS, or `data:` URI). Keep the template in `docs/agent-registration.template.json`. Order: publish file without `registrations` → register → read `agentId` from the `Registered` event (not from the return value) → update the file with `registrations` → (if the URI is a hash-addressed URI, call `setAgentURI(agentId, newURI)`).
- Simple hosting: raw GitHub URL of `docs/agent-registration.json` in the public repo (TODO-verify that the registry/scanners accept raw.githubusercontent.com URLs; fall back to a `data:` URI if not).
- Gas can be paid in CELO (default). Optional: pay in a fee-currency adapter (TODO-verify the adapter address before use; the Celo guide lists the USDC adapter `0x2F25deB3848C207fc8E0c34035B3Ba7fC157602B`).
- Explore: https://8004scan.io. After registering, record the `agentId` and the registration tx hash in `evidence/`.
- Script `scripts/register-8004.ts`: `simulateContract` first, print the exact call (registry, agentURI, wallet), require `--yes` AND `MAINNET_ENABLED=true`, tag via the wallet client, then parse `Registered` from the receipt. **Only Joseph runs it.**

## Self Agent ID (recommended, optional)

- Docs: https://docs.self.xyz/docs/agent-id/overview. SDK `@selfxyz/agent-sdk` (npm). Celo mainnet registry (Self's own ERC-8004-extending registry): `0xaC3DF9ABf80d0F5c020C06B04Cced27763355944`.
- Needs a real passport scanned in the Self app by Joseph. Nigeria is in Self's "Full Support" list (TODO-verify his passport is an electronic passport via https://map.self.xyz). This is Joseph's personal choice; do it only after the core flow works.
- TODO-verify: whether the hackathon accepts the Self registry in place of the canonical ERC-8004 registry. Don't assume. Register in the canonical registry above regardless.