import { loadConfig } from '../src/lib/config.js'
import { TOKENS } from '../src/lib/constants.js'
import { TextileClient } from '../src/lib/textile.js'

async function main() {
  const config = loadConfig()
  const textile = new TextileClient(config.TEXTILE_API_BASE, config.TEXTILE_API_KEY)

  const arg = process.argv[2] ?? '5'
  const usdt = Number(arg)
  if (!Number.isFinite(usdt) || usdt <= 0) {
    throw new Error(`Usage: npm run preview-quote -- <usdtAmount> (got "${arg}")`)
  }

  const sellAmount = BigInt(Math.round(usdt * 10 ** TOKENS.USDT.decimals)).toString()
  console.log(`Previewing ${usdt} USD₮ (${sellAmount} atomic) -> cNGN on Celo (42220)...`)

  const quote = await textile.preview({
    sellToken: TOKENS.USDT.address,
    buyToken: TOKENS.CNGN.address,
    sellAmount,
  })

  console.log(JSON.stringify(quote, null, 2))
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
