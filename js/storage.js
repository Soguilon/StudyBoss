/* ==========================================================
   storage.js
   Centralized LocalStorage utility for Study Boss.
   All reads/writes to LocalStorage go through this file so
   the data shape stays consistent across pages.
   ========================================================== */

const StudyBossStorage = (function () {
  const KEYS = {
    MATERIALS: "sb_materials",       // list of uploaded material metadata
    QUESTIONS: "sb_current_questions", // questions for the active battle
    MISTAKES: "sb_mistakes",         // saved wrong answers
    STATS: "sb_stats",               // overall player statistics
    ACTIVE_BATTLE: "sb_active_battle", // in-progress battle state
    SELECTED_EXAM_TYPE: "sb_selected_exam_type", // exam type chosen before a battle starts
    BATTLES: "sb_battles",           // completed battle history records
    HERO: "sb_hero_customization",   // saved hero/character appearance (scoped per user, see below)
    CURRENT_ROOM: "sb_current_room"  // { roomCode, savedAt } — lets an online battle survive a refresh
  };

  // Default hero appearance. Used the first time the app runs, or as a
  // safe fallback for older LocalStorage data saved before this feature
  // existed.
  const DEFAULT_HERO = {
    outfitColor: "blue",
    hairStyle: "short",
    hairColor: "black"
  };

  // Hero customization is only a CACHE of the account's data (the backend
  // is the source of truth for logged-in users — see hero.js). It must be
  // scoped per-account so that switching users on the same browser never
  // shows one user's cached hero to another. Logged-out browsing gets its
  // own "guest" bucket.
  function heroKey_(userId) {
    return KEYS.HERO + "::" + (userId || "guest");
  }

  // Default shape for overall stats. Used the first time the app runs.
  const DEFAULT_STATS = {
    totalAnswered: 0,
    totalCorrect: 0,
    totalWrong: 0,
    bossesDefeated: 0
  };

  function _get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      console.error("StudyBossStorage: failed to read", key, err);
      return fallback;
    }
  }

  function _set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.error("StudyBossStorage: failed to write", key, err);
      return false;
    }
  }

  return {
    KEYS,

    // ---------- Materials ----------
    getMaterials() {
      return _get(KEYS.MATERIALS, []);
    },
    addMaterial(material) {
      const list = this.getMaterials();
      list.unshift(material); // most recent first
      // keep only the last 10 to stay lightweight
      _set(KEYS.MATERIALS, list.slice(0, 10));
    },

    // ---------- Questions (current battle set) ----------
    saveQuestions(questions) {
      _set(KEYS.QUESTIONS, questions);
    },
    getQuestions() {
      return _get(KEYS.QUESTIONS, []);
    },
    clearQuestions() {
      localStorage.removeItem(KEYS.QUESTIONS);
    },

    // ---------- Active battle state ----------
    saveBattleState(state) {
      _set(KEYS.ACTIVE_BATTLE, state);
    },
    getBattleState() {
      return _get(KEYS.ACTIVE_BATTLE, null);
    },
    clearBattleState() {
      localStorage.removeItem(KEYS.ACTIVE_BATTLE);
    },

    // ---------- Selected exam type (chosen on Upload, read by Battle) ----------
    saveExamType(examType) {
      _set(KEYS.SELECTED_EXAM_TYPE, examType);
    },
    getExamType() {
      return _get(KEYS.SELECTED_EXAM_TYPE, "mixed");
    },

    // ---------- Battle history ----------
    getBattleHistory() {
      return _get(KEYS.BATTLES, []);
    },
    addBattleRecord(record) {
      const list = this.getBattleHistory();
      list.unshift(record); // newest first
      // keep only the last 50 to stay lightweight
      _set(KEYS.BATTLES, list.slice(0, 50));
    },

    // ---------- Mistakes ----------
    getMistakes() {
      return _get(KEYS.MISTAKES, []);
    },
    addMistake(mistake) {
      const list = this.getMistakes();
      list.unshift(mistake);
      _set(KEYS.MISTAKES, list.slice(0, 200)); // cap to stay lightweight
    },
    deleteMistake(index) {
      const list = this.getMistakes();
      list.splice(index, 1);
      _set(KEYS.MISTAKES, list);
    },
    clearMistakes() {
      _set(KEYS.MISTAKES, []);
    },

    // ---------- Overall stats ----------
    getStats() {
      return _get(KEYS.STATS, DEFAULT_STATS);
    },
    updateStatsAfterAnswer(isCorrect) {
      const stats = this.getStats();
      stats.totalAnswered += 1;
      if (isCorrect) {
        stats.totalCorrect += 1;
      } else {
        stats.totalWrong += 1;
      }
      _set(KEYS.STATS, stats);
      return stats;
    },
    recordBossDefeated() {
      const stats = this.getStats();
      stats.bossesDefeated += 1;
      _set(KEYS.STATS, stats);
      return stats;
    },
    getAccuracy() {
      const stats = this.getStats();
      if (stats.totalAnswered === 0) return 0;
      return Math.round((stats.totalCorrect / stats.totalAnswered) * 100);
    },

    // ---------- Hero customization (per-user cache, see heroKey_) ----------
    getHeroCustomization(userId) {
      return _get(heroKey_(userId), DEFAULT_HERO);
    },
    saveHeroCustomization(customization, userId) {
      _set(heroKey_(userId), customization);
    },
    clearHeroCustomization(userId) {
      localStorage.removeItem(heroKey_(userId));
    },

    // ---------- Current online room (for refresh/reconnect) ----------
    saveCurrentRoom(roomCode) {
      _set(KEYS.CURRENT_ROOM, { roomCode, savedAt: Date.now() });
    },
    getCurrentRoom() {
      return _get(KEYS.CURRENT_ROOM, null);
    },
    clearCurrentRoom() {
      localStorage.removeItem(KEYS.CURRENT_ROOM);
    }
  };
})();
