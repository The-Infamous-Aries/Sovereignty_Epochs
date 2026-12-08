"use strict";
/**
 * Map Modals - Pop-up modals for map interactions
 * Sovereignty Epochs - Nation Ruler Roleplay Game
 *
 * Three modals for map nation/alliance interaction:
 *   • Declare War — custom reason + war type selection
 *   • Propose Treaty — treaty type, compensation, duration
 *   • Launch Attack — missile / nuke / spy operation selection
 *
 * Exports:
 *   window.MapModals — { declareWarModalContent, proposeTreatyModalContent,
 *                        allianceToggleContent }
 *
 * Wiring:
 *   game.js renders these via renderModal() when modalMode matches.
 *   Click handlers for data-action="declareWar", "proposeTreaty",
 *   "openNationToggle", "openAllianceToggle" route here.
 */

var esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
var human= (value) =>
  String(value)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/^./, (c) => c.toUpperCase());
var money= (value) => "$" + Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 0 });
var number= (value) => Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });

// ── Level / Rank icon helpers (mirror Player.getLevelIconPath / getRankIconPath) ──
var LEVEL_TIERS = ["iron", "bronze", "silver", "gold", "frost", "crystal", "amethyst"];

function levelIconPath(level) {
  if (!level) return "";
var tierIndex = Math.min(6, Math.floor((level - 1) / 10));
var tier = LEVEL_TIERS[tierIndex];
var levelInTier = ((level - 1) % 10) + 1;
  return `assets/images/Levels/${tier}/badge_${tier}_${String(levelInTier).padStart(2, '0')}.png`;
}

function rankIconPath(totalLegendaryLevels) {
  if (!totalLegendaryLevels || totalLegendaryLevels < 1) return "";
var rank = Math.min(48, Math.max(1, totalLegendaryLevels));
  return `assets/images/Rank/${rank}.png`;
}
// Local button helper — mirrors game.js button() but always uses data-action + data-target
// (map-modals never has access to the game.js closure)
function button(label, action, data, enabled = true, style = "primary") {
  var payload = JSON.stringify(data || {});
  return `<button class="${esc(style)}" data-action="${esc(action)}" data-payload="${esc(payload)}" data-target="${esc((data && data.target) || "")}" ${!enabled ? "disabled" : ""}>${esc(label)}</button>`;
}

var WAR_TYPES = [
  { key: "conventional", label: "Conventional War" },
  { key: "economic", label: "Economic War" },
  { key: "total", label: "Total War" },
];
var CASUS_BELLI = [
  { key: "territorial", label: "Territorial Dispute" },
  { key: "ideological", label: "Ideological Conflict" },
  { key: "retaliation", label: "Retaliation" },
  { key: "preemptive", label: "Preemptive Strike" },
  { key: "expansion", label: "Territorial Expansion" },
];
var TREATY_TYPES = [
  { key: "protectorate", label: "Protectorate Agreement", desc: "Protector guarantees protection in all wars" },
  { key: "extension", label: "Extension Pact", desc: "Act as one entity in all affairs" },
  { key: "mutualDefense", label: "Mutual Defense Pact", desc: "Both parties engage in ALL defensive wars" },
  { key: "mutualAggression", label: "Mutual Aggression Pact", desc: "Both parties engage in ALL offensive wars" },
  { key: "optionalDefense", label: "Optional Defense Pact", desc: "May choose to engage in defensive wars" },
  { key: "nonAggression", label: "Non-Aggression Pact", desc: "Agree not to attack each other" },
  { key: "trade", label: "Trade Agreement", desc: "Reduced tariffs and increased trade volume" },
  { key: "intelligence", label: "Intelligence Sharing", desc: "Share intelligence reports and data" },
  { key: "research", label: "Research Partnership", desc: "Shared technology and research bonuses" },
  { key: "peace", label: "Peace Treaty", desc: "End an active war with terms" },
];

class MapModalsSystem {
    constructor() {
        this.selectedNation = null;
        this.selectedAlliance = null;
    }

    /* ═══════════════════════════════════════════════════════════════════════
       NATION TOGGLE CONTENT (map nation click)
       ══════════════════════════════════════════════════════════════════════ */

