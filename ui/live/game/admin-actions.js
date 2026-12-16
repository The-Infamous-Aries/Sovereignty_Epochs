"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var AD = G.admin;
  var esc = G.helpers.esc, human = G.helpers.human, date = G.helpers.date;

  /**
   * Admin action handler � fetches data from admin API endpoints and
   * updates the admin tab UI in place. Does not modify game state.
   */
  async function handleAdminAction(action, data) {
    if (!S.state) return;
    try {
      if (action === "adminRefreshBugs") {
var res = await fetch("/api/admin/bug-reports", { credentials: "same-origin" });
var json = await res.json();
        var data = Array.isArray(json) ? json : (json.reports || json);
        renderAdminBugsList(Array.isArray(data) ? data : []);
      } else if (action === "adminRefreshErrors") {
var res = await fetch("/api/admin/debug-errors", { credentials: "same-origin" });
var json = await res.json();
        renderAdminErrorsList(json.errors || []);
      } else if (action === "adminRefreshQueryLog") {
var res = await fetch("/api/query/audit?limit=100", { credentials: "same-origin" });
var json = await res.json();
        renderAdminQueryLog(json.data || []);
      } else if (action === "adminModerate") {
        // Read moderation form values from the DOM (the admin-tab renders a
        // static button with an empty payload, so the fields must be gathered
        // live from the form inputs).
var form = document.querySelector(".admin-moderation-form");
var modData = {
          target:      form?.querySelector('input[name="modTarget"]')?.value || "",
          action:      form?.querySelector('select[name="modAction"]')?.value || "warn_minor",
          reason:      form?.querySelector('input[name="modReason"]')?.value || "",
          durationDays: parseInt(form?.querySelector('input[name="modDuration"]')?.value || "1", 10),
        };
var res = await fetch("/api/admin/moderate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(modData),
        });
var json = await res.json();
        if (json.ok) {
          G.fn.notice("Moderation action applied. Active points: " + json.activePoints + " (Tier " + json.tier + ")");
          renderAdminModHistory(json.history || []);
        } else {
          alert(json.error || "Moderation action failed.");
        }
      } else if (action === "adminExportBugs") {
var res = await fetch("/api/admin/bug-reports?export=1", { credentials: "same-origin" });
var blob = await res.blob();
var url = URL.createObjectURL(blob);
var a = document.createElement("a");
        a.href = url;
        a.download = "bug-reports.json";
        a.click();
        URL.revokeObjectURL(url);
      } else if (action === "adminExportQueryLog") {
var res = await fetch("/api/query/audit?limit=1000&export=1", { credentials: "same-origin" });
var blob = await res.blob();
var url = URL.createObjectURL(blob);
var a = document.createElement("a");
        a.href = url;
        a.download = "query-log.json";
        a.click();
        URL.revokeObjectURL(url);
      } else if (action === "adminClearResolved") {
var res = await fetch("/api/admin/bug-reports?clear=resolved", {
          method: "DELETE",
          credentials: "same-origin",
        });
var json = await res.json();
        if (json.success) {
          renderAdminBugsList(json.reports || []);
          alert("Resolved reports cleared.");
        } else {
          alert(json.error || "Failed to clear reports.");
        }
      } else if (action === "adminLoadMarketAccounts") {
var res = await G.fn.api("/api/admin/market/accounts");
        if (res && res.accounts) {
          S.state.adminMarket = S.state.adminMarket || {};
          S.state.adminMarket.accounts = res.accounts;
          G.fn.render();
        }
      } else if (action === "adminLoadMarketLog") {
var res = await G.fn.api("/api/admin/market/log");
        if (res && res.log) {
          S.state.adminMarket = S.state.adminMarket || {};
          S.state.adminMarket.log = res.log;
          G.fn.render();
        }

      } else if (action === "adminSubTab") {
        // data-tab attribute carries the sub-tab key
        var tabKey = (data && data.tab) || document.activeElement?.dataset?.tab || '';
        if (tabKey) { S.adminSubTab = tabKey; G.fn.render(); }

      } else if (action === "adminGrantSubmit") {
        var gForm = document.querySelector(".admin-moderation-form");
        var grantPayload = {
          targetId:  gForm?.querySelector('input[name="grantTarget"]')?.value || "",
          grantType: gForm?.querySelector('select[name="grantType"]')?.value || "currency",
          itemKey:   gForm?.querySelector('input[name="grantItem"]')?.value || "",
          amount:    parseInt(gForm?.querySelector('input[name="grantAmount"]')?.value || "1", 10),
          reason:    gForm?.querySelector('input[name="grantReason"]')?.value || "",
        };
        var gRes = await fetch("/api/admin/grant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(grantPayload),
        });
        var gJson = await gRes.json();
        if (gJson.ok) {
          G.fn.notice("Granted " + grantPayload.amount + " " + grantPayload.grantType + " to " + (gJson.targetName || grantPayload.targetId));
        } else {
          alert(gJson.error || "Grant failed.");
        }

      } else if (action === "adminLoadGrantLog") {
        var glRes = await fetch("/api/admin/grant-log", { credentials: "same-origin" });
        var glJson = await glRes.json();
        renderGrantLog(glJson.log || glJson || []);

      } else if (action === "adminLoadUserHistory") {
        var uhTarget = (data && data.target) ||
          document.querySelector('input[name="modHistoryTarget"]')?.value ||
          document.querySelector('input[name="userSearch"]')?.value || "";
        if (!uhTarget) { alert("Enter a username or ID."); return; }
        var uhRes = await fetch("/api/admin/moderation/user/" + encodeURIComponent(uhTarget), { credentials: "same-origin" });
        var uhJson = await uhRes.json();
        if (uhRes.ok) {
          renderAdminModHistory(uhJson.records || []);
          document.getElementById("admin-user-detail") && (document.getElementById("admin-user-detail").innerHTML =
            '<div class="admin-report-meta">Active Points: <strong>' + (uhJson.activePoints || 0) + '</strong> — Tier ' + (uhJson.tier || 0) + '</div>');
        } else {
          alert(uhJson.error || "User not found.");
        }

      } else if (action === "adminLoadMultiFlags") {
        var mfRes = await fetch("/api/admin/multi-account-flags", { credentials: "same-origin" });
        var mfJson = await mfRes.json();
        renderMultiFlags(mfJson.flags || mfJson || []);

      } else if (action === "adminDismissFlag") {
        var flagId = data && data.id;
        if (!flagId) return;
        var dfRes = await fetch("/api/admin/multi-account-flags/" + encodeURIComponent(flagId) + "/dismiss", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
        });
        var dfJson = await dfRes.json();
        if (dfJson.ok) {
          G.fn.notice("Flag dismissed.");
          handleAdminAction("adminLoadMultiFlags", {});
        } else {
          alert(dfJson.error || "Could not dismiss flag.");
        }

      } else if (action === "adminSetRole") {
        var srForm = document.querySelector(".admin-moderation-form") || document.body;
        var srPayload = {
          targetId: srForm.querySelector('input[name="roleTarget"]')?.value || "",
          level:    parseInt(srForm.querySelector('select[name="roleLevel"]')?.value || "3", 10),
        };
        var srRes = await fetch("/api/admin/roles", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify(srPayload),
        });
        var srJson = await srRes.json();
        if (srJson.ok) {
          G.fn.notice("Role assigned: " + srJson.role + " (Level " + srJson.adminLevel + ") to " + srJson.targetId);
        } else {
          alert(srJson.error || "Role assignment failed.");
        }

      } else if (action === "adminKarenTag" || action === "adminKarenRemove") {
        var kForm = document.querySelector(".admin-moderation-form") || document.body;
        var kTarget = kForm.querySelector('input[name="karenTarget"]')?.value || "";
        var kNote   = kForm.querySelector('input[name="karenNote"]')?.value || "";
        if (!kTarget) { alert("Enter a target username or ID."); return; }
        if (action === "adminKarenTag") {
          var kRes = await fetch("/api/admin/karen", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({ targetId: kTarget, note: kNote }),
          });
          var kJson = await kRes.json();
          if (kJson.ok) { G.fn.notice("⭐ Karen badge assigned."); } else { alert(kJson.error || "Failed."); }
        } else {
          var krRes = await fetch("/api/admin/karen/" + encodeURIComponent(kTarget), {
            method: "DELETE",
            credentials: "same-origin",
          });
          var krJson = await krRes.json();
          if (krJson.ok) { G.fn.notice("Karen badge removed."); } else { alert(krJson.error || "Failed."); }
        }

      } else if (action === "adminResolveBug") {
        var rbId     = data && data.id;
        var rbStatus = data && data.status || "resolved";
        if (!rbId) return;
        var rbRes = await fetch("/api/admin/bug-reports/" + encodeURIComponent(rbId), {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ status: rbStatus }),
        });
        var rbJson = await rbRes.json();
        if (rbJson.ok) {
          G.fn.notice("Bug report status updated to: " + rbStatus);
          handleAdminAction("adminRefreshBugs", {});
        } else {
          alert(rbJson.error || "Could not update report.");
        }

      } else if (action === "adminNotifRead") {
        var nrRes = await fetch("/api/admin/notifications/read", {
          method: "POST",
          credentials: "same-origin",
        });
        await nrRes.json();
        S._prevAdminNotifCount = 0;
        G.fn.notice("Admin notifications cleared.");

      } else if (action === "adminLoadFileList") {
        var escAttr = esc;
        var flRes = await fetch("/api/admin/file-list", { credentials: "same-origin" });
        var flJson = await flRes.json();
        var flPaths = Array.isArray(flJson) ? flJson : (flJson.files || []);
        var flSel = document.getElementById("sandbox-file-select");
        if (flSel) {
          flSel.innerHTML = '<option value="">— Select a file —</option>' +
            flPaths.map(function(p) {
              return '<option value="' + escAttr(p) + '">' + escAttr(p) + '</option>';
            }).join('');
          flSel.onchange = function() {
            if (flSel.value) handleAdminAction("adminReadFile", { path: flSel.value });
          };
          G.fn.notice("Loaded " + flPaths.length + " files.");
        }

      } else if (action === "adminReadFile") {
        var rfPath = (data && data.path) ||
          document.getElementById("sandbox-file-select")?.value || "";
        if (!rfPath) return;
        var rfRes = await fetch("/api/admin/read-file?path=" + encodeURIComponent(rfPath), { credentials: "same-origin" });
        var rfJson = await rfRes.json();
        if (rfRes.ok && rfJson.content !== undefined) {
          var rfView = document.getElementById("sandbox-file-view");
          var rfPatch = document.getElementById("sandbox-patch");
          if (rfView) rfView.value = rfJson.content;
          if (rfPatch) rfPatch.value = rfJson.content;
          document.getElementById("sandbox-diff-output") && (document.getElementById("sandbox-diff-output").innerHTML = '');
        } else {
          alert(rfJson.error || "Could not read file.");
        }

      } else if (action === "adminSandboxPreview") {
        var spOrigEl  = document.getElementById("sandbox-file-view");
        var spPatchEl = document.getElementById("sandbox-patch");
        var spOutEl   = document.getElementById("sandbox-diff-output");
        if (!spOrigEl || !spPatchEl || !spOutEl) return;
        var spOriginal = spOrigEl.value || "";
        var spPatch    = spPatchEl.value || "";
        if (!spOriginal) { alert("Load a file first."); return; }
        if (!window.AdminDiff) { alert("Diff module not loaded."); return; }
        try {
          var spPatched;
          if (spPatch.includes("\n@@") || spPatch.startsWith("@@") || spPatch.startsWith("---")) {
            spPatched = AdminDiff.applyDiff(spOriginal, spPatch);
          } else {
            spPatched = spPatch;
          }
          spOutEl.innerHTML = AdminDiff.renderDiffHtml(spOriginal, spPatched);
        } catch (diffErr) {
          spOutEl.innerHTML = '<p style="color:var(--danger);">❌ Diff error: ' + esc(diffErr.message) + '</p>';
        }
      }
    } catch (err) {
      alert("Admin action failed \u2014 check your connection.");
      console.error("Admin action error:", err);
    }
  }

  function renderAdminBugsList(reports) {
var wrap = document.getElementById("admin-bugs-list");
    if (!wrap) return;
    if (!reports || reports.length === 0) {
      wrap.innerHTML = '<div class="empty">No bug reports.</div>';
      return;
    }
    wrap.innerHTML = reports
      .map(
        (r) => `
        <div class="admin-report-row">
          <div class="admin-report-info">
            <strong>#${esc(r.id?.slice(-6))}</strong> ${esc(r.title)}
            <span class="admin-badge admin-type-${esc(r.reportType)}">${esc(human(r.reportType))}</span>
            <span class="admin-badge admin-status-${esc(r.status || "open")}">${esc(r.status || "open")}</span>
          </div>
          <div class="admin-report-meta">
            <div>${esc(r.player?.username || "�")} � ${date(r.timestamp)}</div>
            <div class="bug-url">${esc(r.pageUrl || "")}</div>
            <div>${esc(r.description?.slice(0, 120))}${r.description?.length > 120 ? "�" : ""}</div>
          </div>
        </div>
      `,
      )
      .join("");
  }

  function renderAdminErrorsList(errors) {
var wrap = document.getElementById("admin-errors-list");
    if (!wrap) return;
    if (!errors || errors.length === 0) {
      wrap.innerHTML = '<div class="empty">No debug errors.</div>';
      return;
    }
    wrap.innerHTML = errors
      .map(
        (e) => `
        <div class="admin-error-row">
          <div class="admin-error-message">${esc(e.message || "Unknown error")}</div>
          <div class="admin-error-meta">
            <span>${esc(e.source || "client")}</span>
            <span>${esc(e.file || "")}:${esc(e.line || "")}</span>
            <span>${date(e.timestamp)}</span>
          </div>
        </div>
      `,
      )
      .join("");
  }

  function renderAdminQueryLog(records) {
var wrap = document.getElementById("admin-query-log-list");
    if (!wrap) return;
    if (!records || records.length === 0) {
      wrap.innerHTML = '<div class="empty">No query history.</div>';
      return;
    }
    wrap.innerHTML = records
      .map(
        (r) => `
        <div class="admin-query-row">
          <div class="admin-query-meta">
            <span>${esc(r.nationId || "�")}</span>
            <span>${date(r.timestamp)}</span>
          </div>
          <div class="admin-query-text">${esc(r.query || "").slice(0, 200)}</div>
        </div>
      `,
      )
      .join("");
  }

  function renderAdminModHistory(history) {
var wrap = document.getElementById("admin-mod-history");
    if (!wrap) return;
    if (!history || history.length === 0) {
      wrap.innerHTML = '<div class="empty">No moderation history.</div>';
      return;
    }
    wrap.innerHTML = history
      .map(
        (h) => `
        <div class="admin-mod-row">
          <div class="admin-mod-info">
            <strong>${esc(h.targetUsername || h.targetId)}</strong>
            <span class="admin-badge admin-mod-${esc(h.action)}">${esc(h.action)}</span>
          </div>
          <div class="admin-mod-meta">
            <div>${esc(h.reason || "�")}</div>
            <div>${esc(h.moderator || "�")} � ${date(h.timestamp)}</div>
          </div>
        </div>
      `,
      )
      .join("");
  }

  function renderGrantLog(entries) {
    var wrap = document.getElementById("admin-grant-log");
    if (!wrap) return;
    if (!entries || entries.length === 0) { wrap.innerHTML = '<div class="empty">No grant log entries.</div>'; return; }
    wrap.innerHTML = entries.slice(0, 100).map(function(e) {
      return '<div class="admin-mod-row"><div class="admin-mod-info"><strong>' + esc(e.targetName || e.targetId) +
        '</strong> received <strong>' + esc(String(e.amount)) + '</strong> ' + esc(e.grantType) +
        (e.itemKey ? ' (' + esc(e.itemKey) + ')' : '') +
        ' from ' + esc(e.adminName || e.adminId) + '</div>' +
        '<div class="admin-mod-meta"><div>' + esc(e.reason) + '</div><div>' + (e.timestamp ? new Date(e.timestamp).toLocaleString() : '') + '</div></div></div>';
    }).join('');
  }

  function renderMultiFlags(flags) {
    var wrap = document.getElementById("admin-multi-flags") || document.getElementById("admin-multi-flags-main");
    if (!wrap) return;
    if (!flags || flags.length === 0) { wrap.innerHTML = '<div class="empty">No multi-account flags.</div>'; return; }
    wrap.innerHTML = flags.map(function(f) {
      return '<div class="admin-mod-row"><div class="admin-mod-info">' +
        '<strong>' + esc(f.accountIds?.join(', ') || '—') + '</strong>' +
        '<span class="admin-badge">IP: ' + esc(f.ipHash?.slice(0, 12)) + '…</span></div>' +
        '<div class="admin-mod-meta"><div>Detected: ' + (f.detectedAt ? new Date(f.detectedAt).toLocaleString() : '—') + '</div>' +
        '<button class="admin-btn" data-action="adminDismissFlag" data-payload=\'{"id":"' + esc(f.id) + '"}\'>Dismiss</button></div></div>';
    }).join('');
  }

  AD.handleAdminAction = handleAdminAction;
  AD.renderAdminBugsList = renderAdminBugsList;
  AD.renderAdminErrorsList = renderAdminErrorsList;
  AD.renderAdminQueryLog = renderAdminQueryLog;
  AD.renderAdminModHistory = renderAdminModHistory;
  AD.renderGrantLog = renderGrantLog;
  AD.renderMultiFlags = renderMultiFlags;
})();
