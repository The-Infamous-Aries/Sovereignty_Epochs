with open("ui/components/modals/nation-modals.js", "r", encoding="utf-8") as f:
    raw = f.read()

new_modals = r"""
/* ═══════════════════════════════════════════════════════════════════════════
   PET MODAL (header pet picker)
   ═══════════════════════════════════════════════════════════════════════════ */

function petModalContent(state) {
var n = state.nation;
var petIcons = state.catalog?.pets || ['Cat', 'Dog', 'Eagle', 'Lion', 'Wolf', 'Dragon'];
var options = ['none'].concat(petIcons.filter(function(p){ return p && p !== 'None'; }));

  return `<form method="dialog" id="pet-modal-form">
    <div class="modal-eyebrow">National Pet</div>
    <h2 id="nation-dialog-title">Choose Your Pet</h2>
    <p class="muted">Cosmetic selection shown in your nation header. No gameplay effect.</p>

    <div class="modal-section">
      <div class="culture-grid">
        ${options.map(function(pet){
var isNone = pet === 'none';
var selected = isNone
              ? (!n.nationalPet || n.nationalPet === 'None' || n.nationalPet === 'none')
              : (n.nationalPet === pet);
var icon = isNone ? '\u{1f6ab}' : getPetIcon(pet);
var label = isNone ? 'No Pet' : pet;
          return `<label class="culture-item ${selected ? 'selected' : ''}">
            <input type="radio" name="nationalPet" value="${esc(pet)}" ${selected ? 'checked' : ''}>
            <span class="culture-icon">${esc(icon)}</span><span class="culture-label">${esc(label)}</span>
          </label>`;
        }).join('')}
      </div>
    </div>

    <div class="row dialog-actions">
      <button type="button" value="cancel">Cancel</button>
      <button type="button" class="primary" data-action="save-pet">Save Pet</button>
    </div>
  </form>`;
}

/* ═══════════════════════════════════════════════════════════════════════════
   FOOD / WATER TYPE MODALS (from coverage cards)
   ═══════════════════════════════════════════════════════════════════════════ */

function foodTypeModalContent(state) {
var n = state.nation;
var catalog = state.catalog;
var foodOptions = catalog?.foodOptions || { pizza: 'Pizza', steak: 'Steak', cake: 'Cake', cookie: 'Cookie', burger: 'Burger', donut: 'Donut', hotdog: 'Hotdog', ramen: 'Ramen', salad: 'Salad', sushi: 'Sushi', taco: 'Taco' };

  return `<form method="dialog" id="food-type-modal-form">
    <div class="modal-eyebrow">National Food</div>
    <h2 id="nation-dialog-title">Choose Your National Food</h2>
    <p class="muted">Cosmetic selection shown on the Food Coverage card. No gameplay effect.</p>

    <div class="modal-section">
      <div class="culture-grid">
        ${Object.entries(foodOptions).map(([key, label]) => `
          <label class="culture-item ${n.nationalFood === key ? 'selected' : ''}">
            <input type="radio" name="nationalFood" value="${esc(key)}" ${n.nationalFood === key ? 'checked' : ''}>
            <img src="${esc(catalog?.icon ? catalog.icon('Food', key) || '' : '')}" class="culture-icon" alt="${esc(label)}" onerror="this.style.display='none'">
            <span class="culture-label">${esc(label)}</span>
          </label>`).join('')}
      </div>
    </div>

    <div class="row dialog-actions">
      <button type="button" value="cancel">Cancel</button>
      <button type="button" class="primary" data-action="save-food-type">Save Food Type</button>
    </div>
  </form>`;
}

function waterTypeModalContent(state) {
var n = state.nation;
var catalog = state.catalog;
var waterOptions = catalog?.waterOptions || { water: 'Water', beer: 'Beer', coffee: 'Coffee', juice: 'Juice', milk: 'Milk', milkshake: 'Milkshake', smoothie: 'Smoothie', soda: 'Soda', wine: 'Wine', liquor: 'Liquor', 'energy-drink': 'Energy Drink' };

  return `<form method="dialog" id="water-type-modal-form">
    <div class="modal-eyebrow">National Water</div>
    <h2 id="nation-dialog-title">Choose Your National Water</h2>
    <p class="muted">Cosmetic selection shown on the Water Coverage card. No gameplay effect.</p>

    <div class="modal-section">
      <div class="culture-grid">
        ${Object.entries(waterOptions).map(([key, label]) => `
          <label class="culture-item ${n.nationalWater === key ? 'selected' : ''}">
            <input type="radio" name="nationalWater" value="${esc(key)}" ${n.nationalWater === key ? 'checked' : ''}>
            <img src="${esc(catalog?.icon ? catalog.icon('Water', key) || '' : '')}" class="culture-icon" alt="${esc(label)}" onerror="this.style.display='none'">
            <span class="culture-label">${esc(label)}</span>
          </label>`).join('')}
      </div>
    </div>

    <div class="row dialog-actions">
      <button type="button" value="cancel">Cancel</button>
      <button type="button" class="primary" data-action="save-water-type">Save Water Type</button>
    </div>
  </form>`;
}

window.NationModals = {"""

export_anchor = "\nwindow.NationModals = {"
if export_anchor in raw:
    raw = raw.replace(export_anchor, new_modals, 1)
    print("New modals inserted OK")
else:
    print("ERROR: export anchor not found")

# update export list
old_export = """window.NationModals = {
  flagModalContent,
  govReligionModalContent,
  cultureModalContent,
  edictsModalContent,
  diplomacyModalContent,
  populationDetailedModalContent,
  diseaseModalContent,
  statsModalContent
};"""

new_export = """window.NationModals = {
  flagModalContent,
  flagDesignerModalContent,
  govReligionModalContent,
  cultureModalContent,
  petModalContent,
  foodTypeModalContent,
  waterTypeModalContent,
  edictsModalContent,
  diplomacyModalContent,
  populationDetailedModalContent,
  diseaseModalContent,
  statsModalContent
};"""

# the new_modals block already added "window.NationModals = {" — the original export follows right after in new_modals
# Actually the original export list still exists after our insertion. Replace it:
if old_export in raw:
    raw = raw.replace(old_export, new_export)
    print("Export list updated OK")
else:
    # the original was "\nwindow.NationModals = {\n  flagModalContent,..." — after insertion there are two occurrences of window.NationModals = {
    # find the LAST one (the original) and replace its body
    i = raw.rfind("window.NationModals = {")
    end = raw.find("};", i)
    raw = raw[:i] + new_export + raw[end+2:]
    print("Export list rebuilt at last occurrence")

with open("ui/components/modals/nation-modals.js", "w", encoding="utf-8") as f:
    f.write(raw)
print("Stage 2 modal additions saved")
