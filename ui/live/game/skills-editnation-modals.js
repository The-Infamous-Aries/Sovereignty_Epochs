<<<<<<< HEAD
"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var MX = G.modalsX;
  var human = G.helpers.human, esc = G.helpers.esc, number = G.helpers.number, button = G.helpers.button, input = G.helpers.input, select = G.helpers.select, icon = G.helpers.icon;
  var SKILL_COST_TABLE = [1,2,2,3,3,4,4,5,5,6];
  function cumulativeCostToLevel(level) {
var total = 0;
    for (let i = 0; i < level && i < SKILL_COST_TABLE.length; i++)
      total += SKILL_COST_TABLE[i];
    return total;
  }
  function boostAtLevel(def, level) {
var raw = level * def.perLevel;
    return def.unit === "%" ? `+${raw}%` : `+${raw}`;
  }
  function skillModalContent() {
var p = S.state.player;
var categories = {};
    for (const [key, def] of Object.entries(S.catalog.skills)) {
var cat = def.category || "combat";
      (categories[cat] ||= []).push([key, def]);
    }
var skillCards = Object.entries(categories)
      .map(
        ([cat, skills]) =>
          `<div class="skill-modal-group"><h3>${human(cat)} skills</h3>${skills
            .map(([key, def]) => {
var skill = p.skills[key];
var totalLevels = skill.level + skill.legendaryBonusPts;
var slots = Array.from(
                { length: def.maxLevels },
                (_, i) => {
var lvl = i + 1;
var filled = i < skill.level;
var legendary =
                    i >= skill.level && i < totalLevels;
var tooltip = `Level ${lvl} � ${cumulativeCostToLevel(
                    lvl,
                  )} SP total � Boost: ${boostAtLevel(def, lvl)}`;
                  return `<span class="skill-slot${
                    filled ? " filled" : ""
                  }${legendary ? " legendary" : ""}" title="${esc(
                    tooltip,
                  )}"></span>`;
                },
              ).join("");
var canUpgrade =
                S.state.skills[key].cost !== null &&
                p.unallocatedSkillPoints >= S.state.skills[key].cost;
