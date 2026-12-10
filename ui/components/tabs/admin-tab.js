"use strict";
/**
 * Admin Tab — Sovereignty Epochs
 * Full sub-tab system gated by window.AdminGating.
 *
 * window.AdminTab.render(state, adminSubTab) -> HTML string
 * window.AdminTab.isAdminOrMod(state) -> boolean
 */

var esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[c]);

/* ── Moderation action options ───────────────────────────────────────── */
function modActionOptions(level) {
  var base = [
    ['warn_minor', '⚠️ Warn (minor)'],
    ['warn_major', '⚠️ Warn (major)'],
    ['chat_mute',  '🔇 Chat Mute'],
    ['forum_mute', '📰 Forum Mute'],
  ];
  if (level <= 3) base = base.concat([
    ['game_restrict', '⛔ Game Restrict'],
    ['suspend',       '🚫 Suspend'],
    ['unmute',        '🔊 Unmute'],
    ['unsuspend',     '✅ Unsuspend'],
  ]);
  if (level <= 2) base = base.concat([
    ['ban',   '🔨 Permanent Ban'],
    ['unban', '✅ Unban'],
  ]);
  return base.map(function(o) {
    return '<option value="' + esc(o[0]) + '">' + esc(o[1]) + '</option>';
  }).join('');
}

/* ── Per-sub-tab renderers ───────────────────────────────────────────── */

function renderOverview(state) {
  return `
    <div class="admin-overview">
      <div class="admin-stat-grid">
        <div class="admin-stat">
          <div class="admin-stat-label">Open Bug Reports</div>
          <div class="admin-stat-value" id="admin-stat-bugs">—</div>
        </div>
        <div class="admin-stat">
          <div class="admin-stat-label">Debug Errors</div>
          <div class="admin-stat-value" id="admin-stat-errors">—</div>
        </div>
        <div class="admin-stat">
          <div class="admin-stat-label">Nations Online</div>
          <div class="admin-stat-value">${esc(String(state.nations?.length || 0))}</div>
        </div>
        <div class="admin-stat">
          <div class="admin-stat-label">Admin Notifications</div>
          <div class="admin-stat-value">${esc(String(state.adminNotificationCount || 0))}</div>
        </div>
      </div>
      <div class="admin-actions-bar">
        <button class="admin-btn" data-action="adminNotifRead">Mark Notifications Read</button>
        <button class="admin-btn" data-action="adminRefreshBugs">Refresh Bug Reports</button>
        <button class="admin-btn" data-action="adminRefreshErrors">Refresh Errors</button>
      </div>
    </div>`;
}

function renderBugs() {
  return `
    <div class="admin-card">
      <div class="admin-card-header">
        <h2>🐛 Bug Reports</h2>
        <div>
          <button class="admin-btn admin-btn-refresh" data-action="adminRefreshBugs">Refresh</button>
          <button class="admin-btn" data-action="adminExportBugs">Export</button>
        </div>
      </div>
      <div class="admin-table-wrap" id="admin-bugs-list">
        <div class="admin-loading">Loading bug reports…</div>
      </div>
    </div>`;
}

function renderErrors() {
  return `
    <div class="admin-card">
      <div class="admin-card-header">
        <h2>🔴 Debug Errors</h2>
        <button class="admin-btn admin-btn-refresh" data-action="adminRefreshErrors">Refresh</button>
      </div>
      <div class="admin-table-wrap" id="admin-errors-list">
        <div class="admin-loading">Loading errors…</div>
      </div>
    </div>`;
}

