"use strict";
/**
 * News Tab - Sovereignty Epochs
 * Renders the full News tab content (news board + article view).
 *
 * Exports: renderNewsTab(state) -> HTML string
 */

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   LOCAL UI HELPERS
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

var esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[c],
  );
var human= (value) =>
  String(value)
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/^./, (c) => c.toUpperCase());
var number= (value) =>
  Number(value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 });
var date = (value) => new Date(value).toLocaleString();
var empty = (message) => `<div class="empty">${esc(message)}</div>`;
var button= (label, action, data, enabled = true, style = "primary") =>
  `<button class="${style}" data-action="${esc(action)}" data-payload="${esc(
    JSON.stringify(data),
  )}" ${!enabled ? "disabled" : ""}>${esc(label)}</button>`;
var nationName = (state, id) =>
  state?.nations?.find((n) => n.id === id)?.name || "Unknown nation";
var stripTags = (html) =>
  String(html ?? "").replace(/<[^>]*>/g, "").replace(/\s+/g, " ").trim();

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   REACTION HELPERS
   Like / dislike (sentiment group, mutually exclusive), levels 1-6.
   Wtf / lol (reaction group, mutually exclusive), levels 1-6.
   Emoji reactions (no level, additive).
   Displayed count = sum of ratings across users.
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

var SENTIMENT_TYPES = ["like", "dislike"];
var REACTION_TYPES = ["lol", "wtf"];
var THEME_EMOJIS = ["ðŸ’€", "ðŸ”¥", "ðŸŽ‰", "ðŸ’©"];
var reactionStats = (reactions) => {
var stats = { like: 0, dislike: 0, lol: 0, wtf: 0, emojis: {}, users: 0 };
  if (!reactions) return stats;
  for (const [, userReaction] of Object.entries(reactions)) {
    if (!userReaction) continue;
    stats.users++;
    if (userReaction.sentiment) {
      if (userReaction.sentiment.type === "like")
        stats.like += Number(userReaction.sentiment.rating) || 0;
      else if (userReaction.sentiment.type === "dislike")
        stats.dislike += Number(userReaction.sentiment.rating) || 0;
    }
    if (userReaction.reaction) {
      if (userReaction.reaction.type === "lol")
        stats.lol += Number(userReaction.reaction.rating) || 0;
      else if (userReaction.reaction.type === "wtf")
        stats.wtf += Number(userReaction.reaction.rating) || 0;
    }
    if (userReaction.emojis) {
      for (const emoji of Object.keys(userReaction.emojis)) {
        stats.emojis[emoji] = (stats.emojis[emoji] || 0) + 1;
      }
    }
  }
  return stats;
};
var userReaction = (reactions, nationId) => {
  if (!reactions || !nationId || !reactions[nationId]) return null;
  return reactions[nationId];
};

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   REACTION BADGES
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
var reactionBadge = (label, value, active = false) =>
  `<span class="news-reaction ${active ? "active" : ""}" title="${esc(label)}">${esc(label)} ${number(value)}</span>`;