var canLegendary = p.unallocatedLegendarySkillPoints > 0;
              return `<article class="card skill-modal-card"><div class="skill-modal-header"><span class="skill-icon-lg">${esc(
                def.icon || "",
              )}</span><div><h4>${esc(def.name)}</h4><small>${esc(
                def.description,
              )}</small></div><span class="skill-level-badge">Lv ${totalLevels}/${
                def.maxLevels
              }</span></div><div class="skill-slots-row">${slots}</div><div class="skill-modal-footer"><div class="skill-boost-line"><span>Current boost:</span><strong>${esc(
                S.state.skills[key].value,
              )}</strong>${
                skill.legendaryBonusPts
                  ? `<small class="legendary-pip">?${skill.legendaryBonusPts} legendary</small>`
                  : ""
              }</div><div class="row">${
                canUpgrade
                  ? button(
                      `Upgrade � ${S.state.skills[key].cost} SP`,
                      "skill",
                      { key },
                      true,
                      "primary",
                    )
                  : S.state.skills[key].cost !== null
                    ? `<button disabled title="Not enough skill points">Upgrade � ${S.state.skills[key].cost} SP</button>`
                    : `<span class="badge good">Max level</span>`
              }${
                canLegendary
                  ? button("Legendary +1", "legendarySkill", { key }, true, "")
                  : ""
              }</div></div></article>`;
            })
            .join("")}</div>`,
      )
      .join("");
    return `<form method="dialog" id="skill-modal-form"><div class="modal-eyebrow">Leader progression</div><h2 id="nation-dialog-title">Leader skills</h2><div class="modal-stats-row"><div class="modal-stat"><small>Skill points</small><strong>${number(
      p.unallocatedSkillPoints,
    )}</strong></div><div class="modal-stat"><small>Legendary points</small><strong>${number(
      p.unallocatedLegendarySkillPoints,
    )}</strong></div><div class="modal-stat"><small>Level</small><strong>${number(
      p.level,
    )}</strong></div><div class="modal-stat"><small>Legendary cycle</small><strong>${number(
      p.legendaryLevel,
    )}</strong></div></div><div class="modal-body">${skillCards}</div><div class="row dialog-actions"><button value="close" autofocus>Close</button></div></form>`;
  }
  function editNationModalContent() {
var n = S.state.nation;
var foodOptions = {
      pizza: 'Pizza',
      steak: 'Steak',
      cake: 'Cake',
      cookie: 'Cookie',
      burger: 'Burger',
      donut: 'Donut',
      hotdog: 'Hotdog',
      ramen: 'Ramen',
      salad: 'Salad',
      sushi: 'Sushi',
      taco: 'Taco',
    };
var waterOptions = {
      juice: 'Juices',
      milk: 'Milk',
      'energy-drink': 'Energy Drink',
      smoothie: 'Smoothie',
      beer: 'Beer',
      coffee: 'Coffee',
      liquor: 'Liquor',
      milkshake: 'Milkshake',
      soda: 'Soda',
      water: 'Water',
      wine: 'Wine',
    };
var govDefs = S.catalog.governments;
var relDefs = S.catalog.religions;
var govStatue = !!n.projects.governmentStatue;
var govMonument = !!n.wonders.governmentMonument;
var govLocked = govStatue && !govMonument;
var govCooldownLeft =
      govMonument && n.governmentChangedDay !== undefined && S.state.day - n.governmentChangedDay < 14
        ? 14 - (S.state.day - n.governmentChangedDay)
        : 0;
var govDisabled = govLocked || govCooldownLeft > 0;
var relStatue = !!n.projects.religiousStatue;
var relMonument = !!n.wonders.religiousMonument;
var relLocked = relStatue && !relMonument;
var relCooldownLeft =
      relMonument && n.religionChangedDay !== undefined && S.state.day - n.religionChangedDay < 14
        ? 14 - (S.state.day - n.religionChangedDay)
        : 0;
var relDisabled = relLocked || relCooldownLeft > 0;
var factionLastChanged = n.factionChangedDay;
var factionCooldownLeft =
      factionLastChanged !== undefined && S.state.day - factionLastChanged < 28
        ? 28 - (S.state.day - factionLastChanged)
        : 0;
var factionDisabled = factionCooldownLeft > 0;
    return `<form method="dialog" id="edit-nation-form"><div class="modal-eyebrow">National identity</div><h2 id="nation-dialog-title">Edit nation</h2><div class="modal-body"><div class="form-stack">${input("Capital city", "capital", n.capitalCity, "text", 'required maxlength="60"')}${input("National motto", "motto", n.motto, "text", 'maxlength="160"')}</div><div class="modal-section"><h3>Color faction</h3><div class="choice-image-sm">${icon("Colors", n.factionKey, "portrait-icon")}</div>${select("Faction color", "factionKey", S.catalog.colors, n.factionKey, factionDisabled)}${
      factionCooldownLeft > 0
        ? `<p class="locked">Cooldown active: ${factionCooldownLeft} turns until you can change faction again.</p>`
        : `<p class="help">You may change your color faction once every 28 game turns. This updates your icon, forum membership, and congress seat.</p>`
    }</div><div class="modal-section"><h3>Government</h3><div class="choice-image-sm">${icon("Government", n.government, "portrait-icon")}</div>${select("Government", "government", govDefs, n.government, govDisabled)}${
      govLocked
        ? `<p class="locked">Locked by Government Statue. Build the Government Monument wonder to unlock changes.</p>`
        : govCooldownLeft > 0
          ? `<p class="locked">Cooldown active: ${govCooldownLeft} turns until you can change again.</p>`
          : govMonument
            ? `<p class="help">Free to change. A 14-turn cooldown applies after each change.</p>`
            : `<p class="help">Free to change.</p>`
    }</div><div class="modal-section"><h3>Religion</h3><div class="choice-image-sm">${icon("Religion", n.religion, "portrait-icon")}</div>${select("Religion", "religion", relDefs, n.religion, relDisabled)}${
      relLocked
        ? `<p class="locked">Locked by Religion Statue. Build the Religious Monument wonder to unlock changes.</p>`
        : relCooldownLeft > 0
          ? `<p class="locked">Cooldown active: ${relCooldownLeft} turns until you can change again.</p>`
          : relMonument
            ? `<p class="help">Free to change. A 14-turn cooldown applies after each change.</p>`
            : `<p class="help">Free to change.</p>`
    }</div><div class="modal-section"><h3>National Food</h3><div class="choice-image-sm">${icon("Food", n.nationalFood)}</div>${select(
      "National Food",
      "nationalFood",
      foodOptions,
      n.nationalFood,
    )}<p class="help">Cosmetic only � shown on your nation profile. No gameplay effect.</p></div><div class="modal-section"><h3>National Water</h3><div class="choice-image-sm">${icon("Water", n.nationalWater)}</div>${select(
      "National Water",
      "nationalWater",
      waterOptions,
      n.nationalWater,
    )}<p class="help">Cosmetic only � shown on your nation profile. No gameplay effect.</p></div></div><div class="row dialog-actions"><button value="cancel">Cancel</button><button value="save" class="primary" data-save-edit-nation>Save changes</button></div></form>`;
  }
  MX.SKILL_COST_TABLE = SKILL_COST_TABLE; MX.cumulativeCostToLevel = cumulativeCostToLevel; MX.boostAtLevel = boostAtLevel; MX.skillModalContent = skillModalContent; MX.editNationModalContent = editNationModalContent;
})();
=======
"use strict";
(function () {
  var G = window.GameUI, S = G.S;
  var MX = G.modalsX;
  var human = G.helpers.human, esc = G.helpers.esc, number = G.helpers.number, button = G.helpers.button, input = G.helpers.input, select = G.helpers.select, icon = G.helpers.icon;
  var SKILL_COST_TABLE = [1,2,2,3,3,4,4,5,5,6];
  function cumulativeCostToLevel(level) {
var total = 0;
    for (let i = 0; i < level && i < SKILL_COST_TABLE.length; i++)
      total += SKILL_COST_TABLE[i];
    return total;
  }
  function boostAtLevel(def, level) {
var raw = level * def.perLevel;
    return def.unit === "%" ? `+${raw}%` : `+${raw}`;
  }
  function skillModalContent() {
var p = S.state.player;
var categories = {};
    for (const [key, def] of Object.entries(S.catalog.skills)) {
var cat = def.category || "combat";
      (categories[cat] ||= []).push([key, def]);
    }
var skillCards = Object.entries(categories)
      .map(
        ([cat, skills]) =>
          `<div class="skill-modal-group"><h3>${human(cat)} skills</h3>${skills
            .map(([key, def]) => {
var skill = p.skills[key];
var totalLevels = skill.level + skill.legendaryBonusPts;
var slots = Array.from(
                { length: def.maxLevels },
                (_, i) => {
var lvl = i + 1;
var filled = i < skill.level;
var legendary =
                    i >= skill.level && i < totalLevels;
var tooltip = `Level ${lvl} � ${cumulativeCostToLevel(
                    lvl,
                  )} SP total � Boost: ${boostAtLevel(def, lvl)}`;
                  return `<span class="skill-slot${
                    filled ? " filled" : ""
                  }${legendary ? " legendary" : ""}" title="${esc(
                    tooltip,
                  )}"></span>`;
                },
              ).join("");
var canUpgrade =
                S.state.skills[key].cost !== null &&
                p.unallocatedSkillPoints >= S.state.skills[key].cost;
var canLegendary = p.unallocatedLegendarySkillPoints > 0;
              return `<article class="card skill-modal-card"><div class="skill-modal-header"><span class="skill-icon-lg">${esc(
                def.icon || "",
              )}</span><div><h4>${esc(def.name)}</h4><small>${esc(
                def.description,
              )}</small></div><span class="skill-level-badge">Lv ${totalLevels}/${
                def.maxLevels
              }</span></div><div class="skill-slots-row">${slots}</div><div class="skill-modal-footer"><div class="skill-boost-line"><span>Current boost:</span><strong>${esc(
                S.state.skills[key].value,
              )}</strong>${
                skill.legendaryBonusPts
                  ? `<small class="legendary-pip">?${skill.legendaryBonusPts} legendary</small>`
                  : ""
              }</div><div class="row">${
                canUpgrade
                  ? button(
                      `Upgrade � ${S.state.skills[key].cost} SP`,
                      "skill",
                      { key },
                      true,
                      "primary",
                    )
                  : S.state.skills[key].cost !== null
                    ? `<button disabled title="Not enough skill points">Upgrade � ${S.state.skills[key].cost} SP</button>`
                    : `<span class="badge good">Max level</span>`
              }${
                canLegendary
                  ? button("Legendary +1", "legendarySkill", { key }, true, "")
                  : ""
              }</div></div></article>`;
            })
            .join("")}</div>`,
      )
      .join("");
    return `<form method="dialog" id="skill-modal-form"><div class="modal-eyebrow">Leader progression</div><h2 id="nation-dialog-title">Leader skills</h2><div class="modal-stats-row"><div class="modal-stat"><small>Skill points</small><strong>${number(
      p.unallocatedSkillPoints,
    )}</strong></div><div class="modal-stat"><small>Legendary points</small><strong>${number(
      p.unallocatedLegendarySkillPoints,
    )}</strong></div><div class="modal-stat"><small>Level</small><strong>${number(
      p.level,
    )}</strong></div><div class="modal-stat"><small>Legendary cycle</small><strong>${number(
      p.legendaryLevel,
    )}</strong></div></div><div class="modal-body">${skillCards}</div><div class="row dialog-actions"><button value="close" autofocus>Close</button></div></form>`;
  }
  function editNationModalContent() {
var n = S.state.nation;
var foodOptions = {
      pizza: 'Pizza',
      steak: 'Steak',
      cake: 'Cake',
      cookie: 'Cookie',
      burger: 'Burger',
      donut: 'Donut',
      hotdog: 'Hotdog',
      ramen: 'Ramen',
      salad: 'Salad',
      sushi: 'Sushi',
      taco: 'Taco',
    };
var waterOptions = {
      juice: 'Juices',
      milk: 'Milk',
      'energy-drink': 'Energy Drink',
      smoothie: 'Smoothie',
      beer: 'Beer',
      coffee: 'Coffee',
      liquor: 'Liquor',
      milkshake: 'Milkshake',
      soda: 'Soda',
      water: 'Water',
      wine: 'Wine',
    };
var govDefs = S.catalog.governments;
var relDefs = S.catalog.religions;
var govStatue = !!n.projects.governmentStatue;
var govMonument = !!n.wonders.governmentMonument;
var govLocked = govStatue && !govMonument;
var govCooldownLeft =
      govMonument && n.governmentChangedDay !== undefined && S.state.day - n.governmentChangedDay < 14
        ? 14 - (S.state.day - n.governmentChangedDay)
        : 0;
var govDisabled = govLocked || govCooldownLeft > 0;
var relStatue = !!n.projects.religiousStatue;
var relMonument = !!n.wonders.religiousMonument;
var relLocked = relStatue && !relMonument;
var relCooldownLeft =
      relMonument && n.religionChangedDay !== undefined && S.state.day - n.religionChangedDay < 14
        ? 14 - (S.state.day - n.religionChangedDay)
        : 0;
var relDisabled = relLocked || relCooldownLeft > 0;
var factionLastChanged = n.factionChangedDay;
var factionCooldownLeft =
      factionLastChanged !== undefined && S.state.day - factionLastChanged < 28
        ? 28 - (S.state.day - factionLastChanged)
        : 0;
var factionDisabled = factionCooldownLeft > 0;
    return `<form method="dialog" id="edit-nation-form"><div class="modal-eyebrow">National identity</div><h2 id="nation-dialog-title">Edit nation</h2><div class="modal-body"><div class="form-stack">${input("Capital city", "capital", n.capitalCity, "text", 'required maxlength="60"')}${input("National motto", "motto", n.motto, "text", 'maxlength="160"')}</div><div class="modal-section"><h3>Color faction</h3><div class="choice-image-sm">${icon("Colors", n.factionKey, "portrait-icon")}</div>${select("Faction color", "factionKey", S.catalog.colors, n.factionKey, factionDisabled)}${
      factionCooldownLeft > 0
        ? `<p class="locked">Cooldown active: ${factionCooldownLeft} turns until you can change faction again.</p>`
        : `<p class="help">You may change your color faction once every 28 game turns. This updates your icon, forum membership, and congress seat.</p>`
    }</div><div class="modal-section"><h3>Government</h3><div class="choice-image-sm">${icon("Government", n.government, "portrait-icon")}</div>${select("Government", "government", govDefs, n.government, govDisabled)}${
      govLocked
        ? `<p class="locked">Locked by Government Statue. Build the Government Monument wonder to unlock changes.</p>`
        : govCooldownLeft > 0
          ? `<p class="locked">Cooldown active: ${govCooldownLeft} turns until you can change again.</p>`
          : govMonument
            ? `<p class="help">Free to change. A 14-turn cooldown applies after each change.</p>`
            : `<p class="help">Free to change.</p>`
    }</div><div class="modal-section"><h3>Religion</h3><div class="choice-image-sm">${icon("Religion", n.religion, "portrait-icon")}</div>${select("Religion", "religion", relDefs, n.religion, relDisabled)}${
      relLocked
        ? `<p class="locked">Locked by Religion Statue. Build the Religious Monument wonder to unlock changes.</p>`
        : relCooldownLeft > 0
          ? `<p class="locked">Cooldown active: ${relCooldownLeft} turns until you can change again.</p>`
          : relMonument
            ? `<p class="help">Free to change. A 14-turn cooldown applies after each change.</p>`
            : `<p class="help">Free to change.</p>`
    }</div><div class="modal-section"><h3>National Food</h3><div class="choice-image-sm">${icon("Food", n.nationalFood)}</div>${select(
      "National Food",
      "nationalFood",
      foodOptions,
      n.nationalFood,
    )}<p class="help">Cosmetic only � shown on your nation profile. No gameplay effect.</p></div><div class="modal-section"><h3>National Water</h3><div class="choice-image-sm">${icon("Water", n.nationalWater)}</div>${select(
      "National Water",
      "nationalWater",
      waterOptions,
      n.nationalWater,
    )}<p class="help">Cosmetic only � shown on your nation profile. No gameplay effect.</p></div></div><div class="row dialog-actions"><button value="cancel">Cancel</button><button value="save" class="primary" data-save-edit-nation>Save changes</button></div></form>`;
  }
  MX.SKILL_COST_TABLE = SKILL_COST_TABLE; MX.cumulativeCostToLevel = cumulativeCostToLevel; MX.boostAtLevel = boostAtLevel; MX.skillModalContent = skillModalContent; MX.editNationModalContent = editNationModalContent;
})();
>>>>>>> origin/main