function renderModeration(level) {
  return `
    <div class="admin-card">
      <div class="admin-card-header"><h2>🛡️ Moderation</h2></div>
      <div class="admin-moderation-form">
        <div class="admin-form-row">
          <label>Target<input type="text" name="modTarget" placeholder="Username or Nation ID"></label>
          <label>Action
            <select name="modAction">
              ${modActionOptions(level)}
            </select>
          </label>
          <label>Reason<input type="text" name="modReason" placeholder="Reason (min 5 chars)"></label>
          <label>Duration (days)<input type="number" name="modDuration" value="1" min="1" max="365"></label>
          <button class="primary" data-action="adminModerate">Apply</button>
        </div>
        <div class="admin-form-row">
          <label>Look up user history<input type="text" name="modHistoryTarget" placeholder="Username or ID"></label>
          <button class="admin-btn" data-action="adminLoadUserHistory">Load History</button>
        </div>
        <div id="admin-mod-history"><div class="admin-loading">Enter a username to view history.</div></div>
      </div>
    </div>`;
}

function renderGrants() {
  return `
    <div class="admin-card">
      <div class="admin-card-header"><h2>💎 Grants</h2></div>
      <div class="admin-moderation-form">
        <div class="admin-form-row">
          <label>Target<input type="text" name="grantTarget" placeholder="Username or Nation ID"></label>
          <label>Type
            <select name="grantType">
              <option value="currency">💰 Currency (money)</option>
              <option value="resource">🌾 Resource</option>
              <option value="military">⚔️ Military Units</option>
              <option value="tokens">💎 Tokens</option>
              <option value="eliteDays">⭐ Elite Days</option>
            </select>
          </label>
          <label>Item Key<input type="text" name="grantItem" placeholder="e.g. gold, soldier (for resource/military)"></label>
          <label>Amount<input type="number" name="grantAmount" value="1" min="1"></label>
          <label>Reason<input type="text" name="grantReason" placeholder="Reason (min 5 chars)"></label>
          <button class="primary" data-action="adminGrantSubmit">Grant</button>
        </div>
        <h3>Grant Log</h3>
        <button class="admin-btn" data-action="adminLoadGrantLog">Load Log</button>
        <div class="admin-table-wrap" id="admin-grant-log"><div class="admin-loading">Click Load Log to fetch.</div></div>
      </div>
    </div>`;
}

function renderUsers() {
  return `
    <div class="admin-card">
      <div class="admin-card-header"><h2>👤 Users</h2></div>
      <div class="admin-moderation-form">
        <div class="admin-form-row">
          <label>Search<input type="text" name="userSearch" placeholder="Username or Nation ID"></label>
          <button class="admin-btn" data-action="adminLoadUserHistory">Search</button>
        </div>
        <div id="admin-user-detail"><div class="admin-loading">Enter a username to search.</div></div>
        <hr>
        <h3>Multi-Account Flags</h3>
        <button class="admin-btn" data-action="adminLoadMultiFlags">Load Flags</button>
        <div class="admin-table-wrap" id="admin-multi-flags"><div class="admin-loading">Click Load Flags to fetch.</div></div>
        <hr>
        <h3>Role Assignment</h3>
        <div class="admin-form-row">
          <label>Target<input type="text" name="roleTarget" placeholder="Username or ID"></label>
          <label>Level
            <select name="roleLevel">
              <option value="2">L2 Watcher</option>
              <option value="3">L3 Exterminator</option>
              <option value="4">L4 Proof Reader</option>
              <option value="5">L5 Karen</option>
            </select>
          </label>
          <button class="admin-btn" data-action="adminSetRole">Assign Role</button>
        </div>
        <hr>
        <h3>Karen Badge</h3>
        <div class="admin-form-row">
          <label>Target<input type="text" name="karenTarget" placeholder="Username or ID"></label>
          <label>Note<input type="text" name="karenNote" placeholder="Optional note"></label>
          <button class="admin-btn" data-action="adminKarenTag">⭐ Tag as Karen</button>
          <button class="admin-btn" data-action="adminKarenRemove">Remove Karen</button>
        </div>
      </div>
    </div>`;
}

