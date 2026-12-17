import re

with open("ui/components/tabs/nation-tab.js", "r", encoding="utf-8") as f:
    raw = f.read()

GOV_EMOJI = "\U0001F3DB\uFE0F"
REL_EMOJI = "\U0001F54C"

# STEP A: header right-col
old_right_col = r"""        <div class="nation-right-col">
          <div class="nation-name-row">
            <h1 class="nation-name-display" id="nation-name-display">${esc(n.name)}</h1>
            <button class="icon-btn" data-action="editNationName" title="Edit nation name">&#9998;</button>
          </div>
          <div class="nation-ruler-row">
            <span class="nation-ruler-label">Ruler:</span>
            <span class="nation-ruler-value" id="nation-ruler-display">${esc(n.leader)}</span>
            <button class="icon-btn" data-action="editRulerName" title="Edit ruler name">&#9998;</button>
          </div>
          <div class="meta-chips">
            <span class="meta-chip gov">${esc(govDef && govDef.name || n.government)}</span>
            <span class="meta-chip rel">${esc(relDef && relDef.name || n.religion)}</span>
            <span class="nation-score-badge">&#9733; ${number(nationStats.strength || 0)} Score</span>
          </div>
          <div class="nation-flag-actions">
            ${button("Change Flag","openFlagModal",{})}
          </div>
          <div class="activity-feed">
            ${renderActivityFeed(n)}
          </div>
        </div>"""

new_right_col = r"""        <div class="nation-right-col">
          <div class="nation-name-row">
            <h1 class="nation-name-display" id="nation-name-display">${esc(n.name)}</h1>
            <button class="icon-btn" data-action="editNationName" title="Edit nation name">&#9998;</button>
          </div>
          <div class="nation-ruler-row">
            <span class="nation-ruler-label">Ruler:</span>
            <span class="nation-ruler-value" id="nation-ruler-display">${esc(n.leader)}</span>
            <button class="icon-btn" data-action="editRulerName" title="Edit ruler name">&#9998;</button>
          </div>
          <div class="nation-pet-score-row">
            <span class="nation-pet-display">
              <span class="nation-pet-icon">${(function(){ var pm={'Cat':'\u{1f431}','cat':'\u{1f431}','Dog':'\u{1f436}','dog':'\u{1f436}','Eagle':'\u{1f985}','eagle':'\u{1f985}','Lion':'\u{1f981}','lion':'\u{1f981}','Wolf':'\u{1f43a}','wolf':'\u{1f43a}','Dragon':'\u{1f409}','dragon':'\u{1f409}'}; return n.nationalPet && pm[n.nationalPet] ? pm[n.nationalPet] : (n.nationalPet && n.nationalPet !== 'None' && n.nationalPet !== 'none' ? n.nationalPet : '\u{1f43e}'); })()}</span>
              <span class="nation-pet-label">${esc(n.nationalPet && n.nationalPet !== 'None' && n.nationalPet !== 'none' ? n.nationalPet : 'No Pet')}</span>
            </span>
            <button class="icon-btn" data-action="openPetModal" title="Change pet">&#9998;</button>
            <span class="nation-score-badge">&#9733; ${number(nationStats.strength || 0)} Score</span>
          </div>
          <div class="activity-feed">
            ${renderActivityFeed(n)}
          </div>
        </div>"""

if old_right_col in raw:
    raw = raw.replace(old_right_col, new_right_col)
    print("Header right-col replaced OK")
else:
    print("WARNING: Header right-col not found!")
    i = raw.find("nation-right-col")
    print(repr(raw[i:i+700]))

