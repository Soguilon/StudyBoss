/* ==========================================================
   questionGenerator.js
   Turns term-definition pairs into validated quiz questions.
   Pure rule-based / template-based logic. No AI involved.
   ========================================================== */

const QuestionGenerator = (function () {
  const MIN_QUESTIONS_REQUIRED = 4; // minimum questions to allow a battle to start
  const MC_OPTION_COUNT = 4;

  function shuffle(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function makeId() {
    return "q_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  }

  // Builds a Multiple Choice question from one pair, using other pairs'
  // terms as distractors. Returns null if not enough unique distractors exist.
  function buildMultipleChoice(pair, allPairs, sourceName) {
    const distractorPool = allPairs
      .filter((p) => p.term.toLowerCase() !== pair.term.toLowerCase())
      .map((p) => p.term);

    const uniqueDistractors = [...new Set(distractorPool)];
    if (uniqueDistractors.length < MC_OPTION_COUNT - 1) {
      return null; // not enough distractors for a fair multiple choice question
    }

    const chosenDistractors = shuffle(uniqueDistractors).slice(0, MC_OPTION_COUNT - 1);
    const options = shuffle([pair.term, ...chosenDistractors]);

    // Validation: options must be unique and contain the correct answer.
    const uniqueOptionSet = new Set(options.map((o) => o.toLowerCase()));
    if (uniqueOptionSet.size !== options.length) return null;
    if (!options.includes(pair.term)) return null;

    return {
      id: makeId(),
      type: "multiple-choice",
      prompt: `What term ${pair.definition}?`,
      options,
      correctAnswer: pair.term,
      source: sourceName
    };
  }

  // Builds an Identification question: show definition, ask for the term.
  function buildIdentification(pair, sourceName) {
    return {
      id: makeId(),
      type: "identification",
      prompt: `Identify the term: This ${pair.definition}.`,
      correctAnswer: pair.term,
      source: sourceName
    };
  }

  // Builds a True/False question. Randomly decides whether to present the
  // pair truthfully, or swap in a different term to make it false.
  function buildTrueFalse(pair, allPairs, sourceName) {
    const otherTerms = allPairs
      .map((p) => p.term)
      .filter((t) => t.toLowerCase() !== pair.term.toLowerCase());

    const makeFalse = otherTerms.length > 0 && Math.random() < 0.5;
    let displayedTerm = pair.term;
    let correctAnswer = "True";

    if (makeFalse) {
      displayedTerm = shuffle(otherTerms)[0];
      correctAnswer = "False";
    }

    return {
      id: makeId(),
      type: "true-false",
      prompt: `True or False: "${displayedTerm}" ${pair.definition}.`,
      correctAnswer,
      source: sourceName
    };
  }

  function isQuestionValid(q) {
    if (!q) return false;
    if (!q.prompt || q.prompt.trim().length === 0) return false;
    if (!q.correctAnswer || q.correctAnswer.toString().trim().length === 0) return false;
    if (q.type === "multiple-choice") {
      if (!Array.isArray(q.options) || q.options.length < 2) return false;
      if (!q.options.includes(q.correctAnswer)) return false;
      const uniq = new Set(q.options.map((o) => o.toLowerCase()));
      if (uniq.size !== q.options.length) return false;
    }
    return true;
  }

  // Removes questions with duplicate prompts.
  function dedupeQuestions(questions) {
    const seen = new Set();
    const result = [];
    for (const q of questions) {
      const key = q.prompt.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(q);
      }
    }
    return result;
  }

  // Main entry point: takes term-definition pairs and a source label,
  // returns { questions, termsDetected, error }
  function generateQuestions(pairs, sourceName) {
    if (!pairs || pairs.length === 0) {
      return {
        questions: [],
        termsDetected: 0,
        error: "NOT ENOUGH STUDY CONTENT TO GENERATE QUESTIONS"
      };
    }

    let questions = [];

    pairs.forEach((pair) => {
      const mc = buildMultipleChoice(pair, pairs, sourceName);
      if (isQuestionValid(mc)) questions.push(mc);

      const id = buildIdentification(pair, sourceName);
      if (isQuestionValid(id)) questions.push(id);

      const tf = buildTrueFalse(pair, pairs, sourceName);
      if (isQuestionValid(tf)) questions.push(tf);
    });

    questions = dedupeQuestions(questions);
    questions = shuffle(questions);

    if (questions.length < MIN_QUESTIONS_REQUIRED) {
      return {
        questions: [],
        termsDetected: pairs.length,
        error: "NOT ENOUGH STUDY CONTENT TO GENERATE QUESTIONS"
      };
    }

    return {
      questions,
      termsDetected: pairs.length,
      error: null
    };
  }

  // Human-readable labels for the exam type selector / battle history.
  const EXAM_TYPE_LABELS = {
    "multiple-choice": "Multiple Choice",
    "identification": "Identification",
    "true-false": "True / False",
    "mixed": "Mixed"
  };

  // Filters an already-generated question pool down to a single exam type.
  // "mixed" (or any unrecognized value) returns the full pool untouched.
  function filterByExamType(questions, examType) {
    if (!examType || examType === "mixed") return questions;
    return questions.filter((q) => q.type === examType);
  }

  return {
    generateQuestions,
    filterByExamType,
    EXAM_TYPE_LABELS,
    MIN_QUESTIONS_REQUIRED
  };
})();