function renderMultiFlags() {
  return `
    <div class="admin-card admin-card-wide">
      <div class="admin-card-header">
        <h2>🔍 Multi-Account Flags</h2>
        <button class="admin-btn admin-btn-refresh" data-action="adminLoadMultiFlags">Refresh</button>
      </div>
      <div class="admin-loading" id="admin-mf-auto">Flags auto-load on this tab…</div>
      <div class="admin-table-wrap" id="admin-multi-flags-main"><div class="admin-loading">Loading flags…</div></div>
    </div>`;
}

function renderSandbox() {
  return `
    <div class="admin-card admin-card-wide">
      <div class="admin-card-header"><h2>🔬 Code Sandbox</h2></div>
      <div class="admin-sandbox">
        <p class="admin-sandbox-warning">⚠️ <strong>Preview only</strong> — no changes are saved or applied to the game.</p>
        <div class="admin-form-row">
          <label>Select file<select id="sandbox-file-select" name="sandboxFile" data-action="adminReadFile">
            <option value="">— Load file list —</option>
          </select></label>
          <button class="admin-btn" data-action="adminLoadFileList">Load File List</button>
        </div>
        <div class="admin-form-row" style="align-items:flex-start;gap:8px;">
          <div style="flex:1">
            <label>File content (read-only)</label>
            <textarea id="sandbox-file-view" class="sandbox-textarea" rows="15" readonly placeholder="Select a file to view its content"></textarea>
          </div>
          <div style="flex:1">
            <label>Patch / edit (preview only)</label>
            <textarea id="sandbox-patch" class="sandbox-textarea" rows="15" placeholder="Paste unified diff or edit the content — click Preview Effect to see the diff"></textarea>
          </div>
        </div>
        <div class="admin-form-row">
          <button class="primary" data-action="adminSandboxPreview">Preview Effect</button>
        </div>
        <div id="sandbox-diff-output" class="sandbox-diff"></div>
      </div>
    </div>`;
}

/* ── Main render ─────────────────────────────────────────────────────── */

function renderAdminTab(state, adminSubTab) {
  var G = window.AdminGating;
  if (!G) return '<div class="empty">Admin gating module loading…</div>';

  var n = (state && state.nation) || {};
  var level = n.adminLevel || 0;

  if (!G.isAdminLevel(level)) return '';

  var tab    = G.resolveSubTab(level, adminSubTab || 'overview');
  var tabs   = G.visibleSubTabs(level);
  var labels = G.SUB_TAB_LABELS;
  var roleName = { 1: 'Owner', 2: 'Watcher', 3: 'Exterminator', 4: 'Proof Reader' }[level] || 'Admin';

  var nav = tabs.map(function(key) {
    return '<button class="admin-subtab-btn' + (tab === key ? ' active' : '') +
           '" data-action="adminSubTab" data-tab="' + esc(key) + '">' + esc(labels[key]) + '</button>';
  }).join('');

  var content = '';
  if      (tab === 'overview')    content = renderOverview(state);
  else if (tab === 'bugs')        content = renderBugs();
  else if (tab === 'errors')      content = renderErrors();
  else if (tab === 'moderation')  content = renderModeration(level);
  else if (tab === 'grants')      content = renderGrants();
  else if (tab === 'users')       content = renderUsers(level);
  else if (tab === 'multi-flags') content = renderMultiFlags();
  else if (tab === 'sandbox')     content = renderSandbox();

  return `
    <header class="page-heading">
      <div>
        <div class="eyebrow">Administration</div>
        <h1>Admin Panel</h1>
      </div>
      <span class="badge admin-badge">${esc(roleName)}</span>
    </header>
    <div class="admin-subtab-nav">${nav}</div>
    <div class="admin-tab-content">${content}</div>
  `;
}

window.AdminTab = {
  render: renderAdminTab,
  isAdminOrMod: function(state) {
    var G = window.AdminGating;
    return G ? G.isAdminLevel((state && state.nation && state.nation.adminLevel) || 0) : false;
  }
};
