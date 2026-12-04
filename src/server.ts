import { unlinkSync, writeFileSync } from 'node:fs'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { privateKeyToAccount } from 'viem/accounts'
import { createCeloPublicClient, createTaggedWallet } from './lib/chain.js'
import { loadConfig } from './lib/config.js'
import { buildInvoice } from './lib/invoice.js'
import { JsonLedger } from './lib/ledger.js'
import { scanIncomingUsdtPayments } from './lib/payment-watcher.js'
import { executeInvoicePayout, planInvoicePayout } from './lib/payout.js'
import { DEFAULT_KILL_SWITCH_PATH, isKillSwitchActive } from './lib/policy.js'
import { TextileClient } from './lib/textile.js'
import { renderDashboardHtml } from './ui/dashboard.js'

const config = loadConfig()
const ledger = new JsonLedger()
const publicClient = createCeloPublicClient(config.CELO_RPC_URL)
const textile = new TextileClient(config.TEXTILE_API_BASE, config.TEXTILE_API_KEY)

const agentAddress = config.AGENT_PRIVATE_KEY
  ? privateKeyToAccount(config.AGENT_PRIVATE_KEY).address
  : undefined

const app = new Hono()

// Protect all /api/* routes with ADMIN_TOKEN when configured
app.use('/api/*', async (c, next) => {
  if (!config.ADMIN_TOKEN) {
    return next()
  }
  const auth = c.req.header('authorization') ?? ''
  if (auth !== `Bearer ${config.ADMIN_TOKEN}`) {
    return c.json({ error: 'Unauthorized: invalid ADMIN_TOKEN' }, 401)
  }
  return next()
})

app.get('/', (c) => {
  const data = ledger.read()
  const { dailyUsd, campaignUsd } = ledger.getSpendTotals()
  const html = renderDashboardHtml({
    config,
    ledger: data,
    killActive: isKillSwitchActive(),
    dailyUsd,
    campaignUsd,
    agentAddress,
    authRequired: Boolean(config.ADMIN_TOKEN),
  })
  return c.html(html)
})

app.get('/api/health', (c) => {
  return c.json({
    ok: true,
    dryRun: config.DRY_RUN,
    mainnetEnabled: config.MAINNET_ENABLED,
    killSwitch: isKillSwitchActive(),
  })
})

app.get('/api/invoices', (c) => {
  return c.json(ledger.read().invoices)
})

app.post('/api/invoices', async (c) => {
  try {
    const body = await c.req.json()
    const invoice = buildInvoice(body)
    ledger.upsertInvoice(invoice)
    return c.json(invoice, 201)
  } catch (err) {
    return c.json({ error: (err as Error).message }, 400)
  }
})

app.post('/api/invoices/:id/preview', async (c) => {
  const invoice = ledger.getInvoice(c.req.param('id'))
  if (!invoice) return c.json({ error: 'Invoice not found' }, 404)
  try {
    const plan = await planInvoicePayout(config, ledger, textile, invoice, false)
    return c.json(plan)
  } catch (err) {
    return c.json({ error: (err as Error).message }, 400)
  }
})

app.post('/api/invoices/:id/approve', async (c) => {
  const invoice = ledger.getInvoice(c.req.param('id'))
  if (!invoice) return c.json({ error: 'Invoice not found' }, 404)
  try {
    const wallet =
      !config.DRY_RUN && config.MAINNET_ENABLED ? createTaggedWallet(config) : undefined
    const result = await executeInvoicePayout({
      config,
      ledger,
      textile,
      publicClient,
      wallet,
      invoice,
      humanApproved: true,
    })
    if (result.mode === 'dry_run') {
      invoice.status = 'approved'
      invoice.updatedAt = new Date().toISOString()
      ledger.upsertInvoice(invoice)
    }
    return c.json(result)
  } catch (err) {
    return c.json({ error: (err as Error).message }, 400)
  }
})

app.post('/api/invoices/:id/reject', (c) => {
  const invoice = ledger.getInvoice(c.req.param('id'))
  if (!invoice) return c.json({ error: 'Invoice not found' }, 404)
  invoice.status = 'rejected'
  invoice.updatedAt = new Date().toISOString()
  ledger.upsertInvoice(invoice)
  return c.json(invoice)
})

app.post('/api/payments/scan', async (c) => {
  if (!agentAddress) {
    return c.json({ error: 'AGENT_PRIVATE_KEY not configured in .env' }, 400)
  }
  try {
    const result = await scanIncomingUsdtPayments(publicClient, ledger, agentAddress)
    return c.json(result)
  } catch (err) {
    return c.json({ error: (err as Error).message }, 500)
  }
})

app.post('/api/kill-switch', async (c) => {
  const body = (await c.req.json().catch(() => ({}))) as { active?: boolean }
  if (body.active) {
    mkdirSync(path.dirname(DEFAULT_KILL_SWITCH_PATH), { recursive: true })
    writeFileSync(DEFAULT_KILL_SWITCH_PATH, new Date().toISOString() + '\n', 'utf8')
  } else {
    try {
      unlinkSync(DEFAULT_KILL_SWITCH_PATH)
    } catch {
      // ignore if already absent
    }
  }
  return c.json({ killSwitch: isKillSwitchActive() })
})

serve({ fetch: app.fetch, port: config.PORT }, (info) => {
  console.log(
    `Corridor Agent listening on http://localhost:${info.port} (DRY_RUN=${config.DRY_RUN}, MAINNET_ENABLED=${config.MAINNET_ENABLED})`,
  )
})
