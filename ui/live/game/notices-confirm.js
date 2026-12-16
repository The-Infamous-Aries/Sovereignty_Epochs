"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var esc = G.helpers.esc, money = G.helpers.money;
  var NT = G.notices;
  var messages = {
    build: "Construction complete.",
    demolish: "Building demolished. Your capacity and effects are updated.",
    buyUnit: "Units recruited.",
    sellUnit: "Units sold. Your treasury is updated.",
    article: "Your article is published.",
    editArticle: "Article updated.",
    comment: "Comment posted.",
    newsComment: "Comment posted.",
    newsArticle: "Article published.",
    message: "Message sent.",
    settings: "Preference saved.",
    claim: "Territory claimed.",
    startResearch: "Research started.",
    cancelResearch: "Research cancelled.",
    vote: "Your vote is recorded.",
    identity: "National identity updated.",
    government: "Government changed.",
    religion: "Religion changed.",
    skill: "Skill upgraded.",
    legendarySkill: "Legendary point allocated.",
    policy: "Policy updated.",
    changeFaction: "Color faction changed.",
    allianceCreate: "Alliance founded.",
    allianceEditSettings: "Alliance settings updated.",
    allianceUpgradeSkill: "Alliance skill upgraded.",
    allianceKick: "Member removed.",
    allianceLeave: "Left alliance.",
    collectTaxes: "Taxes collected.",
    payBills: "Bills paid.",
  };
  function confirmAction(title, body, label = "Confirm", danger = false) {
    return new Promise((resolve) => {
var dialog = document.getElementById("action-dialog");
      dialog.innerHTML = `<form method="dialog"><div class="eyebrow">Review action</div><h2 id="action-title">${esc(title)}</h2><div class="dialog-body">${body}</div><div class="row dialog-actions"><button value="cancel" autofocus>Cancel</button><button value="confirm" class="${danger ? "danger" : "primary"}">${esc(label)}</button></div></form>`;
      dialog.returnValue = "";
      dialog.onclose = () => resolve(dialog.returnValue === "confirm");
      dialog.showModal();
    });
  }
  async function confirmCommand(action, data) {
    if (action === "warRespond" && data.accept === false) {
var call = S.state.diplomacy.calls.find((c) => c.id === data.obligation);
      if (call?.mandatory) {
var penalty = S.catalog.treatyTypes[call.type].failurePenalty;
        return confirmAction(
          "Decline mandatory assistance?",
          `<p>This applies ${Math.abs(penalty.happiness)} lost happiness for 7 game days${penalty.compensation ? ` and ${money(call.compensation)} compensation` : ""}. Unpaid compensation remains a debt.</p>`,
          "Decline call",
          true,
        );
      }
    }
var destructive = {
      demolish: [
        "Demolish building?",
        "The building?s effects and capacity will be removed. Any salvage follows your current recovery rate.",
      ],
      deleteArticle: [
        "Delete this article?",
        "The article and its discussion will be removed.",
      ],
      newsArticleDelete: [
        "Delete this article?",
        "The article and its discussion will be removed.",
      ],
      newsCommentDelete: [
        "Delete this comment?",
        "The comment will be removed.",
      ],
      allianceLeave: [
        "Leave your alliance?",
        "You will lose access to the alliance channel and member controls.",
      ],
      allianceKick: [
        "Remove this member?",
        "The nation will lose alliance membership and access.",
      ],
      allianceTransfer: [
        "Transfer alliance leadership?",
        "You will hand leadership to the selected nation.",
      ],
      legendary: [
        "Begin legendary progression?",
        "Your normal leader skills reset in exchange for permanent progression.",
      ],
      teamRelease: [
        "Release this player?",
        "The player becomes a free agent and can sign with another club.",
      ],
      wrestlingReleaseWrestler: [
        "Release this wrestler?",
        "The wrestler will be released, any titles they hold will be vacated, and they will return to the draft board.",
      ],
      wrestlingVacateTitle: [
        "Vacate this championship?",
        "The title will become vacant and can be contested in future title matches.",
      ],
      wrestlingDissolveTagTeam: [
        "Dissolve this tag team?",
        "Both wrestlers will be removed from the tag team and become singles competitors.",
      ],
      wrestlingRemoveMatch: [
        "Remove this match?",
        "The match will be removed from this week's card.",
      ],
      declareWar: [
        "Declare war?",
        "A 15-minute preparation period begins, followed by four-hour rounds. The world keeps running.",
      ],
      cancelResearch: [
        "Cancel this research?",
        "Progress will be lost and 50% of the amount paid will return to your treasury.",
      ],
    };
    if (!destructive[action]) return true;
    const [title, body] = destructive[action];
    return confirmAction(
      title,
      `<p>${esc(body)}</p>`,
      action === "declareWar" ? "Declare war" : "Confirm",
      true,
    );
  }
  function notice(message, error = false) {
var node = document.getElementById("notice");
    node.textContent = message;
    node.className = error ? "error" : "";
    clearTimeout(notice.timer);
    notice.timer = setTimeout(() => {
      node.textContent = "";
    }, 7000);
  }
  NT.messages = messages; NT.confirmAction = confirmAction; NT.confirmCommand = confirmCommand; NT.notice = notice;
})();
