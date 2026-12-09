"use strict";
/**
 * Admin Tab - Sovereignty Epochs
 * Admin / Moderator oversight panel.
 *
 * Only visible to users whose nation has isAdmin === true or role === 'admin' /
 * role === 'moderator'.
 *
 * Sections:
 *   • Reported Bugs / Issues — list of user-submitted bug reports with status
 *   • Debug / Console Errors — recent server-side errors
 *   • Query History Log — /api/query/audit trail (who ran what query, when)
 *   • Moderation — warn / suspend / ban users with reason and duration
 *
 * Exports: renderAdminTab(state) -> HTML string (or empty string if not admin/mod)
 */

var esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
var human= (value) =>
  String(value)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/^./, (c) => c.toUpperCase());
var number= (value) =>
  Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
var money= (value) => "$" + number(value);
var date = (value) => new Date(value).toLocaleString();
var empty = (message) => `<div class="empty">${esc(message)}</div>`;
var button= (label, action, data, enabled = true, style = "primary") =>
  `<button class="${style}" data-action="${esc(action)}" data-payload="${esc(JSON.stringify(data || {}))}" ${!enabled ? "disabled" : ""}>${esc(label)}</button>`;
var select = (name, items, selected, disabled = false) =>
  `<select name="${esc(name)}" ${disabled ? "disabled" : ""}>${
    Object.entries(items)
      .map(
        ([k, v]) =>
          `<option value="${esc(k)}" ${k === selected ? "selected" : ""}>${esc(typeof v === "object" ? v.name : v)}</option>`,
      )
      .join("")
  }</select>`;

/* Check if the current player is an admin or moderator */
function isAdminOrMod(state) {
var n = state?.nation || {};
var p = state?.player || {};
  return (
    n.isAdmin === true ||
    n.role === "admin" ||
    n.role === "moderator" ||
    p.isAdmin === true ||
    p.role === "admin" ||
    p.role === "moderator"
  );
}

/* Render the Market & Payments admin section */
function renderMarketSection(state) {
  var accounts = (state && state.adminMarket && state.adminMarket.accounts) || null;
  var log = (state && state.adminMarket && state.adminMarket.log) || null;

  return `
    <!-- Market & Payments -->
    <section class="admin-card admin-card-wide">
      <div class="admin-card-header">
        <h2>💎 Market &amp; Payments</h2>
      </div>

      <div class="admin-subsection">
        <h3>Manual Grant</h3>
        <form id="admin-grant-form" data-command="adminMarketGrant" data-allowed="true">
          <div class="form-stack">
            <label>Target account ID or username<input type="text" name="targetId" placeholder="e.g. abc123 or PlayerName" required></label>
            <label>Grant type
              <select name="grantType">
                <option value="tokens">Tokens</option>
                <option value="eliteDays">Elite Days</option>
              </select>
            </label>
            <label>Amount<input type="number" name="amount" min="1" max="1000000" value="1" required></label>
          </div>
          <div class="form-footer">
            <button class="primary">Grant</button>
          </div>
        </form>
      </div>

      <div class="admin-subsection">
        <h3>Account Market Stats</h3>
        <button class="admin-btn secondary" data-action="adminLoadMarketAccounts">Load Stats</button>
        ${accounts ? `
          <div class="admin-table-wrap">
            <table>
              <thead><tr>
                <th>Username</th><th>Tokens</th><th>Elite</th>
                <th>Days Left</th><th>Tenure</th><th>Streak</th>
                <th>Lifetime Spend</th><th>Sub</th>
              </tr></thead>
              <tbody>${accounts.map(function(a) { return `<tr>
                <td>${esc(a.username)}</td>
                <td>${esc(String(a.tokens))}</td>
                <td>${esc(a.eliteTier || '\u2014')}</td>
                <td>${esc(String(Math.max(0, a.eliteActive ? a.daysRemaining || 0 : 0)))}</td>
                <td>${esc(a.tenureDays ? Math.floor(a.tenureDays / 30) + ' mo' : '\u2014')}</td>
                <td>${esc(String(a.goldStreak || 0))}</td>
                <td>$${esc(String(a.lifetimeSpendUsd || '0.00'))}</td>
                <td>${esc(a.subscriptionStatus || '\u2014')}</td>
              </tr>`; }).join('')}</tbody>
            </table>
          </div>` : '<p class="admin-loading">Click Load Stats to fetch.</p>'}
      </div>

      <div class="admin-subsection">
        <h3>Recent Transactions</h3>
        <button class="admin-btn secondary" data-action="adminLoadMarketLog">Load Log</button>
        ${log ? `
          <div class="admin-table-wrap">
            <table>
              <thead><tr><th>Time</th><th>Account</th><th>Type</th><th>Amount</th><th>Details</th></tr></thead>
              <tbody>${log.map(function(e) { return `<tr>
                <td>${esc(new Date(e.ts || e.atMs || 0).toLocaleString())}</td>
                <td>${esc(e.accountId || '\u2014')}</td>
                <td>${esc(e.type || '\u2014')}</td>
                <td>${esc(String(e.amount || e.quantity || e.tokens || '\u2014'))}</td>
                <td>${esc(JSON.stringify(e.details || {}))}</td>
              </tr>`; }).join('')}</tbody>
            </table>
          </div>` : '<p class="admin-loading">Click Load Log to fetch.</p>'}
      </div>
    </section>`;
}