    nationToggleContent(state, targetNation, catalog) {
var n = state.nation;
      catalog = catalog || state.catalog || {};
var t = targetNation;
var isAtWar = (state.wars || []).some(
          (w) => w.status !== "ended" && w.participants.includes(n.id) && w.participants.includes(t.id),
        );
var canDeclare = !isAtWar && t.id !== n.id && !n.motionModifiers?.peace && !t.motionModifiers?.peace;
var hasDiplomacy = n.improvements?.internalAffairsOffice || false;
var relationship = n.relationships?.[t.id] || "neutral";
var relLabels = { friend: "Friend", bestFriend: "Best Friend", foe: "Foe", nemesis: "Nemesis", neutral: "Neutral" };
var relIcons = { friend: "🤝", bestFriend: "❤️", foe: "👊", nemesis: "💀", neutral: "○" };
var units = state.units || {};
var unitTypes = ["soldiers", "tanks", "aircraft", "ships", "missiles", "nukes"];
var unitLabels = { soldiers: "Soldiers", tanks: "Tanks", aircraft: "Aircraft", ships: "Ships", missiles: "Missiles", nukes: "Nukes" };
var unitRows = unitTypes
          .filter((type) => type !== "spies")
          .map((type) => {
var q = units[type] || {};
var owned = t.militaryUnits?.[type]?.owned || q?.owned || 0;
            return `<tr><td>${esc(unitLabels[type])}</td><td>${number(owned)}</td></tr>`;
          })
          .join("");
var flagSrc = t.flag?.type === "designed" ? t.flag.data : `assets/images/Colors/${t.factionKey}.png`;
var flagFallback = catalog?.colors?.[t.factionKey]?.name?.[0] || "?";

        return `<form method="dialog" id="nation-toggle-modal-form">
          <div class="modal-eyebrow">Nation Profile</div>
          <h2 id="nation-dialog-title">${esc(t.name)}</h2>

          <div class="nation-toggle-header">
            <div class="nation-toggle-flag">
              <img src="${esc(flagSrc)}" class="nation-toggle-flag-img" alt="Flag" onerror="this.style.display='none';this.previousElementSibling.style.display='flex';">
              <div class="nation-toggle-flag-fallback" style="background:${esc(catalog?.colors?.[t.factionKey]?.hex || '#94a3b8')}">${esc(flagFallback)}</div>
            </div>
            <div class="nation-toggle-info">
              <div class="nation-toggle-name">${esc(t.name)}</div>
              ${t.level ? `<div class="nation-toggle-progression">
                <img src="${esc(levelIconPath(t.level))}" class="nation-toggle-level-icon" alt="Level ${t.level}" width="24" height="24">
                <span class="nation-toggle-level-text">Level ${t.level}</span>
                ${t.totalLegendaryLevels >= 1 ? `<img src="${esc(rankIconPath(t.totalLegendaryLevels))}" class="nation-toggle-rank-icon" alt="Legendary ×${t.totalLegendaryLevels}" width="16" height="16"><span class="nation-toggle-legendary-text">Legendary ×${t.totalLegendaryLevels}</span>` : ""}
              </div>` : ""}
              <div class="nation-toggle-ruler">Ruler: ${esc(t.leader)}</div>
              <div class="nation-toggle-govrel">
                <span>${esc(catalog?.governments?.[t.government]?.name || t.government)}</span> •
                <span>${esc(catalog?.religions?.[t.religion]?.name || t.religion)}</span>
              </div>
              <div class="nation-toggle-culture">
                🍽️ ${human(t.nationalFood || "none")} • 💧 ${human(t.nationalWater || "none")} • 🐾 ${esc(t.nationalPet || "none")}
              </div>
            </div>
            <div class="nation-toggle-actions">
              ${button("Message", "openMessage", { target: t.id }, true)}
              ${button("Declare War", "declareWar", { target: t.id }, canDeclare, "danger")}
              ${button("Treaty", "proposeTreaty", { target: t.id }, hasDiplomacy && !isAtWar)}
            </div>
          </div>

          <div class="nation-toggle-details">
            <div class="nation-toggle-section">
              <h3>Population</h3>
              <div class="toggle-stat"><span>Total Population</span><span>${number(t.population || 0)}</span></div>
            </div>
            <div class="nation-toggle-section">
              <h3>Military Units</h3>
              <table class="toggle-unit-table">${unitRows}</table>
            </div>
            <div class="nation-toggle-section">
              <h3>Relationship</h3>
              <div class="toggle-rel">
                <span class="rel-icon">${relIcons[relationship] || relIcons.neutral}</span>
                <span class="rel-label">${esc(relLabels[relationship] || "Neutral")}</span>
                ${button("Friend", "setRelationship", { target: t.id, type: "friend" }, relationship !== "friend")}
                ${button("Foe", "setRelationship", { target: t.id, type: "foe" }, relationship !== "foe")}
              </div>
            </div>
            ${(t.relics && t.relics.length > 0) ? `
            <div class="nation-toggle-section">
              <h3>National Relics</h3>
              <div class="toggle-relics">
                ${t.relics.map(r => `
                  <div class="relic-entry" title="${esc(r.name || '')} • ${esc(r.weeksRemaining || 0)} weeks remaining">
                    <img src="${esc(r.icon || '')}" class="relic-icon" alt="${esc(r.name || '')}" width="32" height="32">
                    <span class="relic-name">${esc(r.name || '')}</span>
                    <span class="relic-weeks">${r.weeksRemaining}w</span>
                  </div>
                `).join('')}
              </div>
            </div>
            ` : ''}
          </div>

          <div class="row dialog-actions">
            <button value="close">Close</button>
          </div>
        </form>`;
    }

