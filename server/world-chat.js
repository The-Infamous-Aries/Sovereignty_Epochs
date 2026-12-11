"use strict";
const { randomUUID } = require("node:crypto");
const { saveMessage, saveArticle } = require("../core/data-persistence");

const HOUR = 3_600_000;
const own = (object, key) =>
  typeof key === "string" && Object.hasOwn(object, key);
function check(condition, message) {
  if (!condition) throw new Error(message);
}
function text(value, name, max = 100, min = 1) {
  check(
    typeof value === "string" &&
      value.trim().length >= min &&
      value.trim().length <= max,
    `${name} must contain ${min}–${max} characters`,
  );
  return value.trim();
}

class ChatManager {
  constructor(world) {
    this.world = world;
  }

  sendMessage(r, data) {
    const world = this.world;
    const n = r.nation,
      id = n.id,
      now = world.clock();
    // Chat-mute enforcement (admin-moderation-system)
    if (n.mutedChat && n.mutedChat > now) {
      world.check(false, `You are muted from chat until ${new Date(n.mutedChat).toUTCString()}.`);
    }
    // Lazy expiry
    if (n.mutedChat && n.mutedChat <= now) { n.mutedChat = 0; }
    world.check(
      ["world", "alliance", "private"].includes(data.channel),
      "Invalid channel",
    );
    if (data.channel === "alliance") world.check(n.allianceId, "Join an alliance first");
    if (data.channel === "private") {
      const target = world.nation(data.target);
      world.check(
        target.player?.settings?.privacy?.allowMessages !== false,
        "Recipient does not accept private messages",
      );
    }
    // Rate limit: max 30 messages per hour per nation per channel
    const hourAgo = now - HOUR;
    const recentMessages = world.state.messages.filter(
      (m) => m.author === id && m.channel === data.channel && m.createdAt > hourAgo,
    ).length;
    world.check(recentMessages < 30, "Message rate limit exceeded (30/hour)");
    world.state.messages.push({
      id: randomUUID(),
      author: id,
      body: text(data.body, "Message", 2000),
      channel: data.channel,
      target:
        data.channel === "alliance"
          ? n.allianceId
          : data.channel === "private"
            ? data.target
            : null,
      createdAt: now,
    });
    // Track messages sent
    n.statistics.messagesSentTotal = (n.statistics.messagesSentTotal || 0) + 1;
    // Track private messages received
    if (data.channel === "private") {
      const targetNation = world.nation(data.target);
      if (targetNation) {
        targetNation.statistics.privateMessagesReceived = (targetNation.statistics.privateMessagesReceived || 0) + 1;
      }
    }
    world.tutorialTaskProgress(r, 'sendMessage', 1);
    world.state.messages = world.state.messages.slice(-2000);

    // Persist message to database
    const newMsg = world.state.messages[world.state.messages.length - 1];
    saveMessage({
      id: newMsg.id,
      authorId: newMsg.author,
      channel: newMsg.channel,
      target: newMsg.target,
      body: newMsg.body,
      createdAt: newMsg.createdAt,
    }).catch(err => console.error("Failed to persist message:", err.message));
  }

  createArticle(r, data) {
    const world = this.world;
    const n = r.nation,
      id = n.id,
      now = world.clock();
    // Forum-mute enforcement (admin-moderation-system)
    if (n.mutedForum && n.mutedForum > now) {
      world.check(false, `You are muted from posting until ${new Date(n.mutedForum).toUTCString()}.`);
    }
    if (n.mutedForum && n.mutedForum <= now) { n.mutedForum = 0; }
    world.check(
      Object.values(world.state.articles).filter(
        (a) => a.author === id && a.createdAt > now - HOUR,
      ).length < 10,
      "Limit: 10 articles per hour",
    );
    const articleId = randomUUID();
    world.state.articles[articleId] = {
      id: articleId,
      author: id,
      title: text(data.title, "Headline", 120, 3),
      body: text(data.body, "Article", 20000, 10),
      category: text(data.category, "Category", 30),
      createdAt: now,
      comments: [],
      reactions: {},
    };
    saveArticle(world.state.articles[articleId]).catch(err =>
      console.error("Failed to persist article:", err.message),
    );
    // Track news postings
    n.statistics.newsPostings = (n.statistics.newsPostings || 0) + 1;
    world.tutorialTaskProgress(r, 'postNews', 1);
    return articleId;
  }

  editArticle(r, data) {
    const world = this.world;
    const n = r.nation,
      id = n.id;
    const a = world.state.articles[data.id];
    world.check(a, "Article not found");
    world.check(
      a.author === id,
      "Only the author can edit or delete this article",
    );
    a.title = text(data.title, "Headline", 120, 3);
    a.body = text(data.body, "Article", 20000, 10);
    a.editedAt = world.clock();
    saveArticle(a).catch(err => console.error("Failed to persist article:", err.message));
  }

