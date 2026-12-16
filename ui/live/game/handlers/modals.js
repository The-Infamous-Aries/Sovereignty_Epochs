"use strict";
(function () {
  var G = window.GameUI, S = G.S;

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "openSituation") {
      var situationId = target.dataset.situationId;
      var situationType = target.dataset.situationType;
      var definitionId = target.dataset.definitionId;
      var situation = S.state.notifications?.find((n) => n.id === situationId) || {
        id: situationId,
        situationType,
        definitionId,
        title: "Situation",
        description: "",
      };
      G.fn.openModal("situation", situation);
      return true;
    }
    if (target.dataset.action === "openBugReport") {
      G.tutorialModal.focusPrimary();
      G.fn.openModal("bugReport");
      return true;
    }
    if (target.dataset.action === "openTutorial") {
      G.tutorialModal.openForTab(S.currentTab);
      G.fn.openModal("tutorial");
      G.tutorialModal.focusPrimary();
      return true;
    }
    if (target.dataset.action === "openEditNation") {
      G.fn.openModal("editNation");
      return true;
    }
    if (target.dataset.action === "openLoanModal") {
      G.fn.openModal("loan");
      return true;
    }
    if (target.dataset.action === "openFundDiseaseCure") {
      G.fn.openModal("fundDiseaseCure");
      return true;
    }
    if (target.dataset.action === "openCurrencyInvest") {
      S.currencyInvestCurrency = JSON.parse(target.dataset.payload).currency;
      G.fn.openModal("currencyInvest");
      return true;
    }
    if (target.dataset.action === "openLotteryPicker") {
      G.fn.openModal("lotteryPicker");
      return true;
    }
    if (target.dataset.action === "openProposeMotion") {
      S.proposeMotionScope = JSON.parse(target.dataset.payload).scope;
      G.fn.openModal("proposeMotion");
      return true;
    }
    if (target.dataset.action === "openTeamDraft") {
      S.teamDraftSport = JSON.parse(target.dataset.payload).sport;
      G.fn.openModal("teamDraft");
      return true;
    }
    if (target.dataset.action === "openTeamPlayer") {
      var d = JSON.parse(target.dataset.payload);
      S.teamPlayerSport = d.sport;
      S.teamPlayerId = d.playerId;
      S.teamPlayerTab = d.tab || "profile";
      G.fn.openModal("teamPlayer");
      return true;
    }
    if (target.dataset.action === "openTeamStadium") {
      S.teamStadiumSport = JSON.parse(target.dataset.payload).sport;
      G.fn.openModal("teamStadium");
      return true;
    }
    if (target.dataset.action === "openPromotionTicketPrice") {
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.PromotionModals.promotionTicketPriceModalContent(S.state, S.catalog);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openPromotionDraft") {
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.PromotionModals.promotionDraftModalContent(S.state, S.catalog);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openPromotionBookMatch") {
      var d = JSON.parse(target.dataset.payload || '{}');
      var availableWrestlers = d.availableWrestlersJson ? JSON.parse(d.availableWrestlersJson) : [];
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.PromotionModals.promotionBookMatchModalContent(S.state, S.catalog, availableWrestlers);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openPromotionWrestler") {
      var d = JSON.parse(target.dataset.payload || '{}');
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.PromotionModals.promotionWrestlerModalContent(S.state, d.wrestlerId, d.tab);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openPromotionMassPpv") {
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.PromotionModals.promotionMassPpvModalContent(S.state, S.catalog);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openPromotionCreateTagTeam") {
      var d = JSON.parse(target.dataset.payload || '{}');
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.PromotionModals.promotionCreateTagTeamModalContent(S.state, d.wrestlerId);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openFortuneModal") {
      var d = JSON.parse(target.dataset.payload || '{}');
      S.modalFortuneGame = d.game;
      G.fn.openModal("fortune");
      return true;
    }
    if (target.dataset.action === "closeFortuneModal") {
      G.fn.closeModal();
      return true;
    }
    if (target.dataset.action === "openGovModal") {
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.NationModals.govReligionModalContent(S.state, "government");
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openRelModal") {
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.NationModals.govReligionModalContent(S.state, "religion");
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openCultureModal") {
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.NationModals.cultureModalContent(S.state);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openPetModal") {
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.NationModals.petModalContent(S.state);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openFoodTypeModal") {
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.NationModals.foodTypeModalContent(S.state);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openWaterTypeModal") {
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.NationModals.waterTypeModalContent(S.state);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openEdictsModal") {
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.NationModals.edictsModalContent(S.state);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openDiplomacyModal") {
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.NationModals.diplomacyModalContent(S.state);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openAllianceCreateModal") {
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.AllianceModals.allianceCreateModalContent(S.state);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openAllianceSettingsModal") {
      var dlg = document.getElementById("nation-dialog");
      var alliance = S.state.alliances?.find((x) => x.id === S.state.nation.allianceId);
      dlg.innerHTML = window.AllianceModals.allianceSettingsModalContent(S.state, alliance);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openAllianceSkillsModal") {
      var dlg = document.getElementById("nation-dialog");
      var alliance = S.state.alliances?.find((x) => x.id === S.state.nation.allianceId);
      dlg.innerHTML = window.AllianceModals.allianceSkillsModalContent(S.state, alliance);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openAllianceMemberModal") {
      var dlg = document.getElementById("nation-dialog");
      var alliance = S.state.alliances?.find((x) => x.id === S.state.nation.allianceId);
      dlg.innerHTML = window.AllianceModals.allianceMemberBreakdownModalContent(S.state, alliance);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "openDiseaseModal") {
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = window.NationModals.diseaseModalContent(S.state);
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "toggleStatsDetails" ||
        target.dataset.action === "toggleGovRelDetails" ||
        target.dataset.action === "toggleCultureDetails") {
      // Details are shown inline; just render to refresh
      G.fn.render(false);
      return true;
    }
    return false;
  });

  G.on("dialog", async (event, target, G) => {
    if (target.dataset.action === "tutorialNext") {
      G.tutorialModal.next();
      return true;
    }
    if (target.dataset.action === "tutorialBack") {
      G.tutorialModal.back();
      return true;
    }
    if (target.dataset.action === "tutorialOk") {
      G.tutorialModal.finish();
      return true;
    }
    if (target.dataset.action === "tutorialClose") {
      G.tutorialModal.dismiss();
      return true;
    }
    if (target.dataset.action === "closeModal" || target.value === "close" || target.value === "cancel") {
      G.fn.closeModal();
      return true;
    }
    if (target.dataset.action === "openTeamDraft") {
      S.teamDraftSport = JSON.parse(target.dataset.payload).sport;
      G.fn.openModal("teamDraft");
      return true;
    }
    if (target.dataset.action === "openTeamPlayer") {
      var d = JSON.parse(target.dataset.payload);
      S.teamPlayerSport = d.sport;
      S.teamPlayerId = d.playerId;
      S.teamPlayerTab = d.tab || "profile";
      G.fn.openModal("teamPlayer");
      return true;
    }
    if (target.dataset.action === "openTeamStadium") {
      S.teamStadiumSport = JSON.parse(target.dataset.payload).sport;
      G.fn.openModal("teamStadium");
      return true;
    }
    return false;
  });
})();
