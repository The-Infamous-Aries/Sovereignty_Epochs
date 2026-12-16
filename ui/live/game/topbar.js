"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var TB = G.topbar;
  var Assets = window.EmpiresAssets;
  var esc = G.helpers.esc, human = G.helpers.human, renderEliteName = G.helpers.renderEliteName, compact = G.helpers.compact;

  /* --------------------------------------------------------------------
     USER BAR � population, currency, account (wired to server state)
     ------------------------------------------------------------------- */

  // ── Top bar constants ──
  var UB_CURRENCY_DEF = {
    epoch:    { name: 'Epoch'     },
    imperium: { name: 'Imperium'  },
    accord:   { name: 'Accord'    },
    tally:    { name: 'Tally'     },
    aegis:    { name: 'Aegis'     },
    demesne:  { name: 'Demesne'   },
  };
  var UB_FOOD_TYPES  = ['burger','cake','cookie','donut','hotdog','pizza','ramen','salad','steak','sushi','taco'];
  var UB_WATER_TYPES = ['beer','coffee','energy-drink','juice','liquor','milk','milkshake','smoothie','soda','water','wine'];
  var UB_KEY_COLORS  = { 'key-1':'BRONZE', 'key-2':'GREY', 'key-3':'SILVER', 'key-4':'GOLD', 'key-5':'GOLD' };
  var _ubInited = false;

  function updateUserBar() {
    var n = S.state.nation;
    var p = S.state.player;

    // ── Init once: dropdown toggle handlers ──────────────────────────────
    if (!_ubInited) {
      _ubInited = true;
      document.addEventListener('click', function(e) {
        if (!e.target.closest('.ub-slot--toggle')) {
          document.querySelectorAll('.ub-dropdown.open').forEach(function(d) {
            d.classList.remove('open');
            var s = d.closest('.ub-slot--toggle');
            if (s) s.classList.remove('open');
          });
        }
      });
      ['ub-currency','ub-food','ub-water','ub-keys','ub-chests'].forEach(function(slotId) {
        var slot = document.getElementById(slotId);
        if (!slot) return;
        var drop = slot.querySelector('.ub-dropdown');
        if (!drop) return;
        slot.addEventListener('click', function(e) {
          e.stopPropagation();
          var isOpen = drop.classList.contains('open');
          document.querySelectorAll('.ub-dropdown.open').forEach(function(d) {
            d.classList.remove('open');
            var s = d.closest('.ub-slot--toggle');
            if (s) s.classList.remove('open');
          });
          if (!isOpen) {
            drop.classList.add('open');
            slot.classList.add('open');
          }
        });
      });
    }

    var factionHex = S.catalog?.colors?.[n.factionKey]?.hex || '';

    // ── Notification badge from state ────────────────────────────────────────
    var stateNotifications = S.state.notifications || [];
    var unreadCount = stateNotifications.filter(function(n) { return !n.read; }).length;
    var badge = document.getElementById('ub-bell-badge');
    if (badge) {
      badge.textContent = unreadCount;
      badge.style.display = unreadCount > 0 ? 'inline-flex' : 'none';
    }

    // ── Slot 1: Nation flag + name ────────────────────────────────────────
    var flagCanvas = document.getElementById('ub-flag');
    if (flagCanvas) {
      var ctx = flagCanvas.getContext('2d');
      if (n.flag && window.FlagDisplay) {
        if (!flagCanvas._fd) {
          flagCanvas._fd = new FlagDisplay(null, { width: 24, height: 16, canvas: flagCanvas });
        }
        flagCanvas._fd.updateFlag(n.flag);
      } else {
        ctx.clearRect(0, 0, 24, 16);
        ctx.fillStyle = factionHex || '#1e293b';
        ctx.fillRect(0, 0, 24, 16);
      }
    }
    var nationNameEl = document.getElementById('ub-nation-name');
    if (nationNameEl) nationNameEl.innerHTML = renderEliteName(n.name || '', S.state.nation.id, S.state.nations);

    // ── Slot 2: Ruler name (faction color) + XP bar ──────────────────────
    var rulerNameEl = document.getElementById('ub-ruler-name');
    if (rulerNameEl) {
      rulerNameEl.innerHTML = renderEliteName(n.leader || '', S.state.nation.id, S.state.nations);
      rulerNameEl.style.color = factionHex;
    }
    var xpFill = document.getElementById('ub-xp-fill');
    if (xpFill) {
      var xpPct = p.experienceToNext > 0
        ? Math.min(100, Math.max(0, (p.experience / p.experienceToNext) * 100))
        : 0;
      xpFill.style.width      = xpPct + '%';
      xpFill.style.background = factionHex || 'var(--gold)';
    }

    // ── Slot 3: Population ───────────────────────────────────────────────
    var popEl = document.getElementById('ub-pop-val');
    if (popEl) popEl.textContent = compact(n.population);

    // ── Slot 4: Currency type rate (colored by movement from base 100) ───
    var currencyKey = n.currency || 'epoch';
    var rates       = S.state.worldBank?.currencyRates || {};
    var nationRate  = rates[currencyKey] ?? 100;
    var currIcon    = document.getElementById('ub-currency-icon');
    var currVal     = document.getElementById('ub-currency-val');
    if (currIcon) {
      currIcon.src = Assets.icon('Currency', currencyKey) || '';
      currIcon.alt = (UB_CURRENCY_DEF[currencyKey] || {}).name || currencyKey;
    }
    if (currVal) {
      currVal.textContent = nationRate;
      currVal.className   = 'ub-val ' + (nationRate > 100 ? 'ub-val--above' : nationRate < 100 ? 'ub-val--below' : 'ub-val--base');
    }
    var currDrop = document.getElementById('ub-currency-drop');
    if (currDrop) {
      var currRows = '<div class="ub-drop-header">Currency Rates</div>';
      ['epoch','imperium','accord','tally','aegis','demesne'].forEach(function(k) {
        var r    = rates[k] ?? 100;
        var cls  = r > 100 ? 'ub-val--above' : r < 100 ? 'ub-val--below' : 'ub-val--base';
        var best = k === currencyKey ? ' ub-drow--best' : '';
        var star = k === currencyKey ? ' \u2605' : '';
        currRows += '<div class="ub-drow' + best + '">'
          + '<img src="' + esc(Assets.icon('Currency', k) || '') + '" alt="' + esc(k) + '">'
          + '<span class="ub-drow-label">' + esc(((UB_CURRENCY_DEF[k] || {}).name || k) + star) + '</span>'
          + '<span class="ub-drow-val ' + cls + '">' + r + '</span>'
          + '</div>';
      });
      currDrop.innerHTML = currRows;
    }

    // ── Slot 5: Total money ──────────────────────────────────────────────
    var moneyIcon = document.getElementById('ub-money-icon');
    var moneyVal  = document.getElementById('ub-money-val');
    if (moneyIcon) {
      moneyIcon.src = Assets.icon('Currency', currencyKey) || '';
      moneyIcon.alt = (UB_CURRENCY_DEF[currencyKey] || {}).name || currencyKey;
    }
    if (moneyVal) moneyVal.textContent = compact(n.money ?? 0);

    // ── Slot 6: Food (most-held type drives icon) ────────────────────────
    var foodCounts  = n.resources?.foodTypes || {};
    var totalFood   = n.resources?.food ?? 0;
    var bestFoodKey = UB_FOOD_TYPES.reduce(function(best, k) {
      return (foodCounts[k] || 0) > (foodCounts[best] || 0) ? k : best;
    }, (n.customImages && n.customImages.nationalFood && n.customImages.nationalFood.type) || 'pizza');
    var foodIcon = document.getElementById('ub-food-icon');
    var foodVal  = document.getElementById('ub-food-val');
    if (foodIcon) { foodIcon.src = Assets.icon('Food', bestFoodKey) || ''; foodIcon.alt = bestFoodKey; }
    if (foodVal)  foodVal.textContent = compact(totalFood);
    var foodDrop = document.getElementById('ub-food-drop');
    if (foodDrop) {
      var foodRows = '<div class="ub-drop-header">Food Inventory</div>';
      UB_FOOD_TYPES.forEach(function(k) {
        var cnt  = foodCounts[k] || 0;
        var best = (k === bestFoodKey && cnt > 0) ? ' ub-drow--best' : '';
        var dim  = cnt === 0 ? ' ub-val--dim' : '';
        foodRows += '<div class="ub-drow' + best + '">'
          + '<img src="' + esc(Assets.icon('Food', k) || '') + '" alt="' + esc(k) + '">'
          + '<span class="ub-drow-label">' + esc(human(k)) + (best ? ' \u2605' : '') + '</span>'
          + '<span class="ub-drow-val' + dim + '">' + compact(cnt) + '</span>'
          + '</div>';
      });
      foodDrop.innerHTML = foodRows;
    }

    // ── Slot 7: Water (most-held type drives icon) ───────────────────────
    var waterCounts  = n.resources?.waterTypes || {};
    var totalWater   = n.resources?.water ?? 0;
    var bestWaterKey = UB_WATER_TYPES.reduce(function(best, k) {
      return (waterCounts[k] || 0) > (waterCounts[best] || 0) ? k : best;
    }, (n.customImages && n.customImages.nationalWater && n.customImages.nationalWater.type) || 'water');
    var waterIcon = document.getElementById('ub-water-icon');
    var waterVal  = document.getElementById('ub-water-val');
    if (waterIcon) { waterIcon.src = Assets.icon('Water', bestWaterKey) || ''; waterIcon.alt = bestWaterKey; }
    if (waterVal)  waterVal.textContent = compact(totalWater);
    var waterDrop = document.getElementById('ub-water-drop');
    if (waterDrop) {
      var waterRows = '<div class="ub-drop-header">Water Inventory</div>';
      UB_WATER_TYPES.forEach(function(k) {
        var cnt  = waterCounts[k] || 0;
        var best = (k === bestWaterKey && cnt > 0) ? ' ub-drow--best' : '';
        var dim  = cnt === 0 ? ' ub-val--dim' : '';
        waterRows += '<div class="ub-drow' + best + '">'
          + '<img src="' + esc(Assets.icon('Water', k) || '') + '" alt="' + esc(k) + '">'
          + '<span class="ub-drow-label">' + esc(human(k)) + (best ? ' \u2605' : '') + '</span>'
          + '<span class="ub-drow-val' + dim + '">' + compact(cnt) + '</span>'
          + '</div>';
      });
      waterDrop.innerHTML = waterRows;
    }

    // ── Slot 8: Keys (most-held drives animated slot icon) ───────────────
    var keyData      = n.equipment && n.equipment.keys ? n.equipment.keys : {};
    var totalKeys    = Object.values(keyData).reduce(function(a,b){return a+b;},0);
    var bestGameKey  = ['key1','key2','key3','key4','key5'].reduce(function(best, k) {
      return (keyData[k] || 0) > (keyData[best] || 0) ? k : best;
    }, 'key1');
    var bestAssetId  = bestGameKey.replace('key', 'key-');
    var bestKeyColor = UB_KEY_COLORS[bestAssetId] || 'GOLD';
    var keySlotImg   = document.getElementById('ub-key-icon');
    if (keySlotImg) {
      keySlotImg.dataset.keyId    = bestAssetId;
      keySlotImg.dataset.keyColor = bestKeyColor;
      keySlotImg.dataset.keyIndex = '0';
      var kf0 = Assets.keys(bestAssetId, bestKeyColor);
      if (kf0) keySlotImg.src = kf0;
    }
    var keysVal = document.getElementById('ub-keys-val');
    if (keysVal) keysVal.textContent = compact(totalKeys);

    var KEY_DEFS = [
      { gameKey: 'key1', assetId: 'key-1', color: 'BRONZE', name: 'Frontier Key'  },
      { gameKey: 'key2', assetId: 'key-2', color: 'GREY',   name: 'Kingdom Key'   },
      { gameKey: 'key3', assetId: 'key-3', color: 'SILVER', name: 'Empire Key'    },
      { gameKey: 'key4', assetId: 'key-4', color: 'GOLD',   name: 'Sovereign Key' },
      { gameKey: 'key5', assetId: 'key-5', color: 'GOLD',   name: 'Skeleton Key'  },
    ];
    var keysDrop = document.getElementById('ub-keys-drop');
    if (keysDrop) {
      var keyRows = '<div class="ub-drop-header">Key Inventory</div>';
      KEY_DEFS.forEach(function(kd) {
        var cnt    = keyData[kd.gameKey] || 0;
        var isBest = kd.gameKey === bestGameKey && cnt > 0;
        var frame0 = Assets.keys(kd.assetId, kd.color) || '';
        var dim    = cnt === 0 ? ' ub-val--dim' : '';
        keyRows += '<div class="ub-drow' + (isBest ? ' ub-drow--best' : '') + '">'
          + '<img class="ub-drow-key key-anim" src="' + esc(frame0) + '" alt="' + esc(kd.name) + '"'
          + ' data-key-id="' + esc(kd.assetId) + '" data-key-color="' + esc(kd.color) + '" data-key-index="0">'
          + '<span class="ub-drow-label">' + esc(kd.name) + (isBest ? ' \u2605' : '') + '</span>'
          + '<span class="ub-drow-val' + dim + '">' + compact(cnt) + '</span>'
          + '</div>';
      });
      keysDrop.innerHTML = keyRows;
    }

    // ── Slot 9: Chests (most-held drives icon) ────────────────────────────
    var chestData   = n.equipment && n.equipment.chests ? n.equipment.chests : {};
    var totalChests = Object.values(chestData).reduce(function(a,b){return a+b;},0);
    var CHEST_DEFS  = [
      { key: 'chest1', name: 'Frontier Cache'    },
      { key: 'chest2', name: 'Kingdom Vault'      },
      { key: 'chest3', name: 'Empire Chest'       },
      { key: 'chest4', name: 'Sovereign Treasury' },
    ];
    var bestChestKey = CHEST_DEFS.map(function(c){return c.key;}).reduce(function(best,k){
      return (chestData[k] || 0) > (chestData[best] || 0) ? k : best;
    }, 'chest1');
    var chestSlotImg = document.getElementById('ub-chest-icon');
    if (chestSlotImg) {
      chestSlotImg.src = 'assets/images/Equipment/' + bestChestKey + '.png';
      chestSlotImg.alt = bestChestKey;
    }
    var chestsVal = document.getElementById('ub-chests-val');
    if (chestsVal) chestsVal.textContent = compact(totalChests);
    var chestsDrop = document.getElementById('ub-chests-drop');
    if (chestsDrop) {
      var chestRows = '<div class="ub-drop-header">Chest Inventory</div>';
      CHEST_DEFS.forEach(function(cd) {
        var cnt    = chestData[cd.key] || 0;
        var isBest = cd.key === bestChestKey && cnt > 0;
        var dim    = cnt === 0 ? ' ub-val--dim' : '';
        chestRows += '<div class="ub-drow' + (isBest ? ' ub-drow--best' : '') + '">'
          + '<img src="assets/images/Equipment/' + esc(cd.key) + '.png" alt="' + esc(cd.name) + '">'
          + '<span class="ub-drow-label">' + esc(cd.name) + (isBest ? ' \u2605' : '') + '</span>'
          + '<span class="ub-drow-val' + dim + '">' + compact(cnt) + '</span>'
          + '</div>';
      });
      chestsDrop.innerHTML = chestRows;
    }

    // ── Faction-color left border on active tab ──────────────────────────
    var fHexTab = S.catalog?.colors?.[n.factionKey]?.hex || '';
    document.querySelectorAll('.tab-btn').forEach(function(btn) {
      btn.style.borderLeftColor = btn.classList.contains('active') && fHexTab ? fHexTab : '';
    });

    // ── Tutorial button label ──────────────────────────────────────────────
    var tutBtn = document.getElementById('ub-tutorial-btn');
    if (tutBtn) {
      var label = 'Tutorial: ' + human(S.currentTab || 'nation');
      tutBtn.setAttribute('aria-label', label);
      tutBtn.setAttribute('title', label);
    }

      // ── Admin tab visibility ─────────────────────────────────────────────
      var isAdminMod = (n?.adminLevel >= 1 && n?.adminLevel <= 4)
                    || n?.isAdmin === true || n?.role === 'admin' || n?.role === 'moderator'
                    || p?.isAdmin === true || p?.role === 'admin' || p?.role === 'moderator';
      var adminBtn = document.querySelector('.tab-btn[data-tab="admin"]');
      if (adminBtn) adminBtn.style.display = isAdminMod ? 'flex' : 'none';
    }
    TB.updateUserBar = updateUserBar; TB.UB_CURRENCY_DEF = UB_CURRENCY_DEF; TB.UB_FOOD_TYPES = UB_FOOD_TYPES; TB.UB_WATER_TYPES = UB_WATER_TYPES; TB.UB_KEY_COLORS = UB_KEY_COLORS;
  
    // ── Notifications ──────────────────────────────────────────────────────
    function formatNotificationTime(timestamp) {
      var now = Date.now();
      var diff = now - timestamp;
      var mins = Math.floor(diff / 60000);
      var hours = Math.floor(diff / 3600000);
      var days = Math.floor(diff / 86400000);
      if (mins < 1) return 'just now';
      if (mins < 60) return mins + 'm ago';
      if (hours < 24) return hours + 'h ago';
      if (days < 7) return days + 'd ago';
      var date = new Date(timestamp);
      return date.toLocaleDateString();
    }
    
    function getNotificationIcon(type) {
      var icons = {
        warDeclared: '⚔️',
        warRoundEnd: '🏴',
        warEnded: '🏁',
        treatyProposed: '📜',
        treatyDecided: '✍️',
        aidReceived: '🎁',
        aidDecided: '📦',
        situationSpawned: '⚠️',
        situationResolved: '✅',
        researchCompleted: '🔬',
        electionEvent: '🗳️',
        allianceEvent: '🤝',
        messageReceived: '💬',
      };
      return icons[type] || '📌';
    }
    
    function renderNotificationsDropdown(notifications) {
      var drop = document.getElementById('ub-notifications-drop');
      var badge = document.getElementById('ub-bell-badge');
      if (!drop) return;
      
      var unreadCount = notifications.filter(function(n) { return !n.read; }).length;
      if (badge) {
        badge.textContent = unreadCount;
        badge.style.display = unreadCount > 0 ? 'inline-flex' : 'none';
      }
      
      if (!notifications.length) {
        drop.innerHTML = '<div class="ub-drop-header">Notifications</div><div class="ub-drow ub-drow--empty">No notifications yet</div>';
        return;
      }
      
      var rows = '<div class="ub-drop-header">Notifications <span class="ub-badge">' + unreadCount + '</span></div>';
      notifications.forEach(function(n) {
        var icon = getNotificationIcon(n.type);
        var time = formatNotificationTime(n.createdAt);
        var readClass = n.read ? '' : ' ub-drow--unread';
        var entityAttr = n.entityType && n.entityId ? ' data-entity-type="' + esc(n.entityType) + '" data-entity-id="' + esc(n.entityId) + '"' : '';
        var notificationIdAttr = n.id ? ' data-notification-id="' + esc(n.id) + '"' : '';
        rows += '<div class="ub-drow' + readClass + '"' + entityAttr + notificationIdAttr + ' role="menuitem" tabindex="0">'
          + '<span class="ub-drow-icon">' + icon + '</span>'
          + '<div class="ub-drow-content">'
          + '<span class="ub-drow-title">' + esc(n.title) + '</span>'
          + '<span class="ub-drow-body">' + esc(n.body) + '</span>'
          + '<span class="ub-drow-time">' + time + '</span>'
          + '</div>'
          + '</div>';
      });
      drop.innerHTML = rows;
    }
    
    function initNotifications() {
      var bellSlot = document.getElementById('ub-notifications');
      var bellBtn = document.getElementById('ub-bell-btn');
      var drop = document.getElementById('ub-notifications-drop');
      if (!bellSlot || !bellBtn || !drop) return;
      
      // Toggle dropdown on bell click
      bellSlot.addEventListener('click', function(e) {
        e.stopPropagation();
        var isOpen = drop.classList.contains('open');
        document.querySelectorAll('.ub-dropdown.open').forEach(function(d) {
          d.classList.remove('open');
          var s = d.closest('.ub-slot--toggle');
          if (s) s.classList.remove('open');
        });
        if (!isOpen) {
          drop.classList.add('open');
          bellSlot.classList.add('open');
          bellBtn.setAttribute('aria-expanded', 'true');
          // Fetch notifications when opening
          fetch('/api/notifications?limit=50')
            .then(function(r) { return r.json(); })
            .then(function(data) {
              renderNotificationsDropdown(data.notifications || []);
            })
            .catch(function() {
              drop.innerHTML = '<div class="ub-drop-header">Notifications</div><div class="ub-drow ub-drow--empty">Failed to load</div>';
            });
        } else {
          bellBtn.setAttribute('aria-expanded', 'false');
        }
      });
      
      // Close on outside click is handled by the global click listener in updateUserBar
    }
    
    TB.renderNotificationsDropdown = renderNotificationsDropdown;
    TB.initNotifications = initNotifications;
  })();
