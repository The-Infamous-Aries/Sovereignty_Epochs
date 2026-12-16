"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var FV = G.forms;
  var UI = window.EmpiresUI;
  var money = G.helpers.money, number = G.helpers.number, human = G.helpers.human, icon = G.helpers.icon, list = G.helpers.list;

  function formFeedback(f, message, blocked = false) {
var hint = f.querySelector(".eligibility");
    if (!hint) {
      hint = document.createElement("p");
      hint.className = "eligibility reasons";
      f.append(hint);
    }
    hint.textContent = message;
var b = f.querySelector('button[type="submit"],.form-footer button');
    if (b) b.disabled = S.pending || !S.online || blocked || !f.checkValidity();
  }
  var previewActions = new Set([
    "develop",
    "government",
    "religion",
    "declareWar",
    "attack",
    "tradePropose",
    "proposeMotion",
  ]);
  function previewForm(f) {
var action = f.dataset.command,
      data = formData(f),
      revision = S.state.revision;
var key = JSON.stringify([revision, action, data]);
var apply = (q) =>
      formFeedback(
        f,
        [
          q.cost ? "Full purchase: " + money(q.cost.money) : "",
          ...q.reasons,
          q.canAct ? "Ready ? checked against current world rules" : "",
        ]
          .filter(Boolean)
          .join(" ? "),
        !q.canAct,
      );
    if (S.quoteRevision !== revision) {
      S.quoteCache.clear();
      S.quoteRevision = revision;
    }
    clearTimeout(S.quoteTimers.get(f.getAttribute("id")));
    if (f.closest("details:not([open]),[hidden]")) {
      formFeedback(f, "Open this action to check current availability.", true);
      return;
    }
    if (!f.checkValidity()) {
      formFeedback(f, "Complete the fields using the displayed limits.", true);
      return;
    }
    if (!S.online || S.pending) {
      formFeedback(
        f,
        "Waiting for the world connection or current action?",
        true,
      );
      return;
    }
    if (S.quoteCache.has(key)) {
      apply(S.quoteCache.get(key));
      return;
    }
    formFeedback(f, "Checking current cost and availability?", true);
    S.quoteTimers.set(
      f.getAttribute("id"),
      setTimeout(async () => {
        S.quoteTimers.delete(f.getAttribute("id"));
        if (!f.isConnected) return;
        try {
var quote = await G.fn.api("/api/quote", { action, data });
          if (
            !f.isConnected ||
            S.state.revision !== revision ||
            JSON.stringify([S.state.revision, action, formData(f)]) !== key
          )
            return;
          if (quote.revision !== S.state.revision) {
            formFeedback(f, "World updated; refreshing availability?", true);
            G.fn.receive(await G.fn.api("/api/state"));
            return;
          }
          if (S.quoteCache.size >= 100) S.quoteCache.clear();
          S.quoteCache.set(key, quote);
          apply(quote);
        } catch (error) {
          if (
            f.isConnected &&
            S.state.revision === revision &&
            JSON.stringify([revision, action, formData(f)]) === key
          )
            formFeedback(
              f,
              `${error.message} ? Change a field or reopen this page to retry.`,
              true,
            );
        }
      }, 300),
    );
  }
  function updateDynamicForms() {
    if (!S.state) return;
var scope = G.fn.activePanel() || document.getElementById("app");
    for (const f of scope.querySelectorAll("form[data-command]")) {
var action = f.dataset.command,
        data = formData(f),
        n = S.state.nation;
      if (!f.classList.contains("unit-form")) {
var submit = f.querySelector(".form-footer button");
        if (submit)
          submit.disabled =
            S.pending ||
            !S.online ||
            f.dataset.allowed !== "true" ||
            !f.checkValidity();
      }
      if (action === "allianceRole") {
var alliance = S.state.alliances.find((a) => a.id === n.allianceId);
        formFeedback(
          f,
          "Choose an available role to change this member?s permissions.",
          alliance?.members[data.target] === data.role,
        );
      }
      if (action === "comment") {
var article = S.state.articles.find((a) => a.id === data.id);
        formFeedback(
          f,
          `${article?.comments.length || 0} / 500 comments`,
          !article || article.comments.length >= 500,
        );
      }
      if (action === "article") {
var recent = S.state.articles.filter(
          (a) =>
            a.author === n.id &&
            a.createdAt > Date.now() + S.clockOffset - 3600000,
        ).length;
        formFeedback(
          f,
          `${recent} / 10 articles published this hour`,
          recent >= 10,
        );
      }
      if (action === "manufacture") {
var recipe = S.catalog.recipes[data.product],
          valid =
            Number.isSafeInteger(data.amount) &&
            data.amount > 0 &&
            data.amount <= 10000;
var ingredients = Object.fromEntries(
          Object.entries(recipe.inputs).map(([key, value]) => [
            key,
            value * (valid ? data.amount : 0),
          ]),
        );
        formFeedback(
          f,
          `Requires ${Object.entries(ingredients)
            .map(([key, value]) => number(value) + " " + human(key))
            .join(
              ", ",
            )} ? Produces ${number(recipe.output * (valid ? data.amount : 0))} ${human(data.product)}`,
          !valid ||
            !n.improvements.assemblyPlant ||
            Object.entries(ingredients).some(
              ([key, value]) => (n.resources[key] || 0) < value,
            ),
        );
      }
      if (action === "relationship") {
var q =
          S.state.diplomacy.relationships[data.target]?.[data.relationship];
        formFeedback(
          f,
          q?.reasons.join(" ? ") || "Ready to set relationship",
          !q?.canSet,
        );
      }
      if (action === "teamBet") {
var match = S.state.sports.matches.find((m) => m.id === data.matchId);
        formFeedback(
          f,
          "Stakes are paid from your national treasury.",
          !match ||
            match.status !== "scheduled" ||
            match.date <= Date.now() + S.clockOffset ||
            !n.projects.sportsBetting ||
            S.state.sports.bets.some((b) => b.matchId === data.matchId) ||
            [match.team1, match.team2].some(
              (id) =>
                S.state.sports.teams.find((t) => t.id === id)?.nationId === n.id,
            ) ||
            !Number.isSafeInteger(data.amount) ||
            data.amount < 1 ||
            data.amount > 1000000 ||
            data.amount > n.money,
        );
      }
      if (action === "offer") {
var valid =
            Number.isSafeInteger(data.amount) &&
            data.amount > 0 &&
            data.amount <= 1000000 &&
            Number.isSafeInteger(data.price) &&
            data.price > 0 &&
            data.price <= 1000000000 &&
            Number.isSafeInteger(data.amount * data.price),
          value = valid ? data.amount * data.price : 0;
var offerLimit =
          S.state.offers.filter((o) => o.owner === n.id).length >= 100;
var blocked =
          !valid ||
          offerLimit ||
          n.motionModifiers.embargo.includes(data.resource) ||
          (data.side === "buy"
            ? n.money < value
            : (n.resources[data.resource] || 0) < data.amount);
        formFeedback(
          f,
          valid
            ? `${data.side === "buy" ? "Money" : human(data.resource)} held in escrow: ${data.side === "buy" ? money(value) : number(data.amount)} ? Offer value ${money(value)}${blocked ? " ? Insufficient stock, funds, or embargo restriction" : ""}`
            : "Enter a positive whole quantity and price.",
          blocked,
        );
      }
      if (["allianceDeposit", "allianceWithdraw"].includes(action)) {
var available =
          action === "allianceDeposit"
            ? n.money
            : S.state.alliances.find((a) => a.id === n.allianceId)?.treasury || 0;
        formFeedback(
          f,
          `Available: ${money(available)}`,
          !Number.isSafeInteger(data.amount) ||
            data.amount < 1 ||
            data.amount > available,
        );
      }
      if (action === "aid") {
var tech = data.type === "tech";
        f.elements.amount.closest("label").hidden = tech;
var available = tech ? Math.floor(n.tech * 0.2) : n.money;
var occupied = S.state.aid.filter(
          (a) =>
            a.from === n.id &&
            ["pending", "accepted", "returning"].includes(a.status),
        ).length;
        formFeedback(
          f,
          `${occupied} / 3 aid slots occupied ? ${tech ? number(available) + " technology will be shared" : "Available " + money(available)}`,
          !n.improvements.foreignAffairsOffice ||
            !n.projects.financialAssistanceOffice ||
            occupied >= 3 ||
            (tech
              ? available < 1
              : !Number.isSafeInteger(data.amount) ||
                data.amount < 1 ||
                data.amount > available),
        );
      }
      if (action === "treatyPropose") {
        f.elements.duration.closest("label").hidden = data.type !== "peace";
var def = S.catalog.treatyTypes[data.type];
var reasons = [
          ...(S.state.diplomacy.treaties[data.target]?.[data.type] || [
            "Choose a treaty",
          ]),
        ];
        if (
          !Number.isSafeInteger(data.compensation) ||
          data.compensation < 0 ||
          data.compensation > 1e9
        )
          reasons.push(
            "Compensation must be a whole amount from 0 to 1 billion",
          );
        if (
          data.type === "peace" &&
          (!Number.isSafeInteger(data.duration) ||
            data.duration < 1 ||
            data.duration > 30)
        )
          reasons.push("Peace duration must be 1?30 real days");
        formFeedback(
          f,
          [def.description, ...reasons].join(" ? "),
          !!reasons.length,
        );
      }
      if (["government", "religion"].includes(action)) {
var definitions =
            action === "government" ? S.catalog.governments : S.catalog.religions,
          def = definitions[data.value];
        if (def) {
var p = f.querySelector("p.muted");
          if (p) p.textContent = def.description;
var preview = f.querySelector("[data-choice-image]");
          if (preview)
            preview.innerHTML = icon(
              action === "government" ? "Government" : "Religion",
              data.value,
              "portrait-icon",
            );
var details = f.querySelector("details");
          if (details)
            details.innerHTML = `<summary>Benefits & deductions</summary>${list(UI.choiceEffects(def, action))}`;
        }
      }
    }
    for (const f of scope.querySelectorAll("form[data-command]")) {
      if (previewActions.has(f.dataset.command)) previewForm(f);
    }
    for (const b of scope.querySelectorAll('[data-action="acceptOffer"]')) {
var offer = S.state.offers.find(
        (o) => o.id === JSON.parse(b.dataset.payload).id,
      );
var q = offer?.acceptance;
      b.disabled = S.pending || !S.online || !q?.canAct;
      b.title = q?.canAct
        ? "Required, including tariff: " +
          Object.entries(q.cost)
            .map(([k, v]) =>
              k === "money" ? money(v) : number(v) + " " + human(k),
            )
            .join(", ")
        : q?.reasons.join(" ? ") || "Offer unavailable";
    }
    updateDeadlineButtons();
  }
  function updateDeadlineButtons() {
var now = Date.now() + S.clockOffset;
var scope = G.fn.activePanel() || document.getElementById("app");
    for (const b of scope.querySelectorAll('[data-action="vote"]')) {
var m = S.state.motions.find(
        (m) => m.id === JSON.parse(b.dataset.payload).id,
      );
      b.disabled =
        S.pending ||
        !S.online ||
        !m ||
        m.status !== "faction_voting" ||
        m.endsAt <= now ||
        !!m.votes[S.state.nation.id] ||
        now - S.state.nation.factionJoinedAt < 86400000;
    }
var f = document.getElementById("election-form");
    if (f) {
var data = formData(f),
        c = S.state.congress[S.state.nation.factionKey];
var eligible =
        S.state.election.status === "voting" &&
        S.state.election.endsAt > now &&
        S.state.nation.projects.broadcasting &&
        now - S.state.nation.factionJoinedAt >= 86400000;
      formFeedback(
        f,
        `Select 1?${c.seats} eligible candidates while voting is open.`,
        !eligible ||
          !data.targets.length ||
          data.targets.length > c.seats ||
          new Set(data.targets).size !== data.targets.length ||
          data.targets.some((id) => !c.eligible.includes(id)),
      );
    }
  }
  function formData(f) {
var values = new FormData(f);
var data = Object.fromEntries(values);
    if (f.dataset.command === "elect") data.targets = values.getAll("targets");
    for (const el of f.elements) {
      if (!el.name) continue;
      if (el.type === "number") data[el.name] = Number(el.value);
      if (el.type === "checkbox") data[el.name] = el.checked;
    }
    if (f.dataset.command === "proposeMotion") {
      data.parameters = {};
      for (const [key, value] of Object.entries(data))
        if (key.startsWith("param-")) {
          data.parameters[key.slice(6)] =
            key === "param-resetCalendar" ? false : value;
          delete data[key];
        }
    }
    return data;
  }

  FV.formFeedback = formFeedback;
  FV.previewActions = previewActions;
  FV.previewForm = previewForm;
  FV.updateDynamicForms = updateDynamicForms;
  FV.updateDeadlineButtons = updateDeadlineButtons;
  FV.formData = formData;
})();
