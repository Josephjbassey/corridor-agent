import { parseAbi, parseEventLogs } from 'viem'
import { celo } from 'viem/chains'
import { createCeloPublicClient, createTaggedWallet } from '../src/lib/chain.js'
import { assertMainnetReady, loadConfig } from '../src/lib/config.js'
import { ERC8004 } from '../src/lib/constants.js'

const IDENTITY_REGISTRY_ABI = parseAbi([
  'function register(string agentURI) returns (uint256 agentId)',
  'event Registered(uint256 indexed agentId, string agentURI, address indexed owner)',
])

async function main() {
  const yesFlag = process.argv.includes('--yes')
  const uriFlagIdx = process.argv.indexOf('--uri')
  const agentURI = uriFlagIdx >= 0 ? process.argv[uriFlagIdx + 1] : undefined

  if (!agentURI) {
    throw new Error('Usage: npm run register-8004 -- --uri <https-or-data-uri> --yes')
  }

  const config = loadConfig()
  if (!yesFlag) {
    throw new Error('Refusing to broadcast: pass --yes after reviewing the call parameters.')
  }
  assertMainnetReady(config)

  const publicClient = createCeloPublicClient(config.CELO_RPC_URL)
  const wallet = createTaggedWallet(config)

  console.log('Simulating ERC-8004 register() call:')
  console.log({
    registry: ERC8004.identityRegistry,
    wallet: wallet.account.address,
    agentURI,
    attributionCode: wallet.attributionCode,
  })

  const { request } = await publicClient.simulateContract({
    address: ERC8004.identityRegistry,
    abi: IDENTITY_REGISTRY_ABI,
    functionName: 'register',
    args: [agentURI],
    account: wallet.account,
  })

  const txHash = await wallet.attributedWallet.writeContract({
    ...request,
    account: wallet.account,
    chain: celo,
  })
  console.log('Broadcast txHash:', txHash)

  const receipt = await publicClient.waitForTransactionReceipt({ hash: txHash })
  const events = parseEventLogs({
    abi: IDENTITY_REGISTRY_ABI,
    eventName: 'Registered',
    logs: receipt.logs,
  })

  const agentId = events[0]?.args?.agentId
  console.log('Registered agentId:', agentId?.toString() ?? 'NOT_FOUND_IN_LOGS')
  console.log(`Explorer: https://celoscan.io/tx/${txHash}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
