"use strict";
(function (root) {
  var tutorialTasks = [
    // ── ACTION TASKS ──
    { id: "task_build_improvement", title: "Build an Improvement", description: "Build 1 improvement in the Buildings tab.", trigger: "buildImprovement", target: 1, category: "building", xp: 100 },
    { id: "task_build_project", title: "Build a Project", description: "Build 1 project in the Buildings tab.", trigger: "buildProject", target: 1, category: "building", xp: 100 },
    { id: "task_build_wonder", title: "Build a Wonder", description: "Build 1 wonder in the Buildings tab.", trigger: "buildWonder", target: 1, category: "building", xp: 100 },
    { id: "task_buy_tech", title: "Buy Technology", description: "Buy 10 tech levels.", trigger: "buyTech", target: 10, category: "economy", xp: 100 },
    { id: "task_buy_infra", title: "Buy Infrastructure", description: "Buy 100 infrastructure.", trigger: "buyInfra", target: 100, category: "economy", xp: 100 },
    { id: "task_buy_land", title: "Buy Land", description: "Buy 100 land blocks.", trigger: "buyLand", target: 100, category: "economy", xp: 100 },
    { id: "task_collect_taxes", title: "Collect Taxes", description: "Collect taxes from your nation.", trigger: "collectTaxes", target: 1, category: "economy", xp: 100 },
    { id: "task_pay_bills", title: "Pay Bills", description: "Pay your nation's upkeep bills.", trigger: "payBills", target: 1, category: "economy", xp: 100 },
    { id: "task_buy_soldiers", title: "Enlist Soldiers", description: "Buy 1000 soldiers.", trigger: "buySoldiers", target: 1000, category: "military", xp: 100 },
    { id: "task_own_sports_team", title: "Own a Sports Team", description: "Create a sports club.", trigger: "ownSportsTeam", target: 1, category: "sports", xp: 100 },
    { id: "task_play_sports_game", title: "Play a Sports Game", description: "Have your club play a match.", trigger: "playSportsGame", target: 1, category: "sports", xp: 100 },
    { id: "task_draft_player", title: "Draft a Player", description: "Draft a free agent to your club.", trigger: "draftPlayer", target: 1, category: "sports", xp: 100 },
    { id: "task_own_promotion", title: "Own a Wrestling Promotion", description: "Found a wrestling promotion.", trigger: "ownWrestlingPromotion", target: 1, category: "promotion", xp: 100 },
    { id: "task_sign_wrestler", title: "Sign a Wrestler", description: "Sign a wrestler to your roster.", trigger: "signWrestler", target: 1, category: "promotion", xp: 100 },
    { id: "task_do_show", title: "Book a Show", description: "Book a wrestling show.", trigger: "doShow", target: 1, category: "promotion", xp: 100 },
    { id: "task_declare_war", title: "Declare War", description: "Declare war on another nation.", trigger: "declareWar", target: 1, category: "war", xp: 100 },
    { id: "task_war_participate", title: "Fight in War", description: "Attack or defend in a war.", trigger: "warParticipate", target: 1, category: "war", xp: 100 },
    { id: "task_propose_treaty", title: "Propose a Treaty", description: "Propose a treaty to another nation.", trigger: "proposeTreaty", target: 1, category: "diplomacy", xp: 100 },
    { id: "task_add_friend", title: "Assign a Friend", description: "Designate another nation as a friend.", trigger: "addFriend", target: 1, category: "diplomacy", xp: 100 },
    { id: "task_add_foe", title: "Assign a Foe", description: "Designate another nation as a foe.", trigger: "addFoe", target: 1, category: "diplomacy", xp: 100 },
    { id: "task_change_government", title: "Change Government", description: "Change your nation's government type.", trigger: "changeGovernment", target: 1, category: "nation", xp: 100 },
    { id: "task_change_religion", title: "Change Religion", description: "Change your nation's state religion.", trigger: "changeReligion", target: 1, category: "nation", xp: 100 },
    { id: "task_join_alliance", title: "Join an Alliance", description: "Join an existing alliance.", trigger: "joinAlliance", target: 1, category: "alliance", xp: 100 },
    { id: "task_vote_motion", title: "Vote on a Motion", description: "Vote on a world or color forum motion.", trigger: "voteMotion", target: 1, category: "world", xp: 100 },
    { id: "task_send_message", title: "Send a Chat Message", description: "Send a message in any chat channel.", trigger: "sendMessage", target: 1, category: "social", xp: 100 },
    { id: "task_post_news", title: "Post on Newsboard", description: "Publish a news article.", trigger: "postNews", target: 1, category: "news", xp: 100 },
    { id: "task_tarot_reading", title: "Get a Tarot Reading", description: "Get a tarot reading in the Fortune tab.", trigger: "getTarotReading", target: 1, category: "fortune", xp: 100 },
    { id: "task_play_casino_games", title: "Play Every Casino Game", description: "Play each of the five casino games once.", trigger: "playCasinoGames", target: 1, category: "fortune", xp: 100 },

    // ── READING TASKS (tab + all sections = category complete) ──
    { id: "task_read_ruler", title: "Read Ruler Tab", description: "View the Ruler tab and all its sections.", trigger: "readTab", tab: "ruler", target: 1, category: "reading", xp: 100 },
    { id: "task_read_nation", title: "Read Nation Tab", description: "View the Nation tab and all its sections.", trigger: "readTab", tab: "nation", target: 1, category: "reading", xp: 100 },
    { id: "task_read_buildings", title: "Read Buildings Tab", description: "View the Buildings tab and all its sections.", trigger: "readTab", tab: "buildings", target: 1, category: "reading", xp: 100 },
    { id: "task_read_alliance", title: "Read Alliance Tab", description: "View the Alliance tab and all its sections.", trigger: "readTab", tab: "alliance", target: 1, category: "reading", xp: 100 },
    { id: "task_read_world", title: "Read World Tab", description: "View the World tab and all its sections.", trigger: "readTab", tab: "world", target: 1, category: "reading", xp: 100 },
    { id: "task_read_news", title: "Read News Tab", description: "View the News tab and all its sections.", trigger: "readTab", tab: "news", target: 1, category: "reading", xp: 100 },
    { id: "task_read_map", title: "Read Map Tab", description: "View the Map tab and all its sections.", trigger: "readTab", tab: "map", target: 1, category: "reading", xp: 100 },
    { id: "task_read_team", title: "Read Team Tab", description: "View the Team tab and all its sections.", trigger: "readTab", tab: "team", target: 1, category: "reading", xp: 100 },
    { id: "task_read_units", title: "Read Units Tab", description: "View the Units tab and all its sections.", trigger: "readTab", tab: "units", target: 1, category: "reading", xp: 100 },
    { id: "task_read_wars", title: "Read Wars Tab", description: "View the Wars tab and all its sections.", trigger: "readTab", tab: "wars", target: 1, category: "reading", xp: 100 },
    { id: "task_read_population", title: "Read Population Tab", description: "View the Population tab and all its sections.", trigger: "readTab", tab: "population", target: 1, category: "reading", xp: 100 },
    { id: "task_read_fortune", title: "Read Fortune Tab", description: "View the Fortune tab and all its sections.", trigger: "readTab", tab: "fortune", target: 1, category: "reading", xp: 100 },
    { id: "task_read_promotion", title: "Read Promotion Tab", description: "View the Promotion tab and all its sections.", trigger: "readTab", tab: "promotion", target: 1, category: "reading", xp: 100 },
  ];

  // Completion reward for finishing ALL tutorial tasks
  tutorialTasks.completionReward = {
    currency: 50000000,
    xp: 5000,
    resources: {
      steel: 100,
      bronze: 100,
      lead: 100,
      aluminum: 100,
      copper: 100,
      uranium: 100,
      gasoline: 100,
    },
    awardId: "tutorial_complete",
  };

  // Random reward pool: 1 key or 1 chest
  tutorialTasks.randomRewardPool = ["key1", "chest1"];

  function getRandomReward() {
    var pool = tutorialTasks.randomRewardPool;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  if (typeof module !== "undefined" && module.exports) module.exports = tutorialTasks;
  else root.EmpiresTutorialTasks = tutorialTasks;
})(globalThis);
