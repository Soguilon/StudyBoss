/* ==========================================================
   battle.js
   Controls the boss battle screen: HP, turns, answer checking.
   ========================================================== */

const Battle = (function () {
  const MAX_HP = 100;
  const DAMAGE_PER_HIT = 10;

  let state = null; // { playerHP, bossHP, questions, currentIndex, correctCount, wrongCount, finished, bossId, bossName }

  function init() {
    const savedState = StudyBossStorage.getBattleState();
    if (savedState && savedState.questions && savedState.questions.length > 0) {
      // Resuming an in-progress battle: keep the SAME boss it started with.
      // Older saved battles (from before this feature existed) won't have
      // boss info, so fall back to a sensible default rather than breaking.
      if (!savedState.bossId || !savedState.bossName) {
        const fallback = BossSystem.getAll()[0];
        savedState.bossId = fallback.id;
        savedState.bossName = fallback.name;
      }
      state = savedState;
      persist();
      return state;
    }

    // A brand-new battle: randomly pick a boss once, then keep it for the
    // whole battle (including refreshes) via the persisted state above.
    const chosenBoss = BossSystem.pickRandom();
    const questions = StudyBossStorage.getQuestions();
    state = {
      playerHP: MAX_HP,
      bossHP: MAX_HP,
      questions,
      currentIndex: 0,
      correctCount: 0,
      wrongCount: 0,
      finished: false,
      result: null, // "victory" | "defeat"
      examType: StudyBossStorage.getExamType(),
      materialName: (questions[0] && questions[0].source) || "Unknown",
      recorded: false, // guards against saving more than one battle record
      bossId: chosenBoss.bossId,
      bossName: chosenBoss.bossName
    };
    persist();
    return state;
  }

  function persist() {
    StudyBossStorage.saveBattleState(state);
  }

  function getState() {
    return state;
  }

  function getCurrentQuestion() {
    if (!state || state.currentIndex >= state.questions.length) return null;
    return state.questions[state.currentIndex];
  }

  // Applies the result of an answer. Returns a result object describing
  // what happened, so the UI can render feedback.
  function submitAnswer(userAnswer) {
    const question = getCurrentQuestion();
    if (!question || state.finished) return null;

    const isCorrect =
      userAnswer !== null &&
      userAnswer !== undefined &&
      userAnswer.toString().trim().toLowerCase() ===
        question.correctAnswer.toString().trim().toLowerCase();

    if (isCorrect) {
      state.bossHP = Math.max(0, state.bossHP - DAMAGE_PER_HIT);
      state.correctCount += 1;
    } else {
      state.playerHP = Math.max(0, state.playerHP - DAMAGE_PER_HIT);
      state.wrongCount += 1;
      StudyBossStorage.addMistake({
        question: question.prompt,
        userAnswer: userAnswer && userAnswer.toString().trim().length > 0 ? userAnswer : "(no answer)",
        correctAnswer: question.correctAnswer,
        type: question.type,
        source: question.source || "Unknown",
        date: new Date().toISOString()
      });
    }

    StudyBossStorage.updateStatsAfterAnswer(isCorrect);

    // Cap HP within [0, MAX_HP] to avoid overflow/negative bugs.
    state.playerHP = Math.min(MAX_HP, Math.max(0, state.playerHP));
    state.bossHP = Math.min(MAX_HP, Math.max(0, state.bossHP));

    let outcome = null;
    if (state.bossHP <= 0) {
      state.finished = true;
      state.result = "victory";
      StudyBossStorage.recordBossDefeated();
      outcome = "victory";
    } else if (state.playerHP <= 0) {
      state.finished = true;
      state.result = "defeat";
      outcome = "defeat";
    } else {
      state.currentIndex += 1;
      // If questions run out before HP hits 0, end in whichever side has more HP.
      if (state.currentIndex >= state.questions.length) {
        state.finished = true;
        state.result = state.bossHP < state.playerHP ? "victory" : "defeat";
        if (state.result === "victory") StudyBossStorage.recordBossDefeated();
        outcome = state.result;
      }
    }

    persist();

    return {
      isCorrect,
      correctAnswer: question.correctAnswer,
      damage: DAMAGE_PER_HIT,
      playerHP: state.playerHP,
      bossHP: state.bossHP,
      finished: state.finished,
      outcome
    };
  }

  function makeBattleId() {
    return "b_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  // Ends the current battle: builds the summary shown on the results page
  // and saves exactly one battle history record. Safe to call even on a
  // fresh page load (results.html) since it falls back to whatever battle
  // state was last persisted to LocalStorage by battle.html.
  //
  // Idempotency: the very first call for a given battle reads the saved
  // state, saves the record, then clears sb_active_battle. Any later call
  // (e.g. the user refreshing the results page) finds no saved state left
  // to load, so no second record is ever created.
  function endAndClear() {
    if (!state) {
      state = StudyBossStorage.getBattleState();
    }

    if (!state) {
      return null;
    }

    const total = state.correctCount + state.wrongCount;
    const accuracy = total === 0 ? 0 : Math.round((state.correctCount / total) * 100);

    const summary = {
      correctCount: state.correctCount,
      wrongCount: state.wrongCount,
      total,
      accuracy,
      result: state.result
    };

    // Only a finished battle that hasn't already been recorded gets saved.
    if (state.finished && state.result && !state.recorded) {
      StudyBossStorage.addBattleRecord({
        battleId: makeBattleId(),
        date: new Date().toISOString(),
        result: state.result,
        materialName: state.materialName || "Unknown",
        bossName: state.bossName || BossSystem.getAll()[0].name,
        examType: state.examType || "mixed",
        totalQuestions: total,
        correctAnswers: state.correctCount,
        incorrectAnswers: state.wrongCount,
        accuracy
      });
      state.recorded = true;
    }

    StudyBossStorage.clearBattleState();
    return summary;
  }

  return {
    MAX_HP,
    DAMAGE_PER_HIT,
    init,
    getState,
    getCurrentQuestion,
    submitAnswer,
    endAndClear
  };
})();
