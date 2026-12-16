"use strict";
(function () {
  var G = window.GameUI, S = G.S;

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "flagClearPattern") {
      var dlg = document.getElementById("nation-dialog");
      var designer = dlg?._flagDesigner;
      if (designer) {
        var { slot } = JSON.parse(target.dataset.payload || '{}');
        designer.clearPattern(slot);
      }
      return true;
    }
    if (target.dataset.action === "flagClearSymbol") {
      var dlg = document.getElementById("nation-dialog");
      var designer = dlg?._flagDesigner;
      if (designer) designer.clearSymbol();
      return true;
    }
    if (target.dataset.action === "flagRandomColors") {
      var dlg = document.getElementById("nation-dialog");
      var designer = dlg?._flagDesigner;
      if (designer) designer.generateRandomColors();
      return true;
    }
    if (target.dataset.action === "flagHarmoniousColors") {
      var dlg = document.getElementById("nation-dialog");
      var designer = dlg?._flagDesigner;
      if (designer) designer.generateHarmoniousColors();
      return true;
    }
    if (target.dataset.action === "flagResetColors") {
      var dlg = document.getElementById("nation-dialog");
      var designer = dlg?._flagDesigner;
      if (designer) designer.resetColors();
      return true;
    }
    if (target.dataset.action === "openFlagDesigner") {
      var dlg = document.getElementById("nation-dialog");
      dlg.innerHTML = NationModals.flagDesignerModalContent(S.state);
      if (!dlg.open) dlg.showModal();
      // Initialize FlagDesigner after the modal is rendered
      if (window.FlagDesigner) {
        var root = document.getElementById("flag-designer-root");
        if (root && !root.querySelector('.flag-designer')) {
          var designer = new window.FlagDesigner();
          root.appendChild(designer.element);
          dlg._flagDesigner = designer;
          try {
            if (S.state.nation.flag) {
              designer.loadFlagData(S.state.nation.flag);
            }
          } catch (e) {}
          designer.updatePreview();
        }
      }
      if (!dlg.open) dlg.showModal();
      return true;
    }
    if (target.dataset.action === "save-flag") {
      var dlg = document.getElementById("nation-dialog");
      var fileInput = dlg.querySelector('input[name="flagFile"]');
      var file = fileInput?.files?.[0];
      if (file) {
        try {
          var flagDataUrl = await G.fn.downscaleFlagImage(file);
          await G.fn.command("setFlag", { type: "uploaded", data: flagDataUrl, name: file.name });
          dlg.close();
          G.fn.render(false);
        } catch (err) {
          G.fn.notice(err.message || "Could not save flag image", true);
        }
      } else {
        // Check for flag builder design
        var stripeCount = dlg.querySelector('select[name="stripeCount"]')?.value;
        var stripeOrientation = dlg.querySelector('select[name="stripeOrientation"]')?.value;
        if (stripeCount && stripeOrientation) {
          await G.fn.command("setFlag", { type: "designed", stripeCount, stripeOrientation });
          dlg.close();
          G.fn.render(false);
        }
      }
      return true;
    }
    if (target.dataset.action === "flagDesignerSave") {
      var dlg = document.getElementById("nation-dialog");
      var designer = dlg._flagDesigner;
      if (!designer) {
        alert("Flag designer not initialized.");
        return true;
      }
      var flagData = designer.getFlagData();
      if (flagData.type === 'uploaded') {
        await G.fn.command("setFlag", { type: "uploaded", data: flagData.data, name: "custom-flag.png" });
      } else {
        // Designed-flag saves are Elite-active only (server enforces too);
        // uploading above stays free for everyone.
        var flagEliteActive = !!(S.state.market && S.state.market.elite && S.state.market.elite.active);
        if (!flagEliteActive) {
          G.fn.notice("🔒 Saving a designed flag requires active Elite. Uploading a flag image is free.", true);
          return true;
        }
        var d = flagData.data;
        await G.fn.command("setFlag", {
          type: "designed",
          stripeCount: d.stripeCount || 1,
          stripeOrientation: d.stripeOrientation || "horizontal",
          colors: d.colors || [],
          background: d.background,
          pattern1: d.pattern1,
          pattern1Color: d.pattern1Color,
          pattern2: d.pattern2,
          pattern2Color: d.pattern2Color,
          symbol: d.symbol,
          symbolColor: d.symbolColor,
          symbolSize: d.symbolSize,
          layers: d.layers,
          hiddenLayers: d.hiddenLayers || [],
        });
      }
      dlg.close();
      G.fn.render(false);
      return true;
    }
    return false;
  });

  G.on("dialog", async (event, target, G) => {
    if (target.dataset.action === "flagDesignPreview") {
      var dlg = document.getElementById("nation-dialog");
      var count = Number(dlg.querySelector('select[name="stripeCount"]')?.value || 3);
      var orientation = dlg.querySelector('select[name="stripeOrientation"]')?.value || 'horizontal';
      var colors = [];
      dlg.querySelectorAll('input[name^="flagColor"]').forEach((inp) => colors.push(inp.value));
      var flag = { type: 'designed', stripeCount: count, stripeOrientation: orientation, colors };
      dlg.querySelector('#flag-builder-canvas').innerHTML = designedFlagPreviewHTML(flag);
      return true;
    }
    if (target.dataset.action === "flagRemove") {
      var dlg = document.getElementById("nation-dialog");
      await G.fn.command("setFlag", { type: "designed", stripeCount: 1, stripeOrientation: "horizontal", colors: [] });
      dlg.innerHTML = NationModals.flagModalContent(S.state);
      return true;
    }
    if (target.dataset.action === "save-flag") {
      var dlg = document.getElementById("nation-dialog");
      var fileInput = dlg.querySelector('input[name="flagFile"]');
      var file = fileInput?.files?.[0];
      if (file) {
        try {
          var flagDataUrl = await G.fn.downscaleFlagImage(file);
          await G.fn.command("setFlag", { type: "uploaded", data: flagDataUrl, name: file.name });
          dlg.close();
          G.fn.render(false);
        } catch (err) {
          G.fn.notice(err.message || "Could not save flag image", true);
        }
        return true;
      }
      var stripeCount = dlg.querySelector('select[name="stripeCount"]')?.value;
      var stripeOrientation = dlg.querySelector('select[name="stripeOrientation"]')?.value;
      var colors = [];
      dlg.querySelectorAll('input[name^="flagColor"]').forEach((inp) => colors.push(inp.value));
      if (stripeCount && stripeOrientation) {
        await G.fn.command("setFlag", { type: "designed", stripeCount, stripeOrientation, colors });
        dlg.close();
        G.fn.render(false);
      }
      return true;
    }
    return false;
  });
})();