  deleteArticle(r, data) {
    const world = this.world;
    const n = r.nation,
      id = n.id;
    const a = world.state.articles[data.id];
    world.check(a, "Article not found");
    world.check(
      a.author === id,
      "Only the author can edit or delete this article",
    );
    saveArticle(a).catch(err => console.error("Failed to persist article deletion:", err.message));
    delete world.state.articles[data.id];
  }

  addComment(r, data) {
    const world = this.world;
    const n = r.nation,
      id = n.id,
      now = world.clock();
    // Forum-mute enforcement (admin-moderation-system)
    if (n.mutedForum && n.mutedForum > now) {
      world.check(false, `You are muted from posting until ${new Date(n.mutedForum).toUTCString()}.`);
    }
    if (n.mutedForum && n.mutedForum <= now) { n.mutedForum = 0; }
    const a = world.state.articles[data.id];
    world.check(a, "Article not found");
    world.check(a.comments.length < 500, "Comment limit reached");
    a.comments.push({
      id: randomUUID(),
      author: id,
      body: text(data.body, "Comment", 2000),
      createdAt: now,
    });
    // Track comments made
    n.statistics.newsCommentsMade = (n.statistics.newsCommentsMade || 0) + 1;
    // Track comments received (on article author)
    if (a.author !== id) {
      const authorNation = world.nation(a.author);
      if (authorNation) {
        authorNation.statistics.newsCommentsReceived = (authorNation.statistics.newsCommentsReceived || 0) + 1;
      }
    }
    saveArticle(a).catch(err => console.error("Failed to persist comment:", err.message));
  }

  editComment(r, data) {
    const world = this.world;
    const n = r.nation,
      id = n.id,
      now = world.clock();
    const a = world.state.articles[data.articleId];
    world.check(a, "Article not found");
    const c = a.comments.find((c) => c.id === data.commentId);
    world.check(c, "Comment not found");
    world.check(c.author === id, "Only the author can edit this comment");
    c.body = text(data.body, "Comment", 2000);
    c.editedAt = now;
    saveArticle(a).catch(err => console.error("Failed to persist comment:", err.message));
  }

  deleteComment(r, data) {
    const world = this.world;
    const n = r.nation,
      id = n.id;
    const a = world.state.articles[data.articleId];
    world.check(a, "Article not found");
    const idx = a.comments.findIndex((c) => c.id === data.commentId);
    world.check(idx >= 0, "Comment not found");
    const c = a.comments[idx];
    world.check(c.author === id, "Only the author can delete this comment");
    a.comments.splice(idx, 1);
    saveArticle(a).catch(err => console.error("Failed to persist comment deletion:", err.message));
  }

