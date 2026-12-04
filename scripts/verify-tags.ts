import { verifyTx } from '@celo/attribution-tags'
import type { Hex } from 'viem'
import { createCeloPublicClient } from '../src/lib/chain.js'
import { loadConfig } from '../src/lib/config.js'
import { JsonLedger } from '../src/lib/ledger.js'

const COUNTED_KINDS = new Set(['approve', 'swap', 'payout', 'register_8004', 'self_test'])

async function main() {
  const config = loadConfig()
  const ledger = new JsonLedger()
  const publicClient = createCeloPublicClient(config.CELO_RPC_URL)

  const data = ledger.read()
  const toCheck = data.transactions.filter((t) => COUNTED_KINDS.has(t.kind))

  if (toCheck.length === 0) {
    console.log('No outbound transactions recorded in ledger yet.')
    return
  }

  let failures = 0
  for (const tx of toCheck) {
    const res = await verifyTx({ client: publicClient, hash: tx.txHash as Hex })
    const codes = res?.codes ?? []
    const expectedMatch =
      !config.ATTRIBUTION_CODE || codes.includes(config.ATTRIBUTION_CODE)

    if (!res || codes.length === 0 || !expectedMatch) {
      failures++
      console.error(`FAIL ${tx.kind} ${tx.txHash}: codes=${JSON.stringify(codes)}`)
    } else {
      tx.attributionVerified = true
      tx.attributionCodes = codes
      console.log(`PASS ${tx.kind} ${tx.txHash}: codes=${JSON.stringify(codes)}`)
    }
  }

  ledger.write(data)
  if (failures > 0) {
    process.exit(1)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
