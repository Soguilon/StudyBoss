/* ==========================================================
   textProcessor.js
   RULE-BASED text processing. No AI, no ML, no external APIs.
   Detects TERM : DEFINITION style pairs using regular
   expressions and simple pattern matching.
   ========================================================== */

const TextProcessor = (function () {
  const MIN_TERM_LENGTH = 2;
  const MAX_TERM_LENGTH = 60;
  const MIN_DEFINITION_LENGTH = 10;

  // Splits raw text into clean, non-empty lines.
  function splitLines(text) {
    return text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }

  // Splits raw text into sentences (used for "TERM is ..." style patterns
  // that appear inline within paragraphs rather than on their own line).
  function splitSentences(text) {
    return text
      .replace(/\s+/g, " ")
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
  }

  function isValidTerm(term) {
    if (!term) return false;
    const t = term.trim();
    if (t.length < MIN_TERM_LENGTH || t.length > MAX_TERM_LENGTH) return false;
    // A term should not itself look like a full sentence.
    if (t.split(" ").length > 6) return false;
    return true;
  }

  function isValidDefinition(def) {
    if (!def) return false;
    const d = def.trim();
    return d.length >= MIN_DEFINITION_LENGTH;
  }

  function cleanText(str) {
    return str.replace(/\s+/g, " ").trim().replace(/[.:;,]$/, "");
  }

  // Extracts term-definition pairs from "TERM: Definition" or
  // "TERM - Definition" style lines.
  function extractFromColonDashLines(lines) {
    const pairs = [];
    const pattern = /^([A-Za-z0-9 ()/'-]{2,60})\s*[:\-–]\s+(.{10,400})$/;

    for (const line of lines) {
      const match = line.match(pattern);
      if (match) {
        const term = cleanText(match[1]);
        const definition = cleanText(match[2]);
        if (isValidTerm(term) && isValidDefinition(definition)) {
          pairs.push({ term, definition, source: "colon-dash" });
        }
      }
    }
    return pairs;
  }

  // Extracts term-definition pairs from lines/sentences following the
  // "TERM is ...", "TERM refers to ...", "TERM means ...",
  // "TERM is defined as ..." templates.
  function extractFromDefinitionPhrases(sentences) {
    const pairs = [];
    const patterns = [
      /^([A-Za-z0-9 ()/'-]{2,60})\s+is defined as\s+(.{10,400})$/i,
      /^([A-Za-z0-9 ()/'-]{2,60})\s+refers to\s+(.{10,400})$/i,
      /^([A-Za-z0-9 ()/'-]{2,60})\s+means\s+(.{10,400})$/i,
      /^([A-Za-z0-9 ()/'-]{2,60})\s+is\s+(a|an|the)\s+(.{10,400})$/i
    ];

    for (const sentence of sentences) {
      for (const pattern of patterns) {
        const match = sentence.match(pattern);
        if (match) {
          const term = cleanText(match[1]);
          // last capture group holds the definition text regardless of pattern shape
          const definition = cleanText(match[match.length - 1]);
          if (isValidTerm(term) && isValidDefinition(definition)) {
            pairs.push({ term, definition: `is ${definition}`, source: "phrase" });
          }
          break; // stop checking other patterns for this sentence
        }
      }
    }
    return pairs;
  }

  // Removes duplicate terms (case-insensitive), keeping the first occurrence.
  function dedupePairs(pairs) {
    const seen = new Set();
    const result = [];
    for (const pair of pairs) {
      const key = pair.term.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        result.push(pair);
      }
    }
    return result;
  }

  // Main entry point: takes raw extracted text and returns a clean list
  // of { term, definition, source } pairs.
  function extractTermDefinitionPairs(rawText) {
    const lines = splitLines(rawText);
    const sentences = splitSentences(rawText);

    let pairs = [];
    pairs = pairs.concat(extractFromColonDashLines(lines));
    pairs = pairs.concat(extractFromDefinitionPhrases(sentences));
    pairs = dedupePairs(pairs);

    return pairs;
  }

  return {
    extractTermDefinitionPairs,
    splitSentences,
    splitLines
  };
})();
