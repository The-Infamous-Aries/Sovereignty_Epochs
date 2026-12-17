with open("ui/components/modals/nation-modals.js", "r", encoding="utf-8") as f:
    raw = f.read()

# Replace the petModalContent with a correct implementation using server-valid keys
old_pet = r"""function petModalContent(state) {
var n = state.nation;
var petIcons = state.catalog?.pets || ['Cat', 'Dog', 'Eagle', 'Lion', 'Wolf', 'Dragon'];
var options = ['none'].concat(petIcons.filter(function(p){ return p && p !== 'None'; }));
"""

new_pet = r"""function petModalContent(state) {
var n = state.nation;
// Server (world-nation.js setNationalPetAction) only accepts these exact
// lowercase keys: none, cat, dog, eagle, lion, wolf, dragon.
var PETS = [
  { key: 'none', label: 'No Pet', icon: '\u{1f6ab}' },
  { key: 'cat', label: 'Cat', icon: '\u{1f431}' },
  { key: 'dog', label: 'Dog', icon: '\u{1f436}' },
  { key: 'eagle', label: 'Eagle', icon: '\u{1f985}' },
  { key: 'lion', label: 'Lion', icon: '\u{1f981}' },
  { key: 'wolf', label: 'Wolf', icon: '\u{1f43a}' },
  { key: 'dragon', label: 'Dragon', icon: '\u{1f409}' }
];
"""

if old_pet in raw:
    raw = raw.replace(old_pet, new_pet)
    print("pet header replaced")
else:
    print("ERROR: pet header not found")

# Replace the option-mapping inside petModalContent
old_map = r"""        ${options.map(function(pet){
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
        }).join('')}"""

new_map = r"""        ${PETS.map(function(pet){
var selected = (!n.nationalPet && pet.key === 'none') || n.nationalPet === pet.key;
          return `<label class="culture-item ${selected ? 'selected' : ''}">
            <input type="radio" name="nationalPet" value="${esc(pet.key)}" ${selected ? 'checked' : ''}>
            <span class="culture-icon">${esc(pet.icon)}</span><span class="culture-label">${esc(pet.label)}</span>
          </label>`;
        }).join('')}"""

if old_map in raw:
    raw = raw.replace(old_map, new_map)
    print("pet map replaced")
else:
    print("ERROR: pet map not found")

with open("ui/components/modals/nation-modals.js", "w", encoding="utf-8") as f:
    f.write(raw)

# ── Also fix the header pet label in nation-tab.js to capitalize the stored key ──
with open("ui/components/tabs/nation-tab.js", "r", encoding="utf-8") as f:
    tab = f.read()

old_label = """<span class="nation-pet-label">${esc(n.nationalPet && n.nationalPet !== 'None' && n.nationalPet !== 'none' ? n.nationalPet : 'No Pet')}</span>"""
new_label = """<span class="nation-pet-label">${esc(n.nationalPet && n.nationalPet !== 'None' && n.nationalPet !== 'none' ? n.nationalPet.charAt(0).toUpperCase() + n.nationalPet.slice(1) : 'No Pet')}</span>"""
if old_label in tab:
    tab = tab.replace(old_label, new_label)
    print("header label capitalized")
else:
    print("ERROR: header label not found")

with open("ui/components/tabs/nation-tab.js", "w", encoding="utf-8") as f:
    f.write(tab)
print("done")