/* Render the admin tab */
function renderAdminTab(state) {
  if (!state || !isAdminOrMod(state)) {
    return "";
  }
var n = state.nation || {};
var p = state.player || {};

  return `
    <header class="page-heading">
      <div>
        <div class="eyebrow">Administration</div>
        <h1>Admin Panel</h1>
        <p>Moderation tools, bug reports, debug errors, and query audit log.</p>
      </div>
      <span class="badge admin-badge">${esc(n.role || "Administrator")}</span>
    </header>

    <div class="admin-grid">
      <!-- Bug Reports -->
      <section class="admin-card">
        <div class="admin-card-header">
          <h2>🐛 Reported Bugs & Issues</h2>
          <button class="admin-btn admin-btn-refresh" data-action="adminRefreshBugs">Refresh</button>
        </div>
        <div class="admin-table-wrap" id="admin-bugs-list">
          <div class="admin-loading">Loading bug reports…</div>
        </div>
      </section>

      <!-- Debug / Console Errors -->
      <section class="admin-card">
        <div class="admin-card-header">
          <h2>🔴 Debug / Console Errors</h2>
          <button class="admin-btn admin-btn-refresh" data-action="adminRefreshErrors">Refresh</button>
        </div>
        <div class="admin-table-wrap" id="admin-errors-list">
          <div class="admin-loading">Loading debug errors…</div>
        </div>
      </section>

      <!-- Query History -->
      <section class="admin-card admin-card-wide">
        <div class="admin-card-header">
          <h2>📜 Query History Log</h2>
          <button class="admin-btn admin-btn-refresh" data-action="adminRefreshQueryLog">Refresh</button>
        </div>
        <div class="admin-table-wrap" id="admin-query-log-list">
          <div class="admin-loading">Loading query history…</div>
        </div>
      </section>

      <!-- Moderation -->
      <section class="admin-card">
        <div class="admin-card-header">
          <h2>🛡️ User Moderation</h2>
        </div>
        <div class="admin-moderation-form">
          <div class="admin-form-row">
            ${input("Target Username / ID", "modTarget", "", "text", 'placeholder="Enter username or nation ID"')}
            ${select("modAction", {
              warn: "Warn",
              suspend: "Suspend",
              ban: "Ban",
              unsuspend: "Unsuspend",
              unban: "Unban",
            }, "warn")}
            ${input("Reason", "modReason", "", "text", 'placeholder="Reason for action"')}
            ${input("Duration (hours)", "modDuration", "24", "number", 'min="1"')}
            ${button("Apply Action", "adminModerate", {}, true, "danger")}
          </div>
          <div class="admin-form-row admin-moderation-history" id="admin-mod-history">
            <div class="admin-loading">Loading moderation history…</div>
          </div>
        </div>
      </section>

      ${renderMarketSection(state)}
    </div>

    <div class="admin-actions-bar">
      ${button("Export Bug Reports", "adminExportBugs", {}, true)}
      ${button("Export Query Log", "adminExportQueryLog", {}, true)}
      ${button("Clear Resolved Reports", "adminClearResolved", {}, true, "danger")}
    </div>
  `;
}

/* Helper: input */
function input(label, name, value = "", type = "text", extra = "") {
  return `<label>${esc(label)}<input name="${esc(name)}" type="${esc(type)}" value="${esc(value)}" ${extra}></label>`;
}

window.AdminTab = { render: renderAdminTab, isAdminOrMod };