    /* ═══════════════════════════════════════════════════════════════════════
       ALLIANCE TOGGLE CONTENT (map alliance click)
       ══════════════════════════════════════════════════════════════════════ */

    allianceToggleContent(state, targetAlliance, catalog) {
var n = state.nation;
      catalog = catalog || state.catalog || {};
var a = targetAlliance;
var isGov = n.allianceId === a.id && (a.founder === n.id || this._isAllianceGov(n, a, state));
var units = state.units || {};
var unitTypes = ["soldiers", "tanks", "aircraft", "ships", "missiles", "nukes"];
var unitLabels = { soldiers: "Soldiers", tanks: "Tanks", aircraft: "Aircraft", ships: "Ships", missiles: "Missiles", nukes: "Nukes" };
var unitRows = unitTypes.map((type) => {
var total = 0;
          for (const memberId of Object.keys(a.members || {})) {
var m = state.nations?.find((x) => x.id === memberId);
            if (m && m.militaryUnits?.[type]?.owned) total += m.militaryUnits[type].owned;
          }
          return `<tr><td>${esc(unitLabels[type])}</td><td>${number(total)}</td></tr>`;
        }).join("");
var memberRows = Object.entries(a.members || {})
          .map(([memberId, role]) => {
var member = state.nations?.find((x) => x.id === memberId);
            if (!member) return "";
            // role may be a string (role key) or an object; alliance templates hold role defs
var roleName = (catalog?.allianceTemplates?.[a.government]?.roles || [])
              .find((r) => r.id === (typeof role === "object" ? role.role : role))?.name
              || (typeof role === "object" ? role.role : role)
              || "Member";
            return `<tr><td>${esc(member.name)}</td><td>${esc(roleName)}</td><td>${number(member.population || 0)}</td></tr>`;
          })
          .join("");
var treatyRows = (state.treaties || [])
          .filter((t) => (t.from === a.id || t.to === a.id) && t.status === "active")
          .map((t) => {
var otherId = t.from === a.id ? t.to : t.from;
var other = state.nations?.find((x) => x.id === otherId);
            return `<tr><td>${esc(catalog?.treatyTypes?.[t.type]?.name || human(t.type))}</td><td>${esc(other ? other.name : "Unknown")}</td></tr>`;
          })
          .join("");

        return `<form method="dialog" id="alliance-toggle-modal-form">
          <div class="modal-eyebrow">Alliance Profile</div>
          <h2 id="nation-dialog-title">${esc(a.name)}</h2>

          <div class="alliance-toggle-info">
            <div class="alliance-toggle-name">${esc(a.name)}</div>
            <div class="alliance-toggle-desc">${esc(a.description || "No description")}</div>
            <div class="alliance-toggle-gov">${esc(catalog?.allianceTemplates?.[a.government]?.name || a.government)}</div>
            <div class="alliance-toggle-members">${Object.keys(a.members || {}).length} / 6 members</div>
            <div class="alliance-toggle-treasury">${money(a.treasury || 0)} treasury</div>
          </div>

          <div class="nation-toggle-details">
            <div class="nation-toggle-section">
              <h3>Members</h3>
              <table class="toggle-unit-table">${memberRows || '<tr><td colspan="3" class="empty">No members</td></tr>'}</table>
            </div>
            <div class="nation-toggle-section">
              <h3>Treaties</h3>
              <table class="toggle-unit-table">${treatyRows || '<tr><td colspan="2" class="empty">No active treaties</td></tr>'}</table>
            </div>
            <div class="nation-toggle-section">
              <h3>Alliance Units</h3>
              <table class="toggle-unit-table">${unitRows}</table>
            </div>
          </div>

          <div class="nation-toggle-actions">
            ${button("Message Alliance", "openAllianceMessage", { target: a.id }, true)}
            ${button("Declare War on Alliance", "declareWarAlliance", { target: a.id }, isGov && n.allianceId !== a.id, "danger")}
            ${button("Propose Treaty", "proposeTreatyAlliance", { target: a.id }, isGov)}
          </div>

          <div class="row dialog-actions">
            <button value="close">Close</button>
          </div>
        </form>`;
    }