var reactionRow = (state, article, nationId) => {
var stats = reactionStats(article.reactions);
var mine = userReaction(article.reactions, nationId);
var mineSentiment = mine && mine.sentiment ? mine.sentiment.type : null;
var mineReaction = mine && mine.reaction ? mine.reaction.type : null;
  return `<div class="news-reactions">
    ${reactionBadge("Like", stats.like, mineSentiment === "like")}
    ${reactionBadge("Dislike", stats.dislike, mineSentiment === "dislike")}
    ${reactionBadge("Lol", stats.lol, mineReaction === "lol")}
    ${reactionBadge("Wtf", stats.wtf, mineReaction === "wtf")}
    ${Object.entries(stats.emojis)
      .map(
        ([emoji, count]) =>
          `<span class="news-reaction news-emoji ${mine && mine.emojis && mine.emojis[emoji] ? "active" : ""}" title="${esc(emoji)}">${emoji} ${number(count)}</span>`,
      )
      .join("")}
    <button class="section news-react-btn" data-action="newsReact" data-payload="${esc(
      JSON.stringify({ id: article.id }),
    )}">React</button>
  </div>`;
};

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   NEWS BOARD â€” post card
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
var postCard = (state, article) => {
var nationId = state.nation.id;
var stats = reactionStats(article.reactions);
var totalEmoji = Object.values(stats.emojis).reduce((a, b) => a + b, 0);
  return `<article class="news-post card" data-list-item data-status="${article.author === nationId ? "mine" : "other"}" data-section="${esc(article.category)}" data-search="${esc(article.title + " " + stripTags(article.body) + " " + nationName(state, article.author))}">
    <div class="eyebrow">${esc(article.category)}</div>
    <h2 class="news-title section">${esc(article.title)}</h2>
    <div class="news-meta">By ${esc(nationName(state, article.author))} ï¿½ ${date(article.createdAt)}${article.editedAt ? " ï¿½ Edited " + date(article.editedAt) : ""}</div>
    <p class="news-preview">${esc(stripTags(article.body).slice(0, 300))}${stripTags(article.body).length > 300 ? "â€¦" : ""}</p>
    <div class="news-stats">
      <span class="news-stat"><strong>${number(stats.like)}</strong> likes</span>
      <span class="news-stat"><strong>${number(stats.dislike)}</strong> dislikes</span>
      <span class="news-stat"><strong>${number(stats.lol)}</strong> lols</span>
      <span class="news-stat"><strong>${number(stats.wtf)}</strong> wtfs</span>
      <span class="news-stat"><strong>${number(article.comments.length)}</strong> comments</span>
    </div>
    <div class="row spread news-actions section">
      <button data-view="article" data-value="${article.id}">Read article ?</button>
      ${reactionRow(state, article, nationId)}
      ${article.author === nationId
        ? `${button("Edit", "newsEdit", { id: article.id })}${button("Delete", "newsDelete", { id: article.id }, true, "danger")}`
        : ""}
    </div>
  </article>`;
};

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   COMMENT CARD
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */
var commentCard = (state, comment, articleId) => {
var nationId = state.nation.id;
var stats = reactionStats(comment.reactions);
var mine = userReaction(comment.reactions, nationId);
var mineSentiment = mine && mine.sentiment ? mine.sentiment.type : null;
var mineReaction = mine && mine.reaction ? mine.reaction.type : null;
  return `<div class="news-comment card" data-comment-id="${esc(comment.id)}">
    <div class="news-comment-meta">${esc(nationName(state, comment.author))} ï¿½ ${date(comment.createdAt)}${comment.editedAt ? " ï¿½ Edited" : ""}</div>
    <div class="news-comment-body">${esc(comment.body)}</div>
    <div class="news-comment-reactions">
      ${reactionBadge("Like", stats.like, mineSentiment === "like")}
      ${reactionBadge("Dislike", stats.dislike, mineSentiment === "dislike")}
      ${reactionBadge("Lol", stats.lol, mineReaction === "lol")}
      ${reactionBadge("Wtf", stats.wtf, mineReaction === "wtf")}
      ${Object.entries(stats.emojis)
        .map(
          ([emoji, count]) =>
            `<span class="news-reaction news-emoji ${mine && mine.emojis && mine.emojis[emoji] ? "active" : ""}" title="${esc(emoji)}">${emoji} ${number(count)}</span>`,
        )
        .join("")}
      <button class="section news-comment-react-btn" data-action="newsCommentReact" data-payload="${esc(JSON.stringify({ articleId, commentId: comment.id }))}">React</button>
    </div>
    <div class="news-comment-actions row section">
      ${comment.author === nationId
        ? `${button("Edit", "newsEditComment", { commentId: comment.id })}${button("Delete", "newsDeleteComment", { commentId: comment.id }, true, "danger")}`
        : ""}
    </div>
  </div>`;
};

/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
   RENDER NEWS TAB
   â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */

function renderNewsTab(state) {
var n = state.nation;
var articleId = state.articleId;
var article = articleId ? state.articles.find((a) => a.id === articleId) : null;
var masthead = `<header class="news-masthead"><div class="eyebrow">Independent voices from every nation</div><h1>The Dominion Herald</h1><div class="eyebrow">Year ${Math.floor(state.day / 360) + 1} ï¿½ Day ${(state.day % 360) + 1} &nbsp; / &nbsp; World news & opinion</div></header>`;
var formComment = (aid) =>
    `<form id="news-comment-form" data-command="comment"><input type="hidden" name="id" value="${esc(aid)}"><textarea name="body" placeholder="Write your commentâ€¦" required maxlength="2000"></textarea><div class="form-footer"><button class="primary">Post comment</button></div></form>`;

  if (article) {
var mine = article.author === n.id;
var stats = reactionStats(article.reactions);
var mineReaction = userReaction(article.reactions, n.id);
var reactionSummary = `<div class="news-reaction-summary">${reactionBadge("Like", stats.like)}${reactionBadge("Dislike", stats.dislike)}${reactionBadge("Lol", stats.lol)}${reactionBadge("Wtf", stats.wtf)}${Object.entries(stats.emojis)
      .map(([emoji, count]) => `<span class="news-reaction news-emoji">${emoji} ${number(count)}</span>`)
      .join("")}</div>`;
var yourReaction = mineReaction
      ? `<div class="news-your-reaction muted">Your reaction: ${mineReaction.sentiment ? mineReaction.sentiment.type + " " + mineReaction.sentiment.rating : ""}${mineReaction.reaction ? " Â· " + mineReaction.reaction.type + " " + mineReaction.reaction.rating : ""}${mineReaction.emojis ? " Â· " + Object.keys(mineReaction.emojis).join(", ") : ""}</div>`
      : "";
    return `${masthead}<button data-view="article" data-value="">? Back to the newsroom</button><div class="two-column section"><article class="card news-article"><div class="eyebrow">${esc(article.category)}</div><h1 class="section">${esc(article.title)}</h1><div class="article-meta">By ${esc(nationName(state, article.author))} ï¿½ ${date(article.createdAt)}${article.editedAt ? " ï¿½ Edited " + date(article.editedAt) : ""}</div><div class="article-body news-body">${article.body}</div><div class="news-article-actions row section">${reactionSummary}${yourReaction}<button class="section" data-action="newsReact" data-payload="${esc(JSON.stringify({ id: article.id }))}">React ?</button>${mine ? `${button("Edit", "newsEdit", { id: article.id })}${button("Delete", "newsDelete", { id: article.id }, true, "danger")}` : ""}</div></article><section class="card news-comments"><h3>Discussion ï¿½ ${article.comments.length}</h3>${article.comments.length ? article.comments.map((c) => commentCard(state, c, article.id)).join("") : '<p class="muted">Start the conversation.</p>'}<div class="news-comment-form section">${formComment(article.id)}</div></section></div>`;
  }

  return `${masthead}<div class="two-column"><section class="stack news-board">${state.articles.length ? state.articles.map((a) => postCard(state, a)).join("") : empty("The presses are ready. Publish the first story from your nation.")}</section><aside class="card" style="align-self:start"><h2>Publish an article</h2><p class="muted">Share reporting, announcements, analysis, or an opinion with the world.</p>${button("Write a post", "newsCreate")}<p class="help">Articles are visible to every nation. You can edit or delete your own stories.</p></aside></div>`;
}

