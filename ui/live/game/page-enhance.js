"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var PE = G.enhance;
  var UI = window.EmpiresUI;
  var esc = G.helpers.esc, human = G.helpers.human, number = G.helpers.number, money = G.helpers.money, cost = G.helpers.cost, options = G.helpers.options, input = G.helpers.input;

  function updateUnitButtons() {
    if (!S.state) return;
    for (const [type, q] of Object.entries(S.state.units)) {
      // --- Legacy military page (form#unit-${type}) ---
var f = document.getElementById(`unit-${type}`);
      if (f) {
var amount = Number(f.elements.amount.value);
var quote = UI.unitTotals(S.state.nation, q, amount);
        var buyBtnLeg  = f.querySelector("[data-buy-unit]");
        var sellBtnLeg = f.querySelector("[data-sell-unit]");
        if (buyBtnLeg)  buyBtnLeg.disabled  = S.pending || !S.online || !quote.canBuy;
        if (sellBtnLeg) sellBtnLeg.disabled = S.pending || !S.online || !quote.canSell;
        var reasonEl = document.getElementById(`unit-reason-${type}`);
        if (reasonEl) reasonEl.textContent = quote.reasons.join(" · ") || "Ready to recruit";
      }
      // --- Units tab (panel-units) ---
var panel = document.getElementById("panel-units");
      if (panel) {
var qtyInput = panel.querySelector(`input[name="unitAmount-${type}"]`);
var amt = qtyInput ? Number(qtyInput.value || 1) : 1;
var uq = UI.unitTotals(S.state.nation, q, amt);
var buyBtn2  = panel.querySelector(`[data-action="buyUnit"][data-payload*="${type}"]`);
var sellBtn2 = panel.querySelector(`[data-action="sellUnit"][data-payload*="${type}"]`);
        if (buyBtn2)  buyBtn2.disabled  = S.pending || !S.online || !uq.canBuy;
        if (sellBtn2) sellBtn2.disabled = S.pending || !S.online || !uq.canSell;
      }
      // --- Shared total display ---
var totalEl = document.getElementById(`unit-total-${type}`);
      if (totalEl) {
var refPanel = document.getElementById("panel-units");
var refInput = refPanel ? refPanel.querySelector(`input[name="unitAmount-${type}"]`) : null;
var legacyForm = document.getElementById(`unit-${type}`);
var refAmt = legacyForm
          ? Number(legacyForm.elements.amount?.value || 1)
          : refInput ? Number(refInput.value || 1) : 1;
var tq = UI.unitTotals(S.state.nation, q, refAmt);
        totalEl.innerHTML =
          `<small>Purchase total</small>${cost({ money: tq.money, ...tq.resources })}<small>Happiness reduction: ${number(tq.happinessImpact)} (one turn)</small><small>Sale return: ${money(tq.refund)}${tq.canSell ? "" : " · Not enough units to sell"}</small>`;
      }
    }
  }
  function motionFields() {
var f = document.getElementById("motion-form"),
      container = document.getElementById("motion-parameters");
    if (!f || !container) return;
var def = S.catalog.motionTypes[f.elements.type.value];
var defaults = {
      duration: 7,
      resourceType: "all",
      newWorldName: "Epochus",
      timeMultiplier: 1,
      dayLength: 1,
      monthLength: 30,
      yearLength: 360,
      resetCalendar: false,
      penaltyType: "immediate_disarmament",
      tradeRestrictions: "none",
      resourceTypes: "uranium",
      exemptFactions: "",
      exemptions: "",
      exceptions: "",
      projectType: "infrastructure",
      costPerNation: 1000,
      benefits: 1,
    };
    container.innerHTML = `<p class="help">${esc(def.description)} Duration is in real days. Numeric effects are percentages unless named otherwise.</p><div class="form-grid">${(def.parameters || []).map((key) => (key === "resetCalendar" ? '<input type="hidden" name="param-resetCalendar" value="false">' : input(human(key), "param-" + key, defaults[key] ?? 10, typeof defaults[key] === "string" ? "text" : "number", typeof defaults[key] === "string" ? 'maxlength="80"' : `min="0" max="${key === "costPerNation" ? 1000000 : key === "techThreshold" ? 10000 : key === "yearLength" ? 360 : 100}"`))).join("")}</div>`;
  }
  function enhancePage() {
var workspace = G.fn.activePanel();
    if (!workspace) return;
    // Every table can scroll within its card, without pushing the entire page sideways.
    for (const table of workspace.querySelectorAll(".table-wrap")) {
      table.tabIndex = 0;
      table.setAttribute("role", "region");
      table.setAttribute("aria-label", "Scrollable data table");
    }
    for (const text of workspace.querySelectorAll("textarea[maxlength]")) {
var hint = document.createElement("small");
      hint.className = "character-count";
      hint.dataset.countFor = text.name;
      text.after(hint);
    }
    updateCharacterCounts();
var entries = [...workspace.querySelectorAll("[data-list-item]")];
    if (
      entries.length ||
      (["news"].includes(S.currentTab) &&
        (S.currentTab !== "news" || !S.articleId))
    ) {
var key =
        S.currentTab +
        ":" +
        (S.currentTab === "world"
          ? S.forumScope
          : "");
var value = S.pageTools[key] || {
        query: "",
        status: "all",
        sort: "default",
      };
var statuses = {
        all: "All entries",
        ...(S.currentTab === "news"
          ? {
              mine: "My articles",
              ...Object.fromEntries(
                [...new Set(S.state.articles.map((a) => a.category))].map(
                  (c) => ["section:" + c, c],
                ),
              ),
            }
          : S.currentTab === "world"
            ? {
                active: "Voting now",
                passed: "Passed",
                failed: "Failed",
                expired: "Expired",
              }
            : {
                allies: "Alliance members",
                bestFriend: "Best friends",
                friend: "Friends",
                neutral: "Neutral",
                enemy: "Enemies",
              }),
      };
var bar = document.createElement("section");
      bar.className = "catalog-tools";
      bar.dataset.toolKey = key;
      bar.innerHTML = `<label class="search-field">Search ${esc(S.currentTab === "news" ? "the newsroom" : S.currentTab)}<input type="search" data-catalog-search value="${esc(value.query)}" placeholder="Search by name or description?" autocomplete="off"></label><label>Show<select data-catalog-status>${options(statuses, value.status)}</select></label><label>Sort<select data-catalog-sort>${options({ default: "Recommended order", name: "Name A?Z" }, value.sort)}</select></label><div class="filter-count" role="status" aria-live="polite"></div>`;
var parent = entries[0]?.parentElement;
      if (parent) parent.before(bar);
      else workspace.querySelector(".page-heading,.news-masthead")?.after(bar);
var noResults = document.createElement("div");
      noResults.className = "empty filter-empty";
      noResults.hidden = true;
      noResults.innerHTML =
        "No entries match these filters. <button data-clear-filters>Clear filters</button>";
      bar.after(noResults);
      entries.forEach((entry, index) => {
        entry.dataset.order = index;
      });
      filterCatalog();
    }
    if (S.currentTab === "nation") {
      // Legacy sheet navigation (keep for now, harmless if no headings match)
      var navLegacy = document.createElement("nav");
      navLegacy.className = "sheet-navigation";
      navLegacy.setAttribute("aria-label", "Nation sheet sections");
      var names = ["National record","Development","People & quality of life","Budget per turn","Domestic policies","Leader skills"];
      for (const title of names) {
        var h = [...workspace.querySelectorAll("h2,h3")].find((h) => h.textContent === title);
        if (!h) continue;
        h.id = "sheet-" + title.toLowerCase().replace(/[^a-z]+/g, "-");
        var a = document.createElement("a");
        a.href = "#" + h.id;
        a.textContent = title;
        navLegacy.append(a);
      }
      var ph = workspace.querySelector(".page-heading");
      if (ph) ph.after(navLegacy);

      // Task 4: IntersectionObserver for sub-nav active state
      var nationPanel = document.getElementById('panel-nation');
      if (nationPanel && !nationPanel._subNavObserver) {
        var subNavSecs = ['overview','military','economy','people'];
        if (typeof IntersectionObserver === "function") {
        var subNavObs = new IntersectionObserver(function(entries) {
          entries.forEach(function(entry) {
            if (entry.isIntersecting) {
              var id = entry.target.id;
              document.querySelectorAll('.sub-nav-btn').forEach(function(b) {
                try {
                  var p = JSON.parse(b.dataset.payload || '{}');
                  b.classList.toggle('active', p.section === id);
                } catch(e) {}
              });
            }
          });
        }, { root: nationPanel, threshold: 0.05, rootMargin: '-44px 0px -50% 0px' });
        subNavSecs.forEach(function(id) {
          var el = document.getElementById(id);
          if (el) subNavObs.observe(el);
        });
        nationPanel._subNavObserver = subNavObs;
      } else {
        nationPanel._subNavObserver = true;
      }
      }
    }
    for (const button of workspace.querySelectorAll("button[data-action]")) {
      if (button.disabled && !button.title)
        button.title =
          "Requirements or permissions are not met. See the information in this section.";
    }
  }
  function filterCatalog() {
var bar = document.querySelector(".catalog-tools");
    if (!bar) return;
var value = {
      query: bar.querySelector("input").value,
      status: bar.querySelector("[data-catalog-status]").value,
      sort: bar.querySelector("[data-catalog-sort]").value,
    };
    S.pageTools[bar.dataset.toolKey] = value;
var entries = [...document.querySelectorAll("[data-list-item]")];
var count = 0;
    for (const entry of entries) {
var status =
        value.status === "all" ||
        (value.status === "owned" && Number(entry.dataset.owned) > 0) ||
        (value.status.startsWith("section:") &&
          entry.dataset.section === value.status.slice(8)) ||
        entry.dataset.status === value.status;
      entry.hidden = !(status && UI.matches(entry.dataset.search, value.query));
      if (!entry.hidden) count++;
    }
    if (entries.length) {
var parent = entries[0].parentElement;
      entries
        .sort((a, b) =>
          value.sort === "name"
            ? a
                .querySelector("h2,h3")
                .textContent.localeCompare(b.querySelector("h2,h3").textContent)
            : value.sort === "cost"
              ? Number(a.dataset.moneyCost) - Number(b.dataset.moneyCost)
              : Number(a.dataset.order) - Number(b.dataset.order),
        )
        .forEach((entry) => parent.append(entry));
    }
    bar.querySelector(".filter-count").textContent =
      `${count} of ${entries.length} shown`;
var empty = document.querySelector(".filter-empty");
    if (empty) empty.hidden = !!count || !entries.length;
  }
  function updateCharacterCounts() {
var scope = G.fn.activePanel() || document.getElementById("app");
    for (const text of scope.querySelectorAll("textarea[maxlength]")) {
var hint = text.nextElementSibling;
      if (hint?.classList.contains("character-count"))
        hint.textContent = `${number(text.value.length)} / ${number(text.maxLength)} characters`;
    }
  }

  PE.motionFields = motionFields;
  PE.enhancePage = enhancePage;
  PE.filterCatalog = filterCatalog;
  PE.updateCharacterCounts = updateCharacterCounts;
  PE.updateUnitButtons = updateUnitButtons;
})();