  addReaction(r, data) {
    const world = this.world;
    const n = r.nation,
      id = n.id;
    const a = world.state.articles[data.id];
    world.check(a, "Article not found");
    const reaction = data.reaction;
    const hasContent =
      reaction &&
      (reaction.sentiment ||
        reaction.reaction ||
        (reaction.emojis && Object.keys(reaction.emojis).length > 0));
    
    // Calculate reaction weights by type
    let sentimentWeight = 0, sentimentType = null;
    let reactionWeight = 0, reactionType = null;
    let emojiWeight = 0;
    
    if (hasContent) {
      if (reaction.sentiment && reaction.sentiment.rating) {
        sentimentWeight = Number(reaction.sentiment.rating);
        sentimentType = reaction.sentiment.type; // "like" or "dislike"
      }
      if (reaction.reaction && reaction.reaction.rating) {
        reactionWeight = Number(reaction.reaction.rating);
        reactionType = reaction.reaction.type; // "lol" or "wtf"
      }
      if (reaction.emojis) {
        emojiWeight = Object.keys(reaction.emojis).length;
      }
    }
    
    const totalWeight = sentimentWeight + reactionWeight + emojiWeight;
    
    if (data.targetType === "comment") {
      let targetArticle = null;
      let comment = null;
      for (const article of Object.values(world.state.articles)) {
        const c = article.comments.find((x) => x.id === data.commentId);
        if (c) {
          targetArticle = article;
          comment = c;
          break;
        }
      }
      world.check(comment, "Comment not found");
      comment.reactions = comment.reactions || {};
      if (hasContent) {
        comment.reactions[id] = reaction;
        // Track reactions given (weighted total)
        n.statistics.newsReactionsGivenWeight = (n.statistics.newsReactionsGivenWeight || 0) + totalWeight;
        // Track reactions given by type
        if (sentimentType === "like") n.statistics.newsReactionsGivenLike = (n.statistics.newsReactionsGivenLike || 0) + sentimentWeight;
        else if (sentimentType === "dislike") n.statistics.newsReactionsGivenDislike = (n.statistics.newsReactionsGivenDislike || 0) + sentimentWeight;
        if (reactionType === "lol") n.statistics.newsReactionsGivenLol = (n.statistics.newsReactionsGivenLol || 0) + reactionWeight;
        else if (reactionType === "wtf") n.statistics.newsReactionsGivenWtf = (n.statistics.newsReactionsGivenWtf || 0) + reactionWeight;
        if (emojiWeight > 0) n.statistics.newsReactionsGivenEmoji = (n.statistics.newsReactionsGivenEmoji || 0) + emojiWeight;
        
        // Track reactions received (weighted total) - on comment author
        if (comment.author !== id) {
          const authorNation = world.nation(comment.author);
          if (authorNation) {
            authorNation.statistics.newsReactionsReceivedWeight = (authorNation.statistics.newsReactionsReceivedWeight || 0) + totalWeight;
            if (sentimentType === "like") authorNation.statistics.newsReactionsReceivedLike = (authorNation.statistics.newsReactionsReceivedLike || 0) + sentimentWeight;
            else if (sentimentType === "dislike") authorNation.statistics.newsReactionsReceivedDislike = (authorNation.statistics.newsReactionsReceivedDislike || 0) + sentimentWeight;
            if (reactionType === "lol") authorNation.statistics.newsReactionsReceivedLol = (authorNation.statistics.newsReactionsReceivedLol || 0) + reactionWeight;
            else if (reactionType === "wtf") authorNation.statistics.newsReactionsReceivedWtf = (authorNation.statistics.newsReactionsReceivedWtf || 0) + reactionWeight;
            if (emojiWeight > 0) authorNation.statistics.newsReactionsReceivedEmoji = (authorNation.statistics.newsReactionsReceivedEmoji || 0) + emojiWeight;
          }
        }
      } else if (comment.reactions[id]) {
        delete comment.reactions[id];
      }
      saveArticle(targetArticle).catch(err => console.error("Failed to persist reaction:", err.message));
    } else {
      if (hasContent) {
        a.reactions[id] = reaction;
        // Track reactions given (weighted total)
        n.statistics.newsReactionsGivenWeight = (n.statistics.newsReactionsGivenWeight || 0) + totalWeight;
        // Track reactions given by type
        if (sentimentType === "like") n.statistics.newsReactionsGivenLike = (n.statistics.newsReactionsGivenLike || 0) + sentimentWeight;
        else if (sentimentType === "dislike") n.statistics.newsReactionsGivenDislike = (n.statistics.newsReactionsGivenDislike || 0) + sentimentWeight;
        if (reactionType === "lol") n.statistics.newsReactionsGivenLol = (n.statistics.newsReactionsGivenLol || 0) + reactionWeight;
        else if (reactionType === "wtf") n.statistics.newsReactionsGivenWtf = (n.statistics.newsReactionsGivenWtf || 0) + reactionWeight;
        if (emojiWeight > 0) n.statistics.newsReactionsGivenEmoji = (n.statistics.newsReactionsGivenEmoji || 0) + emojiWeight;
        
        // Track reactions received (weighted total) - on article author
        if (a.author !== id) {
          const authorNation = world.nation(a.author);
          if (authorNation) {
            authorNation.statistics.newsReactionsReceivedWeight = (authorNation.statistics.newsReactionsReceivedWeight || 0) + totalWeight;
            if (sentimentType === "like") authorNation.statistics.newsReactionsReceivedLike = (authorNation.statistics.newsReactionsReceivedLike || 0) + sentimentWeight;
            else if (sentimentType === "dislike") authorNation.statistics.newsReactionsReceivedDislike = (authorNation.statistics.newsReactionsReceivedDislike || 0) + sentimentWeight;
            if (reactionType === "lol") authorNation.statistics.newsReactionsReceivedLol = (authorNation.statistics.newsReactionsReceivedLol || 0) + reactionWeight;
            else if (reactionType === "wtf") authorNation.statistics.newsReactionsReceivedWtf = (authorNation.statistics.newsReactionsReceivedWtf || 0) + reactionWeight;
            if (emojiWeight > 0) authorNation.statistics.newsReactionsReceivedEmoji = (authorNation.statistics.newsReactionsReceivedEmoji || 0) + emojiWeight;
          }
        }
      } else if (a.reactions[id]) {
        delete a.reactions[id];
      }
      saveArticle(a).catch(err => console.error("Failed to persist reaction:", err.message));
    }
  }

  addChatReaction(r, data) {
    const world = this.world;
    const n = r.nation,
      id = n.id;
    const messageId = data.messageId;
    const reaction = data.reaction; // { emoji: "👍" } or similar
    
    // Find the message
    const msg = world.state.messages.find(m => m.id === messageId);
    if (!msg) return;
    
    msg.reactions = msg.reactions || {};
    msg.reactions[id] = reaction;
    
    // Track chat reactions given
    n.statistics.chatReactionsGiven = (n.statistics.chatReactionsGiven || 0) + 1;
    
    // Track chat reactions received (on message author)
    if (msg.author !== id) {
      const authorNation = world.nation(msg.author);
      if (authorNation) {
        authorNation.statistics.chatReactionsReceived = (authorNation.statistics.chatReactionsReceived || 0) + 1;
      }
    }
    
    // Persist (messages are already persisted via the saveMessage mechanism)
    // We could add a save for reactions but for now just track stats
  }
}

module.exports = { ChatManager };
