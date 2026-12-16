"use strict";
(function () {
  var G = (window.GameUI = window.GameUI || {});
  var S = G.S;
  var esc = G.helpers.esc;
  var human = G.helpers.human;

  var TM = (G.tutorialModal = G.tutorialModal || {});
  TM._stub = false;

  var session = null;
  var _hasPainted = false;
  var _dialogCloseListenerAttached = false;

  function getDialog() {
    return document.getElementById("nation-dialog");
  }

  function attachDialogCloseListener() {
    if (_dialogCloseListenerAttached) return;
    var dlg = getDialog();
    if (!dlg) return;
    dlg.addEventListener("click", function (ev) {
      if (!session) return;
      if (ev.target === dlg) {
        dismiss();
      }
    });
    _dialogCloseListenerAttached = true;
  }

  function entriesByTab() {
    var Tutorial = window.EmpiresTutorial;
    if (Tutorial && typeof Tutorial.buildSequence === "function") {
      return Tutorial;
    }
    return null;
  }

  function buildSequence(tab) {
    var Tutorial = window.EmpiresTutorial;
    if (Tutorial && typeof Tutorial.buildSequence === "function") {
      return Tutorial.buildSequence(tab);
    }
    return [];
  }

  function markSeen(entryId) {
    var Tutorial = window.EmpiresTutorial;
    if (Tutorial && typeof Tutorial.markSeen === "function") {
      Tutorial.markSeen(entryId);
    }
  }

  function humanTabName(tab) {
    var name = tab || S.currentTab || "nation";
    return human(name);
  }

  function openForTab(tab) {
    var targetTab = tab || S.currentTab || "nation";
    var seq = buildSequence(targetTab);
    session = { tab: targetTab, sequence: seq, index: 0 };
    _hasPainted = false;
    attachDialogCloseListener();
    var dlg = getDialog();
    if (dlg && dlg.open) {
      paintPage();
    }
  }

  function renderPageHtml() {
    if (!session) {
      var emptyTab = S.currentTab || "nation";
      return renderEmptyPage(emptyTab);
    }
    var tab = session.tab;
    var seq = session.sequence;
    var idx = session.index;
    var total = seq.length;
    var pageNum = idx + 1;

    if (total === 0) {
      return renderEmptyPage(tab);
    }

    var entry = seq[idx];
    var popup = entry.popup || {};
    var bulletsHtml = (popup.bullets || []).map(function (b) {
      return "<li>" + esc(b) + "</li>";
    }).join("");

    var isLast = idx === total - 1;
    var primaryAction = isLast ? "tutorialOk" : "tutorialNext";
    var primaryLabel = isLast ? "Ok" : "Next";

    var html =
      '<div class="tutorial-modal">' +
      '<header class="tutorial-header">' +
      '<div class="tutorial-eyebrow">Tutorial &middot; ' + esc(humanTabName(tab)) + '</div>' +
      '<div class="tutorial-counter">Page ' + pageNum + ' of ' + total + '</div>' +
      '</header>' +
      '<div class="tutorial-body">' +
      '<h2 class="tutorial-title">' + esc(popup.title || entry.id) + '</h2>' +
      (bulletsHtml ? '<ul class="tutorial-bullets">' + bulletsHtml + '</ul>' : '') +
      (popup.tryThis ? '<p class="tutorial-try"><strong>Try this:</strong> ' + esc(popup.tryThis) + '</p>' : '') +
      '</div>' +
      '<footer class="tutorial-footer">' +
      '<button type="button" class="tutorial-back" data-action="tutorialBack" ' + (idx === 0 ? 'disabled' : '') + '>Back</button>' +
      '<button type="button" class="tutorial-primary" data-action="' + primaryAction + '">' + esc(primaryLabel) + '</button>' +
      '<button type="button" class="tutorial-close" data-action="tutorialClose" aria-label="Close">&#215;</button>' +
      '</footer>' +
      '</div>';
    return html;
  }

  function renderEmptyPage(tab) {
    return (
      '<div class="tutorial-modal">' +
      '<header class="tutorial-header">' +
      '<div class="tutorial-eyebrow">Tutorial &middot; ' + esc(humanTabName(tab)) + '</div>' +
      '<div class="tutorial-counter">No tutorial yet</div>' +
      '</header>' +
      '<div class="tutorial-body empty">' +
      '<p>No tutorial for this tab yet.</p>' +
      '</div>' +
      '<footer class="tutorial-footer">' +
      '<button type="button" class="tutorial-back" data-action="tutorialBack" disabled>Back</button>' +
      '<button type="button" class="tutorial-primary" data-action="tutorialOk">Ok</button>' +
      '<button type="button" class="tutorial-close" data-action="tutorialClose" aria-label="Close">&#215;</button>' +
      '</footer>' +
      '</div>'
    );
  }

  function paintPage() {
    var dlg = getDialog();
    if (!dlg) return;
    dlg.innerHTML = renderPageHtml();
    _hasPainted = true;
    focusPrimary();
  }

  function focusPrimary() {
    var dlg = getDialog();
    if (!dlg) return;
    var primary =
      dlg.querySelector('[data-action="tutorialOk"]') ||
      dlg.querySelector('[data-action="tutorialNext"]:not([disabled])') ||
      dlg.querySelector('[data-action="tutorialBack"]:not([disabled])') ||
      dlg.querySelector('[data-action="tutorialClose"]');
    if (primary) {
      primary.focus({ preventScroll: true });
    }
  }

  function next() {
    if (!session) return;
    var entry = session.sequence[session.index];
    if (entry && entry.id) {
      markSeen(entry.id);
    }
    session.index++;
    paintPage();
  }

  function back() {
    if (!session || session.index <= 0) return;
    session.index--;
    paintPage();
  }

  function finish() {
    if (!session) return;
    var entry = session.sequence[session.index];
    if (entry && entry.id) {
      markSeen(entry.id);
    }
    closeModalSafe();
  }

  function dismiss() {
    closeModalSafe();
  }

  function closeModalSafe() {
    var fn = G.fn && G.fn.closeModal;
    if (typeof fn === "function") {
      fn();
    } else {
      var dlg = getDialog();
      if (dlg && dlg.open) dlg.close();
    }
    resetSession();
  }

  function resetSession() {
    session = null;
    _hasPainted = false;
  }

  function isOpen() {
    return !!session;
  }

  function hasPainted() {
    return _hasPainted;
  }

  TM.openForTab = openForTab;
  TM.renderPageHtml = renderPageHtml;
  TM.next = next;
  TM.back = back;
  TM.finish = finish;
  TM.dismiss = dismiss;
  TM.resetSession = resetSession;
  TM.isOpen = isOpen;
  TM.hasPainted = hasPainted;
  TM.focusPrimary = focusPrimary;
})();