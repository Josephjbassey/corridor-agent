import type { AppConfig } from '../lib/config.js'
import type { Invoice, LedgerData } from '../lib/ledger.js'

function escapeHtml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function statusBadge(status: Invoice['status']): string {
  const styles: Record<Invoice['status'], string> = {
    draft: 'bg-slate-800 text-slate-300 border-slate-700',
    awaiting_payment: 'bg-amber-950/60 text-amber-300 border-amber-700/60',
    paid: 'bg-sky-950/60 text-sky-300 border-sky-700/60',
    approved: 'bg-indigo-950/60 text-indigo-300 border-indigo-700/60',
    completed: 'bg-emerald-950/60 text-emerald-300 border-emerald-700/60',
    rejected: 'bg-rose-950/60 text-rose-300 border-rose-700/60',
  }
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${styles[status]}">${status.replace('_', ' ')}</span>`
}

export function renderDashboardHtml(opts: {
  config: AppConfig
  ledger: LedgerData
  killActive: boolean
  dailyUsd: number
  campaignUsd: number
  agentAddress?: string
  authRequired: boolean
}): string {
  const { config, ledger, killActive, dailyUsd, campaignUsd, agentAddress, authRequired } = opts
  const isDryRun = config.DRY_RUN || !config.MAINNET_ENABLED
  const dailyPct = Math.min(100, Math.round((dailyUsd / config.DAILY_CAP_USD) * 100))
  const campaignPct = Math.min(100, Math.round((campaignUsd / config.CAMPAIGN_CAP_USD) * 100))

  const invoiceRows = ledger.invoices
    .slice()
    .reverse()
    .map((inv) => {
      const totalNgn = inv.lines.reduce((s, l) => s + l.amountNgn, 0)
      const linesHtml = inv.lines
        .map(
          (l) => `
          <div class="flex items-center justify-between text-xs py-1.5 border-t border-slate-800/80">
            <div>
              <span class="font-medium text-slate-200">${escapeHtml(l.recipientName)}</span>
              <span class="text-slate-400 font-mono ml-2">${escapeHtml(l.recipientAddress.slice(0, 8))}…${escapeHtml(l.recipientAddress.slice(-6))}</span>
            </div>
            <div class="flex items-center gap-3">
              <span class="font-mono text-emerald-300">₦${l.amountNgn.toLocaleString()}</span>
              ${
                l.txHash
                  ? `<a href="https://celoscan.io/tx/${escapeHtml(l.txHash)}" target="_blank" class="text-sky-400 hover:underline font-mono">tx ↗</a>`
                  : `<span class="text-slate-500">${l.status}</span>`
              }
            </div>
          </div>`,
        )
        .join('')

      return `
      <div class="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-3" data-invoice-id="${escapeHtml(inv.id)}">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div class="flex items-center gap-2">
              <span class="font-semibold text-slate-100">${escapeHtml(inv.clientName)}</span>
              ${statusBadge(inv.status)}
              <span class="text-xs font-mono text-slate-500">${escapeHtml(inv.id)}</span>
            </div>
            ${inv.description ? `<p class="text-xs text-slate-400 mt-0.5">${escapeHtml(inv.description)}</p>` : ''}
          </div>
          <div class="text-right">
            <div class="text-sm font-semibold text-slate-100">${inv.totalUsdt.toFixed(2)} USD₮</div>
            <div class="text-xs text-slate-400">→ ₦${totalNgn.toLocaleString()} cNGN</div>
          </div>
        </div>
        <div class="bg-slate-950/60 rounded-lg px-3 py-1">${linesHtml}</div>
        <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div class="flex items-center gap-3 text-xs">
            ${
              inv.paymentTxHash
                ? `<a href="https://celoscan.io/tx/${escapeHtml(inv.paymentTxHash)}" target="_blank" class="text-sky-400 hover:underline font-mono">USD₮ in ↗</a>`
                : ''
            }
            ${
              inv.swapTxHash
                ? `<a href="https://celoscan.io/tx/${escapeHtml(inv.swapTxHash)}" target="_blank" class="text-emerald-400 hover:underline font-mono">Textile swap ↗</a>`
                : ''
            }
          </div>
          <div class="flex items-center gap-2">
            <button onclick="previewPlan('${escapeHtml(inv.id)}')" class="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700">Preview Quote</button>
            <button onclick="approveInvoice('${escapeHtml(inv.id)}')" class="px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40" ${inv.status === 'completed' || inv.status === 'rejected' ? 'disabled' : ''}>Approve &amp; Plan</button>
            <button onclick="rejectInvoice('${escapeHtml(inv.id)}')" class="px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-950 hover:bg-rose-900 text-rose-200 border border-rose-800/60" ${inv.status === 'completed' || inv.status === 'rejected' ? 'disabled' : ''}>Reject</button>
          </div>
        </div>
        <div id="plan-${escapeHtml(inv.id)}" class="hidden text-xs bg-slate-950 border border-slate-800 rounded-lg p-3 font-mono text-slate-300"></div>
      </div>`
    })
    .join('')

  return `<!DOCTYPE html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Corridor Agent — Celo USD₮ → cNGN Payouts</title>
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-950 text-slate-100 min-h-screen antialiased">
  ${
    isDryRun
      ? `<div class="bg-amber-500/15 border-b border-amber-500/40 text-amber-200 px-4 py-2 text-xs font-medium text-center">
          DRY_RUN MODE ACTIVE (DRY_RUN=${config.DRY_RUN}, MAINNET_ENABLED=${config.MAINNET_ENABLED}) — No mainnet transactions will be broadcast.
        </div>`
      : `<div class="bg-emerald-500/15 border-b border-emerald-500/40 text-emerald-200 px-4 py-2 text-xs font-medium text-center">
          MAINNET ENABLED — Human approval &amp; spend caps enforced in code.
        </div>`
  }

  <div class="max-w-5xl mx-auto px-4 py-6 space-y-6">
    <header class="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
      <div>
        <h1 class="text-xl font-bold tracking-tight text-white">Corridor Agent</h1>
        <p class="text-xs text-slate-400">Celo Mainnet (42220) · Textile FX v2 RFQ · USD₮ → cNGN</p>
        ${agentAddress ? `<p class="text-xs font-mono text-slate-500 mt-1">Agent Wallet: ${escapeHtml(agentAddress)}</p>` : ''}
      </div>
      <div class="flex items-center gap-2">
        ${
          authRequired
            ? `<input id="adminTokenInput" type="password" placeholder="Admin Token" class="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200 w-36" />`
            : ''
        }
        <button onclick="scanPayments()" class="px-3 py-1.5 rounded-lg text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white">Scan USD₮ Payments</button>
        <button onclick="toggleKillSwitch(${!killActive})" class="px-3 py-1.5 rounded-lg text-xs font-medium border ${
          killActive
            ? 'bg-rose-600 text-white border-rose-500'
            : 'bg-slate-900 text-rose-300 border-rose-800/70 hover:bg-rose-950'
        }">
          ${killActive ? 'KILL SWITCH: ACTIVE (Resume)' : 'Activate Kill Switch'}
        </button>
      </div>
    </header>

    <!-- Spend Cap Telemetry -->
    <section class="grid grid-cols-1 md:grid-cols-3 gap-4">
      <div class="bg-slate-900/90 border border-slate-800 rounded-xl p-4">
        <div class="flex justify-between text-xs text-slate-400 mb-1">
          <span>Daily Spend Cap</span>
          <span class="font-mono text-slate-200">$${dailyUsd.toFixed(2)} / $${config.DAILY_CAP_USD}</span>
        </div>
        <div class="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
          <div class="h-full bg-emerald-500" style="width: ${dailyPct}%"></div>
        </div>
      </div>
      <div class="bg-slate-900/90 border border-slate-800 rounded-xl p-4">
        <div class="flex justify-between text-xs text-slate-400 mb-1">
          <span>Campaign Spend Cap</span>
          <span class="font-mono text-slate-200">$${campaignUsd.toFixed(2)} / $${config.CAMPAIGN_CAP_USD}</span>
        </div>
        <div class="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
          <div class="h-full bg-sky-500" style="width: ${campaignPct}%"></div>
        </div>
      </div>
      <div class="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex flex-col justify-center">
        <div class="text-xs text-slate-400">Safety Guards</div>
        <div class="text-xs text-slate-200 mt-1 font-mono">
          Per-Payout ≤ $${config.PER_PAYOUT_CAP_USD} · Slippage ≤ ${config.MAX_SLIPPAGE_BPS} bps · Allowlist: ${config.RECIPIENT_ALLOWLIST.length}
        </div>
      </div>
    </section>

    <div id="toast" class="hidden rounded-xl px-4 py-3 text-xs border"></div>

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <!-- Create Invoice -->
      <section class="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-4 h-fit">
        <h2 class="text-sm font-semibold text-white">Create Invoice</h2>
        <form id="invoiceForm" onsubmit="createInvoice(event)" class="space-y-3">
          <div>
            <label class="block text-xs text-slate-400 mb-1">Client Name</label>
            <input name="clientName" required placeholder="Acme Studio" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white" />
          </div>
          <div>
            <label class="block text-xs text-slate-400 mb-1">Description</label>
            <input name="description" placeholder="Nov sprint payroll" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white" />
          </div>
          <div>
            <label class="block text-xs text-slate-400 mb-1">Invoice Total (USD₮)</label>
            <input name="totalUsdt" type="number" step="0.01" min="1" required placeholder="5.00" class="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white" />
          </div>
          <div class="space-y-2 pt-1">
            <div class="flex items-center justify-between">
              <label class="text-xs text-slate-400">Freelancer Payout Lines (NGN)</label>
              <button type="button" onclick="addLine()" class="text-xs text-sky-400 hover:underline">+ Add Line</button>
            </div>
            <div id="linesContainer" class="space-y-2">
              <div class="grid grid-cols-12 gap-2 line-row">
                <input name="recipientName" required placeholder="Ada" class="col-span-4 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white" />
                <input name="recipientAddress" required placeholder="0x..." class="col-span-5 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white" />
                <input name="amountNgn" type="number" step="1" min="1" required placeholder="3000" class="col-span-3 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white" />
              </div>
            </div>
          </div>
          <button type="submit" class="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold">Create Invoice</button>
        </form>
      </section>

      <!-- Invoices List -->
      <section class="lg:col-span-7 space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="text-sm font-semibold text-white">Invoices (${ledger.invoices.length})</h2>
          <span class="text-xs text-slate-500">${ledger.transactions.length} recorded txs</span>
        </div>
        <div class="space-y-3">
          ${invoiceRows || '<div class="bg-slate-900/50 border border-slate-800 rounded-xl p-6 text-center text-xs text-slate-500">No invoices yet. Create one on the left to test the corridor flow.</div>'}
        </div>
      </section>
    </div>
  </div>

  <script>
    function authHeaders() {
      const tokenEl = document.getElementById('adminTokenInput');
      const headers = { 'Content-Type': 'application/json' };
      if (tokenEl && tokenEl.value) {
        localStorage.setItem('corridor_admin_token', tokenEl.value);
        headers['Authorization'] = 'Bearer ' + tokenEl.value;
      } else {
        const saved = localStorage.getItem('corridor_admin_token');
        if (saved) headers['Authorization'] = 'Bearer ' + saved;
      }
      return headers;
    }

    (function restoreToken() {
      const tokenEl = document.getElementById('adminTokenInput');
      const saved = localStorage.getItem('corridor_admin_token');
      if (tokenEl && saved) tokenEl.value = saved;
    })();

    function showToast(msg, ok = true) {
      const el = document.getElementById('toast');
      el.className = 'rounded-xl px-4 py-3 text-xs border ' + (ok
        ? 'bg-emerald-950/70 border-emerald-700 text-emerald-200'
        : 'bg-rose-950/70 border-rose-700 text-rose-200');
      el.textContent = msg;
      el.classList.remove('hidden');
    }

    function addLine() {
      const row = document.createElement('div');
      row.className = 'grid grid-cols-12 gap-2 line-row';
      row.innerHTML = \`
        <input name="recipientName" required placeholder="Name" class="col-span-4 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white" />
        <input name="recipientAddress" required placeholder="0x..." class="col-span-5 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs font-mono text-white" />
        <input name="amountNgn" type="number" step="1" min="1" required placeholder="2000" class="col-span-3 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white" />\`;
      document.getElementById('linesContainer').appendChild(row);
    }

    async function createInvoice(e) {
      e.preventDefault();
      const form = e.target;
      const rows = [...document.querySelectorAll('#linesContainer .line-row')];
      const lines = rows.map(r => ({
        recipientName: r.querySelector('[name=recipientName]').value,
        recipientAddress: r.querySelector('[name=recipientAddress]').value,
        amountNgn: Number(r.querySelector('[name=amountNgn]').value),
      }));
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          clientName: form.clientName.value,
          description: form.description.value,
          totalUsdt: Number(form.totalUsdt.value),
          lines,
        }),
      });
      const data = await res.json();
      if (!res.ok) return showToast(data.error || 'Failed to create invoice', false);
      location.reload();
    }

    async function previewPlan(id) {
      const box = document.getElementById('plan-' + id);
      box.classList.remove('hidden');
      box.textContent = 'Fetching live Textile FX preview quote...';
      const res = await fetch('/api/invoices/' + id + '/preview', {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = await res.json();
      box.textContent = JSON.stringify(data, null, 2);
    }

    async function approveInvoice(id) {
      const res = await fetch('/api/invoices/' + id + '/approve', {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok) return showToast(data.error || 'Approval failed', false);
      showToast('Approved (' + data.mode + '). ' + (data.plan?.policyAllowed ? 'Policy passed.' : 'Policy warnings: ' + (data.plan?.policyReasons || []).join('; ')), data.plan?.policyAllowed);
      const box = document.getElementById('plan-' + id);
      box.classList.remove('hidden');
      box.textContent = JSON.stringify(data, null, 2);
    }

    async function rejectInvoice(id) {
      const res = await fetch('/api/invoices/' + id + '/reject', {
        method: 'POST',
        headers: authHeaders(),
      });
      if (!res.ok) return showToast('Reject failed', false);
      location.reload();
    }

    async function scanPayments() {
      const res = await fetch('/api/payments/scan', { method: 'POST', headers: authHeaders() });
      const data = await res.json();
      if (!res.ok) return showToast(data.error || 'Scan failed', false);
      showToast('Scanned blocks ' + data.scannedFromBlock + '..' + data.scannedToBlock + '. Matched: ' + data.matchedInvoices.length);
      if (data.matchedInvoices.length > 0) setTimeout(() => location.reload(), 800);
    }

    async function toggleKillSwitch(enable) {
      const res = await fetch('/api/kill-switch', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ active: enable }),
      });
      if (!res.ok) return showToast('Kill switch toggle failed', false);
      location.reload();
    }
  </script>
</body>
</html>`
}
