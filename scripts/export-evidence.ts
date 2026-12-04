import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { JsonLedger } from '../src/lib/ledger.js'

const EVIDENCE_DIR = path.resolve(process.cwd(), 'evidence')

function main() {
  const ledger = new JsonLedger()
  const data = ledger.read()

  mkdirSync(EVIDENCE_DIR, { recursive: true })

  // Redacted transaction export (no client names, no PII)
  const redactedTxs = data.transactions.map((t) => ({
    txHash: t.txHash,
    celoscanUrl: `https://celoscan.io/tx/${t.txHash}`,
    kind: t.kind,
    token: t.token,
    amountAtomic: t.amountAtomic,
    usdValue: t.usdValue ?? null,
    from: t.from ?? null,
    to: t.to ?? null,
    attributionVerified: t.attributionVerified,
    attributionCodes: t.attributionCodes,
    createdAt: t.createdAt,
  }))

  writeFileSync(
    path.join(EVIDENCE_DIR, 'transactions.json'),
    JSON.stringify({ exportedAt: new Date().toISOString(), transactions: redactedTxs }, null, 2) +
      '\n',
    'utf8',
  )

  const rows = redactedTxs
    .map(
      (t) =>
        `| ${t.kind} | ${t.token} | ${t.amountAtomic} | ${t.attributionCodes.join(', ') || 'unverified'} | [tx](${t.celoscanUrl}) |`,
    )
    .join('\n')

  const md = `# Verified Onchain Evidence\n\nExported: ${new Date().toISOString()}\n\n| Kind | Token | Amount (atomic) | Attribution Codes | Celoscan |\n|---|---|---|---|---|\n${rows || '| (none yet) | - | - | - | - |'}\n`

  writeFileSync(path.join(EVIDENCE_DIR, 'wallets.md'), md, 'utf8')
  console.log(`Exported ${redactedTxs.length} redacted transactions to evidence/`)
}

main()
