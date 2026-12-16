"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var DT = G.devTrade;

  // -- Development inline buy/sell helpers ----------------------------------
  function clampDevQty(raw) {
    var n = parseInt(String(raw), 10);
    if (!Number.isFinite(n)) return 1;
    return Math.max(1, Math.min(1000, n));
  }

  var DEV_SELL_RATES = { land: 0.50, infra: 0.33, tech: 0.75 };

  function isSellable(kind, qty, st) {
    if (!st || !st.nation) return false;
    var n = st.nation;
    if (kind === 'land') {
      var terr = st.territories || {};
      var myId = n.id;
      var owned = Object.values(terr).filter(function(id) { return id === myId; }).length;
      var floor = Math.max(n.startingLand || 0, owned * 100);
      return qty > 0 && qty <= Math.max(0, n.land - floor);
    }
    if (kind === 'infra') return qty > 0 && qty <= (n.infra || 0);
    if (kind === 'tech')  return qty > 0 && qty <= (n.tech  || 0);
    return false;
  }

  function showDevError(card, message) {
    if (!card) return;
    var existing = card.querySelector('.dev-error');
    if (existing) existing.remove();
    var el = document.createElement('div');
    el.className = 'dev-error';
    el.textContent = message;
    card.appendChild(el);
    setTimeout(function() { if (el.parentNode) el.remove(); }, 4500);
  }

  var _devDebounceTimers = {};
  function handleDevQtyInput(input) {
    var kind = input.dataset.kind;
    if (!kind || !['land','infra','tech'].includes(kind)) return;
    var card = input.closest('.dev-card');
    if (!card) return;
    var qty = clampDevQty(input.value);
    var dev = S.state ? (S.state.development || {}) : {};
    var costPerLevel = (dev[kind] || 0);

    // -- Instant rough estimate --
    var roughCost   = costPerLevel * qty;
    var roughRefund = Math.floor((DEV_SELL_RATES[kind] || 0) * costPerLevel * qty);

    var totalEl   = card.querySelector('[data-dev-total="'  + kind + '"]');
    var refundEl  = card.querySelector('[data-dev-refund="' + kind + '"]');
    var buyBtn    = card.querySelector('[data-action="developBuy"][data-kind="'  + kind + '"]');
    var sellBtn   = card.querySelector('[data-action="developSell"][data-kind="' + kind + '"]');
    var rateLabel = { land: '50%', infra: '33%', tech: '75%' }[kind] || '';

    var moneyOk = S.state && S.state.nation && S.state.nation.money >= roughCost;
    if (totalEl)  totalEl.textContent  = '$' + roughCost.toLocaleString(undefined, { maximumFractionDigits: 2 });
    if (refundEl) refundEl.textContent = '$' + roughRefund.toLocaleString(undefined, { maximumFractionDigits: 2 }) + '�back�(' + rateLabel + ')';
    if (buyBtn)   buyBtn.disabled  = !moneyOk || roughCost <= 0;
    if (sellBtn)  sellBtn.disabled = !isSellable(kind, qty, S.state);

    // -- Debounced server quote (200 ms) --
    clearTimeout(_devDebounceTimers[kind]);
    _devDebounceTimers[kind] = setTimeout(async function() {
      if (!S.state) return;
      try {
        var buyQ = await G.fn.api('/api/quote', { action: 'develop',     data: { kind: kind, amount: qty } });
        if (buyQ && buyQ.cost && totalEl)  {
          var exact = Math.abs(buyQ.cost.money || roughCost);
          totalEl.textContent = '$' + exact.toLocaleString(undefined, { maximumFractionDigits: 2 });
          if (buyBtn) buyBtn.disabled = !S.state.nation || S.state.nation.money < exact;
        }
      } catch(_) {}
      try {
        var sellQ = await G.fn.api('/api/quote', { action: 'developSell', data: { kind: kind, amount: qty } });
        if (sellQ && sellQ.cost && refundEl) {
          var exactR = Math.abs(sellQ.cost.money || roughRefund);
          refundEl.textContent = '$' + exactR.toLocaleString(undefined, { maximumFractionDigits: 2 }) + '�back�(' + rateLabel + ')';
        }
        if (sellBtn) sellBtn.disabled = !isSellable(kind, qty, S.state) || (sellQ && !sellQ.canAct);
      } catch(_) {}
    }, 200);
  }

  DT.clampDevQty = clampDevQty;
  DT.DEV_SELL_RATES = DEV_SELL_RATES;
  DT.isSellable = isSellable;
  DT.showDevError = showDevError;
  DT.handleDevQtyInput = handleDevQtyInput;
})();
