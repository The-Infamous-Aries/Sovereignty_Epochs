with open("ui/live/game.js", "r", encoding="utf-8") as f:
    raw = f.read()

# ── 1. Repoint openFlagModal to the full FlagDesigner ──
old_flag = r'''    if (target.dataset.action === "openFlagModal") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.flagModalContent(state);
      if (!dlg.open) dlg.showModal();
      return;
    }'''

new_flag = r'''    if (target.dataset.action === "openFlagModal") {
      // Old stripe-based flag modal removed — the full FlagDesigner is the only path now.
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.flagDesignerModalContent(state);
      if (!dlg.open) dlg.showModal();
      if (window.FlagDesigner) {
var root = document.getElementById("flag-designer-root");
        if (root && !root.querySelector('.flag-designer')) {
var designer = new window.FlagDesigner();
          root.appendChild(designer.element);
          if (state.nation.flag) {
            designer.loadFlagData(state.nation.flag);
          }
          dlg._flagDesigner = designer;
        }
      }
      return;
    }'''

if old_flag in raw:
    raw = raw.replace(old_flag, new_flag)
    print("openFlagModal repointed OK")
else:
    print("ERROR: openFlagModal handler not found")

# ── 2. Add openPetModal / openFoodTypeModal / openWaterTypeModal after openCultureModal ──
old_culture = r'''    if (target.dataset.action === "openCultureModal") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.cultureModalContent(state);
      if (!dlg.open) dlg.showModal();
      return;
    }'''

new_culture = r'''    if (target.dataset.action === "openCultureModal") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.cultureModalContent(state);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openPetModal") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.petModalContent(state);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openFoodTypeModal") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.foodTypeModalContent(state);
      if (!dlg.open) dlg.showModal();
      return;
    }
    if (target.dataset.action === "openWaterTypeModal") {
var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.waterTypeModalContent(state);
      if (!dlg.open) dlg.showModal();
      return;
    }'''

if old_culture in raw:
    raw = raw.replace(old_culture, new_culture)
    print("open handlers added OK")
else:
    print("ERROR: openCultureModal handler not found")

# ── 3. Add save-pet / save-food-type / save-water-type after save-culture ──
old_save_culture = r'''    if (target.dataset.action === "save-culture") {
var dlg = document.getElementById("nation-dialog");
var food = dlg.querySelector('input[name="nationalFood"]:checked')?.value;
var water = dlg.querySelector('input[name="nationalWater"]:checked')?.value;
var pet = dlg.querySelector('input[name="nationalPet"]:checked')?.value;
var updates = [];
      if (food !== undefined) updates.push(command("nationalFood", { value: food }));
      if (water !== undefined) updates.push(command("nationalWater", { value: water }));
      if (pet && pet !== "none") updates.push(command("setNationalPet", { petIcon: pet }));
      await Promise.all(updates);
      dlg.close();
      render(false);
      return;
    }'''

new_save_culture = r'''    if (target.dataset.action === "save-culture") {
var dlg = document.getElementById("nation-dialog");
var food = dlg.querySelector('input[name="nationalFood"]:checked')?.value;
var water = dlg.querySelector('input[name="nationalWater"]:checked')?.value;
var pet = dlg.querySelector('input[name="nationalPet"]:checked')?.value;
var updates = [];
      if (food !== undefined) updates.push(command("nationalFood", { value: food }));
      if (water !== undefined) updates.push(command("nationalWater", { value: water }));
      if (pet && pet !== "none") updates.push(command("setNationalPet", { petIcon: pet }));
      await Promise.all(updates);
      dlg.close();
      render(false);
      return;
    }
    if (target.dataset.action === "save-pet") {
var dlg = document.getElementById("nation-dialog");
var pet = dlg.querySelector('input[name="nationalPet"]:checked')?.value;
      if (pet !== undefined) {
        if (pet === "none") {
          await command("setNationalPet", { petIcon: null });
        } else {
          await command("setNationalPet", { petIcon: pet });
        }
      }
      dlg.close();
      render(false);
      return;
    }
    if (target.dataset.action === "save-food-type") {
var dlg = document.getElementById("nation-dialog");
var food = dlg.querySelector('input[name="nationalFood"]:checked')?.value;
      if (food !== undefined) await command("nationalFood", { value: food });
      dlg.close();
      render(false);
      return;
    }
    if (target.dataset.action === "save-water-type") {
var dlg = document.getElementById("nation-dialog");
var water = dlg.querySelector('input[name="nationalWater"]:checked')?.value;
      if (water !== undefined) await command("nationalWater", { value: water });
      dlg.close();
      render(false);
      return;
    }'''

if old_save_culture in raw:
    raw = raw.replace(old_save_culture, new_save_culture)
    print("save handlers added OK")
else:
    print("ERROR: save-culture handler not found")

with open("ui/live/game.js", "w", encoding="utf-8") as f:
    f.write(raw)
print("game.js patched")
