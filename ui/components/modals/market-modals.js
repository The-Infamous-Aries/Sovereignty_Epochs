"use strict";
/**
 * Market Modals - Confirmation and name-change dialogs for the Market tab
 * Sovereignty Epochs
 *
 * Exports: window.MarketModals
 *   .tokenSpendConfirm(state, actionId, choice) -> HTML string
 *   .nameChangeModal(state) -> HTML string
 */

(function () {

var esc = function(value) {
  return String(value == null ? "" : value).replace(/[&<>"']/g, function(c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
  });
};

var ACTION_LABELS = {
  resetGovReligionCooldown: "Remove Gov/Religion Cooldown",
  resetWonderCooldown:      "Remove Wonder Cooldown",
  money50000000:            "Receive $50,000,000",
  land100:                  "Receive 100 Land",
  infra250:                 "Receive 250 Infrastructure",
  tech100:                  "Receive 100 Technology",
  manufactured250:          "Receive 250 Manufactured Resource",
  raw4000:                  "Receive 4,000 Raw Resource",
  soldiers50000:            "50,000 Soldiers",
  tanks10000:               "10,000 Tanks",
  aircraft2500:             "2,500 Aircraft",
  ships500:                 "500 Ships",
  key1x10:                  "10 Frontier Keys",
  key2x7:                   "7 Kingdom Keys",
  key3x5:                   "5 Empire Keys",
  key4x2:                   "2 Sovereign Keys",
  chest1x10:                "10 Frontier Caches",
  chest2x7:                 "7 Kingdom Vaults",
  chest3x5:                 "5 Empire Chests",
  chest4x2:                 "2 Sovereign Treasuries",
  changeName:               "Change Nation & Ruler Name",
  eliteDays30:              "30 Days Elite Status",
};

/**
 * Returns HTML for a token spend confirmation modal.
 * Shows: action name, cost (1 token), current balance, resulting balance.
 */
function tokenSpendConfirm(state, actionId, choice) {
  var market  = (state && state.market) || {};
  var balance = typeof market.tokens === "number" ? market.tokens : 0;
  var after   = Math.max(0, balance - 1);
  var label   = ACTION_LABELS[actionId] || actionId;
  var choiceDisplay = choice ? ' (' + esc(String(choice)) + ')' : '';

  return (
    '<div class="modal-content" style="max-width:420px">' +
      '<h2>Confirm Token Spend</h2>' +
      '<p><strong>Action:</strong> ' + esc(label) + esc(choiceDisplay) + '</p>' +
      '<p><strong>Cost:</strong> 1 Token</p>' +
      '<p><strong>Current balance:</strong> ' + esc(String(balance)) + ' token' + (balance !== 1 ? 's' : '') + '</p>' +
      '<p><strong>Balance after:</strong> ' + esc(String(after)) + ' token' + (after !== 1 ? 's' : '') + '</p>' +
      (balance < 1
        ? '<p style="color:var(--error,#e74c3c)">⚠ Insufficient tokens. Purchase tokens first.</p>'
        : ''
      ) +
      '<div style="display:flex;gap:0.5rem;margin-top:1rem;justify-content:flex-end">' +
        '<button class="secondary" data-action="closeModal">Cancel</button>' +
        (balance >= 1
          ? '<button class="primary" data-action="tokenSpend" data-payload="' +
              esc(JSON.stringify({ actionId: actionId, choice: choice || undefined })) +
            '">Confirm Spend</button>'
          : ''
        ) +
      '</div>' +
    '</div>'
  );
}

/**
 * Returns HTML for the name-change modal.
 * Two fields: ruler name, nation name. Max 64 chars each with visible counters.
 */
function nameChangeModal(state) {
  var nation = (state && state.nation) || {};
  var currentName   = nation.name   || '';
  var currentLeader = nation.leader || '';

  return (
    '<div class="modal-content" style="max-width:460px">' +
      '<h2>Change Nation & Ruler Name</h2>' +
      '<p style="color:var(--text-secondary);font-size:0.9rem">Cost: 1 Token. Changes take effect immediately.</p>' +
      '<form id="name-change-form" novalidate>' +
        '<div style="margin-bottom:0.75rem">' +
          '<label for="nc-nation-name"><strong>Nation Name</strong></label>' +
          '<input type="text" id="nc-nation-name" name="nationName" maxlength="64" ' +
            'value="' + esc(currentName) + '" placeholder="New nation name" ' +
            'style="width:100%;margin-top:0.3rem" oninput="document.getElementById(\'nc-nation-count\').textContent=this.value.length" />' +
          '<div style="font-size:0.8rem;color:var(--text-secondary);text-align:right"><span id="nc-nation-count">' + esc(String(currentName.length)) + '</span>/64</div>' +
          '<div id="nc-nation-err" style="color:var(--error,#e74c3c);font-size:0.8rem;min-height:1em"></div>' +
        '</div>' +
        '<div style="margin-bottom:0.75rem">' +
          '<label for="nc-ruler-name"><strong>Ruler Name</strong></label>' +
          '<input type="text" id="nc-ruler-name" name="rulerName" maxlength="64" ' +
            'value="' + esc(currentLeader) + '" placeholder="New ruler name" ' +
            'style="width:100%;margin-top:0.3rem" oninput="document.getElementById(\'nc-ruler-count\').textContent=this.value.length" />' +
          '<div style="font-size:0.8rem;color:var(--text-secondary);text-align:right"><span id="nc-ruler-count">' + esc(String(currentLeader.length)) + '</span>/64</div>' +
          '<div id="nc-ruler-err" style="color:var(--error,#e74c3c);font-size:0.8rem;min-height:1em"></div>' +
        '</div>' +
        '<div style="display:flex;gap:0.5rem;justify-content:flex-end">' +
          '<button type="button" class="secondary" data-action="closeModal">Cancel</button>' +
          '<button type="button" class="primary" data-action="submitNameChange">Change Names (1 Token)</button>' +
        '</div>' +
      '</form>' +
    '</div>'
  );
}

window.MarketModals = {
  tokenSpendConfirm: tokenSpendConfirm,
  nameChangeModal:   nameChangeModal,
};

})();
