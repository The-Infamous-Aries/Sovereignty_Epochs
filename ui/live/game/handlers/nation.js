"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var esc = G.helpers.esc;

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "proposeMotion") {
      var f = document.getElementById("world-propose-motion-form");
      var data = G.fn.formData(f);
      data.parameters = {};
      for (const [key, value] of Object.entries(data))
        if (key.startsWith("param-")) {
          data.parameters[key.slice(6)] = value;
          delete data[key];
        }
      await G.fn.command("proposeMotion", data);
      return true;
    }
    if (target.dataset.action === "developBuy") {
      var kind = target.dataset.kind;
      if (!kind || !["land","infra","tech"].includes(kind)) return true;
      var qInput = document.querySelector(".dev-qty[data-kind=" + JSON.stringify(kind) + "]");
      var amt = G.fn.clampDevQty(qInput ? qInput.value : 1);
      if (target._devPending) return true;
      target._devPending = true; target.disabled = true;
      var _reBuy = setTimeout(function() { target._devPending = false; target.disabled = false; }, 10000);
      try { await G.fn.command("develop", { kind: kind, amount: amt }); }
      finally { target._devPending = false; target.disabled = false; clearTimeout(_reBuy); }
      return true;
    }
    if (target.dataset.action === "developSell") {
      var kind = target.dataset.kind;
      if (!kind || !["land","infra","tech"].includes(kind)) return true;
      var qInput = document.querySelector(".dev-qty[data-kind=" + JSON.stringify(kind) + "]");
      var amt = G.fn.clampDevQty(qInput ? qInput.value : 1);
      if (target._devPending) return true;
      target._devPending = true; target.disabled = true;
      var _reSell = setTimeout(function() { target._devPending = false; target.disabled = false; }, 5000);
      try { await G.fn.command("developSell", { kind: kind, amount: amt }); }
      catch(e) { G.fn.showDevError(target.closest(".dev-card"), e.message || "Sell failed"); }
      finally { target._devPending = false; target.disabled = false; clearTimeout(_reSell); }
      return true;
    }
    if (target.classList.contains("dev-qty-minus") || target.classList.contains("dev-qty-plus")) {
      var kind = target.dataset.kind;
      var qInput = document.querySelector(".dev-qty[data-kind=" + JSON.stringify(kind) + "]");
      if (qInput) {
        var v = G.fn.clampDevQty(qInput.value);
        qInput.value = target.classList.contains("dev-qty-minus") ? Math.max(1, v - 1) : Math.min(1000, v + 1);
        qInput.dispatchEvent(new Event("input", { bubbles: true }));
      }
      return true;
    }
    if (target.dataset.action === "save-government") {
      var dlg = document.getElementById("nation-dialog");
      var selected = dlg.querySelector('.govrel-option.current')?.dataset.key;
      if (selected) {
        await G.fn.command("government", { value: selected });
        dlg.close();
        G.fn.render(false);
      }
      return true;
    }
    if (target.dataset.action === "save-religion") {
      var dlg = document.getElementById("nation-dialog");
      var selected = dlg.querySelector('.govrel-option.current')?.dataset.key;
      if (selected) {
        await G.fn.command("religion", { value: selected });
        dlg.close();
        G.fn.render(false);
      }
      return true;
    }
    if (target.dataset.action === "save-culture") {
      var dlg = document.getElementById("nation-dialog");
      var food = dlg.querySelector('input[name="nationalFood"]:checked')?.value;
      var water = dlg.querySelector('input[name="nationalWater"]:checked')?.value;
      var pet = dlg.querySelector('input[name="nationalPet"]:checked')?.value;
      var updates = [];
      if (food !== undefined) updates.push(G.fn.command("nationalFood", { value: food }));
      if (water !== undefined) updates.push(G.fn.command("nationalWater", { value: water }));
      if (pet && pet !== "none") updates.push(G.fn.command("setNationalPet", { petIcon: pet }));
      await Promise.all(updates);
      dlg.close();
      G.fn.render(false);
      return true;
    }
    if (target.dataset.action === "save-pet") {
      var dlg = document.getElementById("nation-dialog");
      var pet = dlg.querySelector('input[name="nationalPet"]:checked')?.value;
      if (pet !== undefined) {
        if (pet === "none") {
          await G.fn.command("setNationalPet", { petIcon: null });
        } else {
          await G.fn.command("setNationalPet", { petIcon: pet });
        }
      }
      dlg.close();
      G.fn.render(false);
      return true;
    }
    if (target.dataset.action === "save-food-type") {
      var dlg = document.getElementById("nation-dialog");
      var food = dlg.querySelector('input[name="nationalFood"]:checked')?.value;
      if (food !== undefined) await G.fn.command("nationalFood", { value: food });
      dlg.close();
      G.fn.render(false);
      return true;
    }
    if (target.dataset.action === "save-water-type") {
      var dlg = document.getElementById("nation-dialog");
      var water = dlg.querySelector('input[name="nationalWater"]:checked')?.value;
      if (water !== undefined) await G.fn.command("nationalWater", { value: water });
      dlg.close();
      G.fn.render(false);
      return true;
    }
    if (target.dataset.action === "save-edicts") {
      var n = S.state.nation;
      if (!n.improvementEffects?.canSetPolicies) {
        var dlg = document.getElementById("nation-dialog");
        dlg.innerHTML = '<div class="locked">Internal Affairs Office required to set edicts. Build it in the Build tab.</div><button value="close">Close</button>';
        return true;
      }
      var dlg = document.getElementById("nation-dialog");
      var edicts = {};
      dlg.querySelectorAll('input[name^="edict-"]:checked').forEach((inp) => {
        var cat = inp.name.replace("edict-", "");
        edicts[cat] = inp.value;
      });
      await G.fn.command("setEdicts", { edicts });
      dlg.close();
      G.fn.render(false);
      return true;
    }
    if (target.dataset.action === "setRelation") {
      var payload = JSON.parse(target.dataset.payload);
      await G.fn.command("relationship", { target: payload.target, relationship: payload.relationship });
      var dlg = document.getElementById("nation-dialog");
      if (dlg && dlg.open) {
        dlg.innerHTML = NationModals.diplomacyModalContent(S.state);
      }
      return true;
    }
    if (target.dataset.action === "cureDisease") {
      var payload = JSON.parse(target.dataset.payload);
      await G.fn.command("cureDisease", { outbreakId: payload.outbreakId });
      var dlg = document.getElementById("nation-dialog");
      if (dlg && dlg.open) {
        dlg.innerHTML = NationModals.diseaseModalContent(S.state);
      }
      return true;
    }
    if (target.closest(".govrel-option")) {
      var dlg = document.getElementById("nation-dialog");
      dlg.querySelectorAll(".govrel-option").forEach((o) => o.classList.remove("current"));
      target.closest(".govrel-option").classList.add("current");
      return true;
    }
    if (target.closest(".culture-item")) {
      var dlg = document.getElementById("nation-dialog");
      dlg.querySelectorAll(".culture-item").forEach((o) => o.classList.remove("selected"));
      target.closest(".culture-item").classList.add("selected");
      var radio = target.closest(".culture-item").querySelector('input[type="radio"]');
      if (radio) radio.checked = true;
      return true;
    }
    if (target.dataset.toggle) {
      var content = document.getElementById(`toggle-${target.dataset.toggle}`);
      if (content) {
        var nowHidden = !content.classList.contains("hidden");
        content.classList.toggle("hidden");
        target.textContent = nowHidden ? "^" : "?";
      }
      return true;
    }
    if (target.dataset.action === "buyUnit" || target.dataset.action === "sellUnit") {
      var payload = JSON.parse(target.dataset.payload || "{}");
      var type = target.dataset.unitType || payload.type;
      var input = document.querySelector(`input[name="unitAmount-${type}"]`);
      var amt = input ? Number(input.value || 1) : (payload.amount || 1);
      if (!amt || amt < 1) return true;
      await G.fn.command(target.dataset.action, { type, amount: amt });
      return true;
    }
    if (target.dataset.action === "openCitizenDialog") {
      var citizenId = target.dataset.citizenId;
      var popSys = window.PopulationSystem;
      var citizenSys = window.CitizenDialogSystem;
      if (!citizenSys || !popSys) {
        alert("Citizen systems not available.");
        return true;
      }
      var citizen = popSys.citizens?.get(citizenId);
      if (!citizen) {
        alert("Citizen not found.");
        return true;
      }
      var content = document.getElementById("citizen-dialog-content");
      if (content) {
        var conv = citizenSys.generateConversation(citizen, S.state.nation);
        content.innerHTML = `
          <div class="dialog-ruler">Ruler asks: ${esc(conv.rulerQuestion)}</div>
          <div class="dialog-citizen">${esc(citizen.name)} answers: ${esc(conv.citizenAnswer)}</div>
          <div class="dialog-reason">${esc(conv.fullDialog)}</div>
        `;
      }
      return true;
    }
    if (target.dataset.stepType) {
      var sType = target.dataset.stepType;
      var sDelta = parseInt(target.dataset.stepDelta) || 1;
      var sEl = document.getElementById('unit-stepper-display-'+sType);
      if (sEl) {
        var sVal = parseInt((sEl.textContent||'1').replace(/,/g,'')) || 1;
        sEl.textContent = Math.max(1, sVal+sDelta).toLocaleString();
      }
      return true;
    }
    return false;
  });

  G.on("postClick", async (event, target, G) => {
    if (target.dataset.sellUnit) {
      var type = target.dataset.sellUnit;
      await G.fn.command("sellUnit", {
        type,
        amount: Number(
          document.getElementById(`unit-${type}`).elements.amount.value,
        ),
      });
      return true;
    }
    return false;
  });

  G.on("dialog", async (event, target, G) => {
    if (target.hasAttribute("data-save-edit-nation")) {
      await G.fn.saveEditNation();
      return true;
    }
    if (target.dataset.action === "buyUnit" || target.dataset.action === "sellUnit") {
      var amt = 1;
      var dlgInput = document.getElementById("nation-dialog")?.querySelector('input[name="unitAmount"]');
      var mainInput = document.querySelector(`input[name="unitAmount-${target.dataset.unitType || JSON.parse(target.dataset.payload || '{}').type}"]`);
      if (dlgInput) amt = Number(dlgInput.value || 1);
      else if (mainInput) amt = Number(mainInput.value || 1);
      if (!amt || amt < 1) return true;
      await G.fn.command(target.dataset.action, { type: target.dataset.unitType || JSON.parse(target.dataset.payload || '{}').type, amount: amt });
      return true;
    }
    if (target.dataset.toggle) {
      var content = document.getElementById(`toggle-${target.dataset.toggle}`);
      if (content) {
        content.classList.toggle("hidden");
        var btn = target;
        btn.textContent = content.classList.contains("hidden") ? "^" : "?";
      }
      return true;
    }
    if (target.dataset.action === "openCitizenDialog") {
      var citizenId = target.dataset.citizenId;
      var popSys = window.PopulationSystem;
      var citizenSys = window.CitizenDialogSystem;
      if (!citizenSys || !popSys) {
        alert("Citizen systems not available.");
        return true;
      }
      var citizen = popSys.citizens?.get(citizenId);
      if (!citizen) {
        alert("Citizen not found.");
        return true;
      }
      var nation = S.state.nation;
      var conv = citizenSys.generateConversation(citizen, nation);
      var dlgContent = document.getElementById("citizen-dialog-content");
      if (dlgContent) {
        dlgContent.innerHTML = `
          <div class="dialog-ruler">Ruler asks: ${esc(conv.rulerQuestion)}</div>
          <div class="dialog-citizen">${esc(citizen.name)} answers: ${esc(conv.citizenAnswer)}</div>
          <div class="dialog-reason">${esc(conv.fullDialog)}</div>
        `;
      }
      return true;
    }
    return false;
  });

  G.on("input", async (event, target, G) => {
    if (target.classList && target.classList.contains('dev-qty')) {
      G.fn.handleDevQtyInput(target);
      return true;
    }
    if (target.closest && (target.closest(".unit-form") || target.closest("#panel-units"))) {
      G.fn.updateUnitButtons();
      // Fall through (return false): the old input listener continued to
      // updateCharacterCounts()/updateDynamicForms() after this branch.
      return false;
    }
    return false;
  });

  G.on("dialogSubmit", async (event, target, G) => {
    var f = target;
    if (f.dataset.command === "policy") {
      var fd = new FormData(f);
      await G.fn.command("policy", { policy: fd.get("policy"), value: fd.get("value") });
      return true;
    }
    if (f.dataset.command === "allianceCreate" || f.dataset.command === "allianceEditSettings") {
      await G.fn.command(f.dataset.command, G.fn.formData(f));
      var dlg = document.getElementById("nation-dialog");
      if (dlg.open) dlg.close();
      return true;
    }
    return false;
  });
})();
