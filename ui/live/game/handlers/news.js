"use strict";
(function () {
  var G = window.GameUI, S = G.S;

  G.on("click", async (event, target, G) => {
    if (target.dataset.action === "newsCreate") {
      S.newsModalArticle = null;
      S.newsModalArticleId = null;
      S.newsReactionDraft = null;
      S.modalMode = "newsEditor";
      G.fn.renderModal();
      G.fn.initNewsEditor();
      return true;
    }
    if (target.dataset.action === "newsEdit") {
      const { id } = JSON.parse(target.dataset.payload);
      S.newsModalArticle = S.state.articles.find((a) => a.id === id) || null;
      S.newsModalArticleId = id;
      S.newsReactionDraft = null;
      S.modalMode = "newsEditor";
      G.fn.renderModal();
      G.fn.initNewsEditor();
      return true;
    }
    if (target.dataset.action === "newsDelete") {
      const { id } = JSON.parse(target.dataset.payload);
      var confirmed = await G.fn.confirmCommand("newsArticleDelete", { id });
      if (!confirmed) return true;
      await G.fn.command("deleteArticle", { id });
      return true;
    }
    if (target.dataset.action === "newsReact") {
      const { id } = JSON.parse(target.dataset.payload);
      var article = S.state.articles.find((a) => a.id === id);
      if (!article) return true;
      S.newsModalArticleId = id;
      S.newsModalCommentId = null;
      S.newsModalTargetType = "article";
      S.newsReactionDraft = article.reactions?.[S.state.nation.id] || {
        sentiment: null,
        reaction: null,
        emojis: {},
      };
      S.modalMode = "newsReaction";
      G.fn.renderModal();
      return true;
    }
    if (target.dataset.action === "newsCommentReact") {
      const { articleId, commentId } = JSON.parse(target.dataset.payload);
      var article = S.state.articles.find((a) => a.id === articleId);
      var comment = article && article.comments.find((c) => c.id === commentId);
      if (!comment) return true;
      S.newsModalArticleId = articleId;
      S.newsModalCommentId = commentId;
      S.newsModalTargetType = "comment";
      S.newsReactionDraft = comment.reactions?.[S.state.nation.id] || {
        sentiment: null,
        reaction: null,
        emojis: {},
      };
      S.modalMode = "newsReaction";
      G.fn.renderModal();
      return true;
    }
    if (target.dataset.action === "newsEditComment") {
      const { commentId } = JSON.parse(target.dataset.payload);
      var foundArticleId = null;
      var comment = null;
      for (const a of S.state.articles) {
        var c = a.comments.find((x) => x.id === commentId);
        if (c) {
          foundArticleId = a.id;
          comment = c;
          break;
        }
      }
      if (!comment) return true;
      S.newsModalArticleId = foundArticleId;
      S.newsModalCommentId = commentId;
      S.newsReactionDraft = null;
      S.modalMode = "newsComment";
      G.fn.renderModal();
      return true;
    }
    if (target.dataset.action === "filterNewsCat") {
      try {
        var filterPayload = JSON.parse(target.dataset.payload || '{}');
        sessionStorage.setItem('newsCategoryFilter', filterPayload.cat || 'all');
        G.fn.render(false);
      } catch(e) {}
      return true;
    }
    return false;
  });

  G.on("dialog", async (event, target, G) => {
    if (target.dataset.action === "newsReactSetSentiment") {
      const { type } = JSON.parse(target.dataset.payload);
      var d = S.newsReactionDraft || { sentiment: null, reaction: null, emojis: {} };
      if (d.sentiment?.type === type) d.sentiment = null;
      else d.sentiment = { type, rating: 1 };
      S.newsReactionDraft = d;
      G.fn.renderModal();
      return true;
    }
    if (target.dataset.action === "newsReactSetReaction") {
      const { type } = JSON.parse(target.dataset.payload);
      var d = S.newsReactionDraft || { sentiment: null, reaction: null, emojis: {} };
      if (d.reaction?.type === type) d.reaction = null;
      else d.reaction = { type, rating: 1 };
      S.newsReactionDraft = d;
      G.fn.renderModal();
      return true;
    }
    if (target.dataset.action === "newsReactClearSentiment") {
      var d = S.newsReactionDraft || { sentiment: null, reaction: null, emojis: {} };
      d.sentiment = null;
      S.newsReactionDraft = d;
      G.fn.renderModal();
      return true;
    }
    if (target.dataset.action === "newsReactSetLevel") {
      const { group, type, level } = JSON.parse(target.dataset.payload);
      var key = group === "reaction" ? "reaction" : "sentiment";
      var d = S.newsReactionDraft || { sentiment: null, reaction: null, emojis: {} };
      if (d[key]?.type === type) d[key].rating = Number(level);
      else d[key] = { type, rating: Number(level) };
      S.newsReactionDraft = d;
      G.fn.renderModal();
      return true;
    }
    if (target.dataset.action === "newsReactClearReaction") {
      var d = S.newsReactionDraft || { sentiment: null, reaction: null, emojis: {} };
      d.reaction = null;
      S.newsReactionDraft = d;
      G.fn.renderModal();
      return true;
    }
    if (target.dataset.action === "newsReactToggleEmoji") {
      const { emoji } = JSON.parse(target.dataset.payload);
      var d = S.newsReactionDraft || { sentiment: null, reaction: null, emojis: {} };
      d.emojis = d.emojis || {};
      if (d.emojis[emoji]) delete d.emojis[emoji];
      else d.emojis[emoji] = true;
      S.newsReactionDraft = d;
      G.fn.renderModal();
      return true;
    }
    if (target.dataset.action === "newsReactSave") {
      var dlg = document.getElementById("nation-dialog");
      var id = dlg.querySelector('input[name="id"]').value;
      var targetType = dlg.querySelector('input[name="targetType"]').value;
      var commentId = dlg.querySelector('input[name="commentId"]');
      var reaction = S.newsReactionDraft || { sentiment: null, reaction: null, emojis: {} };
      if (targetType === "comment") {
        await G.fn.command("react", { id, commentId: commentId.value, targetType: "comment", reaction });
      } else {
        await G.fn.command("react", { id, targetType: "article", reaction });
      }
      G.fn.closeModal();
      return true;
    }
    if (target.dataset.action === "newsArticleSave") {
      var dlg = document.getElementById("nation-dialog");
      var editor = dlg.querySelector("#news-editor");
      var idField = dlg.querySelector('input[name="id"]');
      var titleField = dlg.querySelector('input[name="title-field"]');
      var categoryField = dlg.querySelector('select[name="category-field"]');
      var isEdit = !!idField.value;
      if (isEdit) {
        await G.fn.command("editArticle", {
          id: idField.value,
          title: titleField.value,
          body: editor.innerHTML,
        });
      } else {
        await G.fn.command("article", {
          title: titleField.value,
          body: editor.innerHTML,
          category: categoryField.value,
        });
      }
      G.fn.closeModal();
      return true;
    }
    if (target.dataset.action === "newsArticleDelete") {
      var dlg = document.getElementById("nation-dialog");
      var id = dlg.querySelector('input[name="id"]').value;
      var confirmed = await G.fn.confirmCommand("newsArticleDelete", { id });
      if (!confirmed) return true;
      await G.fn.command("deleteArticle", { id });
      G.fn.closeModal();
      return true;
    }
    if (target.dataset.action === "newsCommentSave") {
      var dlg = document.getElementById("nation-dialog");
      var bodyField = dlg.querySelector('textarea[name="body-field"]');
      var idField = dlg.querySelector('input[name="id"]');
      var commentIdField = dlg.querySelector('input[name="commentId"]');
      var isEdit = !!commentIdField?.value;
      if (isEdit) {
        await G.fn.command("newsCommentEdit", {
          articleId: idField.value,
          commentId: commentIdField.value,
          body: bodyField.value,
        });
      } else {
        await G.fn.command("comment", { id: idField.value, body: bodyField.value });
      }
      G.fn.closeModal();
      return true;
    }
    if (target.dataset.action === "newsCommentDelete") {
      const { commentId } = JSON.parse(target.dataset.payload);
      var article = S.state.articles.find((a) => a.comments.some((c) => c.id === commentId));
      var articleId = article?.id;
      var confirmed = await G.fn.confirmCommand("newsCommentDelete", { commentId });
      if (!confirmed) return true;
      await G.fn.command("newsCommentDelete", { articleId, commentId });
      G.fn.closeModal();
      return true;
    }
    if (target.dataset.editor) {
      var dlg = document.getElementById("nation-dialog");
      var editor = dlg.querySelector("#news-editor");
      if (!editor) return true;
      editor.focus({ preventScroll: true });
      var cmd = target.dataset.editor;
      if (cmd === "foreColorPicker") {
        var picker = dlg.querySelector('input[data-editor="foreColor"]');
        document.execCommand("foreColor", false, picker.value);
      } else if (cmd === "insertImage") {
        var fileInput = dlg.querySelector("#news-editor-file");
        fileInput.value = "";
        fileInput.click();
        return true;
      } else {
        document.execCommand(cmd, false, undefined);
      }
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (event.target.id === "news-editor-file") {
      var file = event.target.files?.[0];
      if (!file) return true;
      if (!file.type.startsWith("image/")) {
        G.fn.notice("Please select an image file.", true);
        return true;
      }
      var reader = new FileReader();
      reader.onload = () => {
        var dlg = document.getElementById("nation-dialog");
        var editor = dlg.querySelector("#news-editor");
        if (!editor) return;
        editor.focus({ preventScroll: true });
        document.execCommand("insertImage", false, reader.result);
      };
      reader.readAsDataURL(file);
      return true;
    }
    return false;
  });

  G.on("change", async (event, target, G) => {
    if (event.target.matches("[data-editor]")) {
      var dlg = document.getElementById("nation-dialog");
      var editor = dlg.querySelector("#news-editor");
      if (!editor) return true;
      editor.focus({ preventScroll: true });
      var target = event.target;
      if (target.matches('select[data-editor="fontName"]'))
        document.execCommand("fontName", false, target.value);
      else if (target.matches('select[data-editor="fontSize"]'))
        document.execCommand("fontSize", false, target.value);
      else if (target.matches('input[data-editor="foreColor"]'))
        document.execCommand("foreColor", false, target.value);
      return true;
    }
    return false;
  });
})();