# STEP B: culture section -> gov/rel dual cards
old_section_start = '    <section class="nation-section" id="nation-culture-identity-section">'
idx_start = raw.find(old_section_start)
idx_econ = raw.find('    <div id="economy"')
if idx_start >= 0 and idx_econ >= 0:
    new_section = r"""    <section class="nation-section" id="nation-gov-rel-section">
      <div class="section-title">
        <h2>Government &amp; Religion</h2>
      </div>
      <div class="govrel-dual-grid">
        <!-- Government Card -->
        <div class="govrel-big-card ${govLocked ? 'locked' : ''} ${!govChangeable ? 'cooldown' : ''} ${govDemanding ? 'demanding' : ''}">
          <div class="govrel-big-header">
            <div class="govrel-big-icon">${icon("Government", n.government) || esc(govDef?.icon || 'GOVEMOJI')}</div>
            <div class="govrel-big-label">Government</div>
          </div>
          <div class="govrel-big-name">${esc(govDef?.name || n.government)}</div>
          ${govDef?.fullName && govDef.fullName !== govDef.name ? '<div class="govrel-big-fullname">' + esc(govDef.fullName) + '</div>' : ''}
          <div class="govrel-big-desc">${esc(govDef?.description || '')}</div>
          ${govDemanding ? `
            <div class="govrel-demand">
              <span class="govrel-badge demand-badge">&#9888; Public Demand</span>
              <div class="govrel-demand-hint">${esc(govHint || '')}</div>
              <div class="govrel-demand-days">&#8987; ${Math.ceil(govDaysRemaining)} days to respond</div>
            </div>
          ` : govDef?.hints?.[0] ? `<div class="govrel-big-hint">${esc(govDef.hints[0])}</div>` : ''}
          <div class="govrel-big-effects">
            ${Object.keys(govDef?.bonuses || {}).length > 0 ? '<div class="govrel-bonuses">' + Object.entries(govDef.bonuses).map(([k, v]) => formatGovBonus(k, v)).join(' &bull; ') + '</div>' : ''}
            ${Object.keys(govDef?.penalties || {}).length > 0 ? '<div class="govrel-penalties">' + Object.entries(govDef.penalties).map(([k, v]) => formatGovPenalty(k, v)).join(' &bull; ') + '</div>' : ''}
          </div>
          <div class="govrel-big-actions">
            ${govLocked && !n.wonders?.governmentMonument
              ? '<span class="govrel-badge locked-badge">Locked by Government Statue</span>'
              : govCooldown > 0
                ? '<span class="govrel-badge cooldown-badge">Cooldown: ' + govCooldown + 'd</span>'
                : button("Change Government", "openGovModal", {}, govChangeable)}
          </div>
        </div>

        <!-- Religion Card -->
        <div class="govrel-big-card ${relLocked ? 'locked' : ''} ${!relChangeable ? 'cooldown' : ''} ${relDemanding ? 'demanding' : ''}">
          <div class="govrel-big-header">
            <div class="govrel-big-icon">${icon("Religion", n.religion) || esc(relDef?.icon || 'RELEMOJI')}</div>
            <div class="govrel-big-label">Religion</div>
          </div>
          <div class="govrel-big-name">${esc(relDef?.name || n.religion)}</div>
          ${relDef?.fullName && relDef.fullName !== relDef.name ? '<div class="govrel-big-fullname">' + esc(relDef.fullName) + '</div>' : ''}
          <div class="govrel-big-desc">${esc(relDef?.description || '')}</div>
          ${relDemanding ? `
            <div class="govrel-demand">
              <span class="govrel-badge demand-badge">&#9888; Public Demand</span>
              <div class="govrel-demand-hint">${esc(relHint || '')}</div>
              <div class="govrel-demand-days">&#8987; ${Math.ceil(relDaysRemaining)} days to respond</div>
            </div>
          ` : relDef?.hints?.[0] ? `<div class="govrel-big-hint">${esc(relDef.hints[0])}</div>` : ''}
          <div class="govrel-big-effects">
            ${Object.keys(relDef?.bonuses || {}).length > 0 ? '<div class="govrel-bonuses">' + Object.entries(relDef.bonuses).map(([k, v]) => formatGovBonus(k, v)).join(' &bull; ') + '</div>' : ''}
            ${Object.keys(relDef?.penalties || {}).length > 0 ? '<div class="govrel-penalties">' + Object.entries(relDef.penalties).map(([k, v]) => formatGovPenalty(k, v)).join(' &bull; ') + '</div>' : ''}
          </div>
          <div class="govrel-big-actions">
            ${relLocked && !n.wonders?.religiousMonument
              ? '<span class="govrel-badge locked-badge">Locked by Religious Statue</span>'
              : relCooldown > 0
                ? '<span class="govrel-badge cooldown-badge">Cooldown: ' + relCooldown + 'd</span>'
                : button("Change Religion", "openRelModal", {}, relChangeable)}
          </div>
        </div>
      </div>
    </section>

""".replace("GOVEMOJI", GOV_EMOJI).replace("RELEMOJI", REL_EMOJI)
    raw = raw[:idx_start] + new_section + raw[idx_econ:]
    print("Culture section replaced OK")
else:
    print("WARNING: Culture section not found! start=%d econ=%d" % (idx_start, idx_econ))

# STEP C: coverage cards
def patch_coverage_card(raw, name, action, varkey):
    anchor = '<span class="coverage-name">' + name + '</span>'
    i = raw.find(anchor)
    if i < 0:
        print(name + ": anchor not found")
        return raw
    endmarker = 'population covered</div>\n        </div>'
    j = raw.find(endmarker, i)
    if j < 0:
        print(name + ": end not found")
        return raw
    card_end = j + len(endmarker)
    segment = raw[i:card_end]
    newseg = segment.replace(
        anchor,
        anchor + '\n            <span class="coverage-type-label">' + '${esc(human(n.' + varkey + ' || \'None\'))}' + '</span>'
    )
    lastdiv = newseg.rfind('</div>')
    newseg = newseg[:lastdiv] + '  <div class="coverage-actions"><button class="section coverage-change-btn" data-action="' + action + '">Change Type</button></div>\n' + newseg[lastdiv:]
    return raw[:i] + newseg + raw[card_end:]

raw = patch_coverage_card(raw, "Food Coverage", "openFoodTypeModal", "nationalFood")
raw = patch_coverage_card(raw, "Water Coverage", "openWaterTypeModal", "nationalWater")
print("openFoodTypeModal present:", "openFoodTypeModal" in raw)
print("openWaterTypeModal present:", "openWaterTypeModal" in raw)
print("formatGovBonus present:", "formatGovBonus" in raw)
print("nation-pet-score-row present:", "nation-pet-score-row" in raw)

with open("ui/components/tabs/nation-tab.js", "w", encoding="utf-8") as f:
    f.write(raw)
print("All layout changes saved")