    /* ═══════════════════════════════════════════════════════════════════════
       DECLARE WAR MODAL
       ══════════════════════════════════════════════════════════════════════ */

    declareWarModalContent(state, targetNationId, catalog) {
var n = state.nation;
      catalog = catalog || state.catalog || {};
var target = state.nations?.find((x) => x.id === targetNationId);
var casusOptions = CASUS_BELLI.map((c) => `<option value="${esc(c.key)}">${esc(c.label)}</option>`).join("");
var warTypeOptions = WAR_TYPES.map((w) => `<option value="${esc(w.key)}">${esc(w.label)}</option>`).join("");

        return `<form id="declare-war-modal-form">
          <div class="modal-eyebrow">Declare War</div>
          <h2 id="nation-dialog-title">Declare War on ${esc(target?.name || "Unknown")}</h2>

          <div class="modal-form-group">
            <label for="map-casus-belli">Casus Belli <span class="map-req">*</span></label>
            <select id="map-casus-belli" name="casusBelli" required>${casusOptions}</select>
          </div>

          <div class="modal-form-group">
            <label for="map-war-type">War Type <span class="map-req">*</span></label>
            <select id="map-war-type" name="warType" required>${warTypeOptions}</select>
          </div>

          <div class="modal-form-group">
            <label for="map-war-reason">Reason <span class="map-req">*</span></label>
            <input id="map-war-reason" name="reason" type="text" required maxlength="300"
                   placeholder="Reason for declaring war">
          </div>

          <div class="map-reasons">
            <p class="muted">Declaring war will create a 15-minute preparation window before combat begins.</p>
            ${target ? `<p class="muted">Target: ${esc(target.name)} (Level ${target.level || 1})</p>` : ""}
          </div>

          <div class="row dialog-actions">
            <button value="cancel">Cancel</button>
            <button class="primary danger" data-action="declareWar">Declare War</button>
          </div>
        </form>`;
    }

    /* ═══════════════════════════════════════════════════════════════════════
       PROPOSE TREATY MODAL
       ══════════════════════════════════════════════════════════════════════ */

    proposeTreatyModalContent(state, targetNationId, catalog) {
var n = state.nation;
      catalog = catalog || state.catalog || {};
var target = state.nations?.find((x) => x.id === targetNationId);
var treatyOptions = TREATY_TYPES.map((t) => `<option value="${esc(t.key)}">${esc(t.label)} — ${esc(t.desc)}</option>`).join("");

        return `<form id="propose-treaty-modal-form" data-command="treatyPropose">
          <div class="modal-eyebrow">Propose Treaty</div>
          <h2 id="nation-dialog-title">Propose Treaty to ${esc(target?.name || "Unknown")}</h2>

          <input type="hidden" name="target" value="${esc(targetNationId)}">

          <div class="modal-form-group">
            <label for="map-treaty-type">Treaty Type <span class="map-req">*</span></label>
            <select id="map-treaty-type" name="type" required>${treatyOptions}</select>
          </div>

          <div class="modal-form-group">
            <label for="map-treaty-compensation">Compensation ($)</label>
            <input id="map-treaty-compensation" name="compensation" type="number" value="0" min="0" max="1000000000"
                   placeholder="0">
          </div>

          <div class="modal-form-group treaty-duration-group">
            <label for="map-treaty-duration">Duration (real days, 0 = permanent)</label>
            <input id="map-treaty-duration" name="duration" type="number" value="7" min="0" max="30"
                   placeholder="7">
          </div>

          <div class="map-reasons">
            <p class="muted">Both nations must accept the treaty for it to take effect.</p>
            ${target ? `<p class="muted">Target: ${esc(target.name)}</p>` : ""}
          </div>

          <div class="row dialog-actions">
            <button value="cancel">Cancel</button>
            <button class="primary" data-action="treatyPropose">Propose Treaty</button>
          </div>
        </form>`;
    }

    /* ═══════════════════════════════════════════════════════════════════════
       LAUNCH ATTACK MODAL
       ══════════════════════════════════════════════════════════════════════ */


    /* ═══════════════════════════════════════════════════════════════════════
       HELPERS
       ══════════════════════════════════════════════════════════════════════ */

    _isAllianceGov(nation, alliance, state) {
      if (!nation || !alliance) return false;
      if (alliance.founder === nation.id) return true;
      // members is a plain object {nationId: roleKey} from the server
var roleKey = alliance.members?.[nation.id];
      if (!roleKey) return false;
var roles = alliance.permissions || [];
      if (roles.includes("all")) return true;
      // Check via allianceTemplates in world state
      return false;
    }
}

window.MapModals = new MapModalsSystem();




