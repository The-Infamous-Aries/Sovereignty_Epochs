"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var esc = G.helpers.esc;

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "settingsToggle") {
      var payload = JSON.parse(target.dataset.payload || '{}');
      payload.value = target.checked;
      await G.fn.command("settings", payload);
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "settingsTheme") {
      var themePayload = JSON.parse(target.dataset.payload || '{}');
      document.documentElement.dataset.theme = G.fn.resolveDisplayTheme(themePayload.value, S.state);
      await G.fn.command("settings", themePayload);
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "settingsEliteUpsell") {
      var upsellPayload = JSON.parse(target.dataset.payload || '{}');
      var upsellBar = document.getElementById("settings-elite-upsell");
      if (!upsellBar) {
        upsellBar = document.createElement("div");
        upsellBar.id = "settings-elite-upsell";
        upsellBar.style.cssText = "position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:3000;display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:center;background:var(--popup-bg);border:2px solid var(--accent-color);border-radius:var(--radius-md);box-shadow:var(--shadow-xl);color:var(--text-primary);padding:12px 16px;max-width:min(92vw,560px);font-size:0.85rem;";
        document.body.appendChild(upsellBar);
      }
      upsellBar.innerHTML = "<span>🔒 <strong>" + esc(upsellPayload.label || "This theme") + "</strong> is an Elite theme.</span>" +
        "<button type=\"button\" class=\"btn btn-primary\" onclick=\"window.openEliteMarket&&window.openEliteMarket()\">Get Elite</button>" +
        "<button type=\"button\" class=\"btn btn-secondary\" onclick=\"document.getElementById('settings-elite-upsell').remove()\">Not now</button>";
      upsellBar.style.display = "flex";
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "settingsColor") {
      var colorPayload = JSON.parse(target.dataset.payload || '{}');
      var rootEl = document.documentElement;
      if (colorPayload.key === "nameColor") rootEl.style.setProperty("--name-color", colorPayload.value);
      if (colorPayload.key === "nameColorAccent") rootEl.style.setProperty("--name-color-accent", colorPayload.value);
      await G.fn.command("settings", colorPayload);
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "marketCheckout") {
      var mcPayload = JSON.parse(target.dataset.payload || '{}');
      try {
        var mcResult = await G.fn.api('/api/market/checkout', mcPayload);
        if (mcResult && mcResult.url) {
          window.open(mcResult.url, '_blank');
        } else {
          G.fn.notice('Checkout session created. Check the new tab.', false);
        }
      } catch (err) {
        G.fn.notice('Checkout failed: ' + (err.message || 'Unknown error'), true);
      }
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "marketCancelSub") {
      var mcsPayload = JSON.parse(target.dataset.payload || '{}');
      try {
        await G.fn.api('/api/market/cancel-sub', mcsPayload);
        G.fn.notice('Subscription cancellation requested. It remains active until the billing period ends.');
        try { G.fn.receive(await G.fn.api('/api/state')); } catch(e) {}
      } catch (err) {
        G.fn.notice('Cancel failed: ' + (err.message || 'Unknown error'), true);
      }
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "openMarketSpendConfirm") {
      var spendActionId = target.dataset.actionId || '';
      var spendCard = target.closest('.market-spend-card');
      var choice = null;
      if (spendCard) {
        var resourceSel = spendCard.querySelector('.market-resource-select');
        if (resourceSel) choice = resourceSel.value || null;
        var nameInputs = spendCard.querySelectorAll('input[type="text"]');
        if (nameInputs.length >= 2) {
          // name change action � open name-change modal instead
          var dlg = document.getElementById('nation-dialog');
          if (dlg && window.MarketModals) {
            dlg.innerHTML = window.MarketModals.nameChangeModal(S.state);
            if (!dlg.open) dlg.showModal();
          }
          return true;
        }
      }
      var dlg = document.getElementById('nation-dialog');
      if (dlg && window.MarketModals) {
        dlg.innerHTML = window.MarketModals.tokenSpendConfirm(S.state, spendActionId, choice);
        if (!dlg.open) dlg.showModal();
      }
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "submitNameChange") {
      var dlg = document.getElementById('nation-dialog');
      var nationNameEl = dlg && dlg.querySelector('#nc-nation-name');
      var rulerNameEl  = dlg && dlg.querySelector('#nc-ruler-name');
      var nationErr = dlg && dlg.querySelector('#nc-nation-err');
      var rulerErr  = dlg && dlg.querySelector('#nc-ruler-err');
      var valid = true;
      var nationName = nationNameEl ? nationNameEl.value.trim() : '';
      var rulerName  = rulerNameEl  ? rulerNameEl.value.trim()  : '';
      if (nationErr) nationErr.textContent = '';
      if (rulerErr)  rulerErr.textContent  = '';
      if (!nationName || nationName.length < 3 || nationName.length > 60) {
        if (nationErr) nationErr.textContent = 'Nation name must be 3�60 characters.';
        valid = false;
      }
      if (!rulerName || rulerName.length < 3 || rulerName.length > 60) {
        if (rulerErr) rulerErr.textContent = 'Ruler name must be 3�60 characters.';
        valid = false;
      }
      if (!valid) return true;
      if (dlg && dlg.open) dlg.close();
      await G.fn.command('tokenSpend', { actionId: 'changeName', choice: null, name: nationName, leader: rulerName });
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "saveCosmeticFont") {
      var fontPanel = document.querySelector('.market-tab-body');
      var fontSel = fontPanel && fontPanel.querySelector('select[name="nameFont"]');
      if (fontSel) {
        await G.fn.command('setCosmetics', { nameFont: fontSel.value });
      }
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "saveCosmeticColors") {
      var colPanel = document.querySelector('.market-tab-body');
      var nameColorEl = colPanel && colPanel.querySelector('input[name="nameColor"]');
      var chatColorEl = colPanel && colPanel.querySelector('input[name="chatColor"]');
      await G.fn.command('setCosmetics', {
        nameColor: nameColorEl ? nameColorEl.value : undefined,
        chatColor: chatColorEl ? chatColorEl.value : undefined,
      });
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    var themePickEl = target.closest && target.closest("[data-theme-pick]");
    if (themePickEl && !themePickEl.disabled) {
      document.querySelectorAll("[data-theme-pick]").forEach(function(b) {
        b.classList.toggle("selected", b === themePickEl);
      });
      var pickHidden = document.querySelector('input[name="eliteThemePicked"]');
      if (pickHidden) pickHidden.value = themePickEl.dataset.themePick;
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "saveCosmeticTheme") {
      var themePanel = document.querySelector('.market-tab-body');
      var pickHidden2 = themePanel && themePanel.querySelector('input[name="eliteThemePicked"]');
      var themeSel = themePanel && themePanel.querySelector('select[name="eliteTheme"]');
      var themeKey = (pickHidden2 && pickHidden2.value) || (themeSel && themeSel.value);
      if (themeKey) {
        await G.fn.command('setCosmetics', { theme: themeKey });
      }
      return true;
    }
    return false;
  });

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "dragInventoryItem") {
      var dragPayload = JSON.parse(target.dataset.payload || '{}');
      var dragCategory = dragPayload.category;
      var fromIndex = dragPayload.fromIndex;
      var toIndex = dragPayload.toIndex;
      var dragPlayer = S.state && S.state.player;
      if (dragPlayer && dragCategory && Number.isInteger(fromIndex) && Number.isInteger(toIndex)) {
        var layoutNow = dragPlayer.settings && dragPlayer.settings.inventoryLayout ? dragPlayer.settings.inventoryLayout : {};
        var existingOrder = (layoutNow.categoryOrder && layoutNow.categoryOrder[dragCategory]) || [];
        var inventoryNow = Array.isArray(dragPlayer.inventory) ? dragPlayer.inventory : Object.values(dragPlayer.inventory || {});
        var categoryItemIds = inventoryNow.filter(function (item) { return (item.category || "Other") === dragCategory; }).map(function (item) { return item.id; });
        var mergedOrder = existingOrder.filter(function (id) { return categoryItemIds.includes(id); });
        categoryItemIds.forEach(function (id) { if (!mergedOrder.includes(id)) mergedOrder.push(id); });
        if (fromIndex >= 0 && fromIndex < mergedOrder.length) {
          var movedId = mergedOrder.splice(fromIndex, 1)[0];
          mergedOrder.splice(Math.max(0, Math.min(toIndex, mergedOrder.length)), 0, movedId);
          var newOrders = Object.assign({}, layoutNow.categoryOrder || {});
          newOrders[dragCategory] = mergedOrder;
          await G.fn.command("settings", { group: "inventory", key: "categoryOrder", value: newOrders });
        }
      }
      return true;
    }
    return false;
  });

  G.on("inputAsync", async (event, target, G) => {
    if (target.dataset.action === "settingsRange") {
      var payload = JSON.parse(target.dataset.payload || '{}');
      payload.value = Number(target.value);
      var rangeOut = document.getElementById("settings-music-volume-value");
      if (rangeOut) rangeOut.textContent = payload.value + "%";
      await G.fn.command("settings", payload);
      return true;
    } else if (target.dataset.action === "settingsText") {
      clearTimeout(target._settingsDebounce);
      target._settingsDebounce = setTimeout(async () => {
        var payload = JSON.parse(target.dataset.payload || '{}');
        payload.value = target.value;
        await G.fn.command("settings", payload);
      }, 500);
      return true;
    }
    return false;
  });

  G.on("changeAsync", async (event, target, G) => {
    if (target.dataset.action === "settingsSelect") {
      var payload = JSON.parse(target.dataset.payload || '{}');
      payload.value = target.value;
      await G.fn.command("settings", payload);
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (
      event.target.form?.getAttribute("id") === "motion-form" &&
      event.target.name === "type"
    ) {
      G.fn.motionFields();
      G.fn.updateDynamicForms();
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (event.target.matches(".market-file-input[data-upload-type]")) {
      var uploadType = event.target.dataset.uploadType;
      var uploadFile = event.target.files && event.target.files[0];
      var uploadErrEl = document.getElementById('upload-err-' + (uploadType.replace('unit-', '')));
      if (!uploadFile) return true;
      var allowed = ['image/png', 'image/jpeg', 'image/gif'];
      if (!allowed.includes(uploadFile.type)) {
        if (uploadErrEl) uploadErrEl.textContent = 'Only PNG, JPG, or GIF files are accepted.';
        return true;
      }
      if (uploadFile.size > 5 * 1024 * 1024) {
        if (uploadErrEl) uploadErrEl.textContent = 'File exceeds 5 MB limit.';
        return true;
      }
      if (uploadErrEl) uploadErrEl.textContent = '';
      var uploadReader = new FileReader();
      uploadReader.onload = async function() {
        try {
          await G.fn.api('/api/market/upload', { iconType: uploadType, dataUrl: uploadReader.result });
          G.fn.notice('Upload saved.');
          try { G.fn.receive(await G.fn.api('/api/state')); } catch(e) {}
        } catch(uploadErr) {
          if (uploadErrEl) uploadErrEl.textContent = uploadErr.message || 'Upload failed.';
          else G.fn.notice('Upload failed: ' + (uploadErr.message || 'Unknown error'), true);
        }
      };
      uploadReader.readAsDataURL(uploadFile);
      return true;
    }
    return false;
  });
})();
