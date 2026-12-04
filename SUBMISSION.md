# Submission checklist and demo script

Deadline Mon Dec 7 2026, 10:00 WAT (09:00 GMT). Internal target Sun Dec 6, 22:00 WAT.

## Checklist

### Track 1 gates
- [ ] ≥1 tagged Textile FX USD₮→cNGN conversion on Celo mainnet, inside the product flow (hash: ____)
- [ ] cNGN paid to a recipient outside the team, wallet not funded by us (hash: ____, recipient: ____)
- [ ] ERC-8004 agent ID: ____ (registry `0x8004A169FB4a3325136EB29fA0ceB6D2e539a432`, tx: ____)
- [ ] No arbitrage / self-trading / maker activity

### Evidence in the entry
- [ ] Wallets: agent ____, recipient(s) ____, client ____
- [ ] Corridor: USD₮ ↔ cNGN, Celo (42220), Textile FX
- [ ] Sample conversion hashes (Celoscan links)
- [ ] `verifyTx` output shows our attribution code on every counted hash
- [ ] Named user: name ____ (consent: yes/no), job ____, date ____, amount ____, how reached ____

### Loops entry
- [ ] Public repo URL (resolves in a private window): ____
- [ ] Logo, tagline, description, screenshots
- [ ] Demo URL and short walkthrough video (TODO-verify length limits)
- [ ] Who uses your agent + how users and volume were reached (honest)
- [ ] Payout wallet on Celo (prizes paid in CELO)
- [ ] Team contacts and X handles
- [ ] Followed @Celo and @CeloDevs on X
- [ ] Optional: Self Agent ID; Chainstack perk claimed

### Repo hygiene
- [ ] README explains the idea, safety model, how to run, how to verify the txs
- [ ] `.env.example` only has names; `.env` is not in git history (`git log --all -- .env` is empty)
- [ ] Tests pass on a fresh clone
- [ ] No AI attribution or co-author lines in commits (`git log --format='%an <%ae>%n%B' | grep -i -E "co-authored|generated"` is empty)

## Demo video outline (target about 2:30 to 3:00)

1. 0:00–0:20 **Problem and person.** "Nigerian freelancers earn in dollars but live in naira." Introduce the named user and the real invoice (their name, with consent).
2. 0:20–0:40 **The agent's identity.** Show the agent's page on 8004scan (ERC-8004 ID) and the repo.
3. 0:40–1:00 **Create the invoice** in the admin UI: client, USD₮ total, payout lines in NGN, allowlisted recipients.
4. 1:00–1:20 **Client pays in USD₮** on Celo. Show the Celoscan transaction and the UI flipping to "paid".
5. 1:20–1:50 **The agent plans the payout.** Show the Textile quote (rate, 2 bps fee), the cap check, and the approval click.
6. 1:50–2:15 **Conversion and payout.** Show the Textile swap transaction, then the cNGN transfer; run `npm run verify-tags` to show our tag on both.
7. 2:15–2:30 **Recipient receives cNGN.** Show the recipient's wallet (their screen) or Celoscan.
8. 2:30–2:50 **Safety.** Show an over-cap payout and a non-allowlisted address being refused; mention dry-run default, kill switch, human approval.
9. 2:50–3:00 **Close.** Evidence table in the repo, what's next (more corridors: wBRL, IDRX, wARS).