window.renderNewsTab = renderNewsTab;





/* Task 8: News Tab Overhaul â€” filter chips, banner, 2-column grid */
function renderNewsTabOverhaul(state) {
  var articleId = state.articleId;
  if (articleId) {
    var orig = renderNewsTabOverhaul._orig(state);
    return '<div class="news-article-back"><button data-view="article" data-value="">&#8592; Back to News</button></div>' + orig;
  }
  var activeCat = (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('newsCategoryFilter')) || 'all';
  var allA = state.articles || [];
  var filtered = activeCat === 'all' ? allA : allA.filter(function(a){return a.category === activeCat;});
  var cats = ['all','world','alliance','nation','announcement'];
  var filterHtml = '<div class="news-filter-chips">';
  cats.forEach(function(c) {
    var lbl = c === 'all' ? 'All' : c.charAt(0).toUpperCase() + c.slice(1);
    var payload = JSON.stringify({cat: c});
    var active = c === activeCat ? ' active' : '';
    filterHtml += '<button class="news-filter-chip' + active + '" data-action="filterNewsCat" data-payload=\'' + payload + '\'>' + lbl + '</button>';
  });
  filterHtml += '</div>';
  var bannerHtml = '';
  if (filtered.length > 0) {
    var bArt = filtered[0];
    var bEx = stripTags(bArt.body || '').slice(0, 200);
    if (bEx.length === 200) bEx += '...';
    var bSt = reactionStats(bArt.reactions);
    bannerHtml = '<div class="news-banner-card" style="cursor:pointer" data-view="article" data-value="' + esc(bArt.id) + '">';
    bannerHtml += '<div class="news-banner-title">' + esc(bArt.title) + '</div>';
    bannerHtml += '<div class="news-banner-excerpt">' + esc(bEx) + '</div>';
    bannerHtml += '<div class="news-banner-meta"><span>' + esc(nationName(state, bArt.author)) + '</span>';
    bannerHtml += ' <span>' + date(bArt.createdAt) + '</span>';
    bannerHtml += ' <span class="news-cat-badge' + (bArt.category === 'world' ? ' world' : '') + '">' + esc(bArt.category || 'general') + '</span>';
    bannerHtml += ' <span>&#128077; ' + number(bSt.like) + '</span></div></div>';
  }
  var gridA = filtered.slice(bannerHtml ? 1 : 0);
  var gridHtml = '<div class="news-article-grid">';
  gridA.forEach(function(a) {
    var aSt = reactionStats(a.reactions);
    gridHtml += '<div class="news-grid-card" style="cursor:pointer" data-view="article" data-value="' + esc(a.id) + '">';
    gridHtml += '<div class="news-grid-card-title">' + esc(a.title) + '</div>';
    gridHtml += '<div class="news-grid-card-meta">';
    gridHtml += '<span>' + esc(nationName(state, a.author)) + '</span> ';
    gridHtml += '<span class="news-cat-badge' + (a.category === 'world' ? ' world' : '') + '">' + esc(a.category || 'general') + '</span> ';
    gridHtml += '<span>&#128077; ' + number(aSt.like) + '</span>';
    gridHtml += '</div></div>';
  });
  if (!gridA.length) gridHtml += '<div class="empty">No articles match this filter.</div>';
  gridHtml += '</div>';
  return filterHtml + bannerHtml + gridHtml;
}
renderNewsTabOverhaul._orig = window.renderNewsTab;
window.renderNewsTab = renderNewsTabOverhaul;
