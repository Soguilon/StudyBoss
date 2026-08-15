/* ==========================================================
   hero.js
   Visual-only hero/character customization: gender, skin tone,
   hair style (gender-filtered), hair color, outfit color.
   Saves/loads via StudyBossStorage and renders a pixel-art SVG
   used on the dashboard preview, single-player battle, and
   online multiplayer battle.

   NOTE: this system is VISUAL ONLY. It never affects damage,
   HP, accuracy, or question difficulty.
   ========================================================== */

const HeroSystem = (function () {
  // ---------------- Outfit colors ----------------
  const OUTFIT_COLORS = {
    red: { label: "Red", main: "#dc2626", dark: "#7f1d1d" },
    darkred: { label: "Dark Red", main: "#991b1b", dark: "#450a0a" },
    orange: { label: "Orange", main: "#f97316", dark: "#9a3412" },
    yellow: { label: "Yellow", main: "#eab308", dark: "#854d0e" },
    green: { label: "Green", main: "#16a34a", dark: "#14532d" },
    lime: { label: "Lime", main: "#84cc16", dark: "#3f6212" },
    teal: { label: "Teal", main: "#0d9488", dark: "#134e4a" },
    cyan: { label: "Cyan", main: "#06b6d4", dark: "#164e63" },
    blue: { label: "Blue", main: "#2563eb", dark: "#1e3a8a" },
    lightblue: { label: "Light Blue", main: "#38bdf8", dark: "#0c4a6e" },
    indigo: { label: "Indigo", main: "#4f46e5", dark: "#312e81" },
    violet: { label: "Violet", main: "#8b5cf6", dark: "#4c1d95" },
    purple: { label: "Purple", main: "#7c3aed", dark: "#4c1d95" },
    pink: { label: "Pink", main: "#ec4899", dark: "#831843" },
    brown: { label: "Brown", main: "#92400e", dark: "#451a03" },
    black: { label: "Black", main: "#27272a", dark: "#09090b" },
    darkgray: { label: "Dark Gray", main: "#52525b", dark: "#27272a" },
    gray: { label: "Gray", main: "#9ca3af", dark: "#4b5563" },
    white: { label: "White", main: "#f4f4f5", dark: "#d4d4d8" }
  };

  // ---------------- Skin tones ----------------
  const SKIN_TONES = {
    light: { label: "Light", color: "#ffe0bd" },
    fair: { label: "Fair", color: "#f4c9a0" },
    lightmedium: { label: "Light-Medium", color: "#e0ac69" },
    medium: { label: "Medium", color: "#c68642" },
    warmtan: { label: "Warm Tan", color: "#b06f3f" },
    tan: { label: "Tan", color: "#a06238" },
    brown: { label: "Brown", color: "#8d5524" },
    deepbrown: { label: "Deep Brown", color: "#6b3e1f" },
    deep: { label: "Deep", color: "#4a2a17" }
  };

  // ---------------- Hair colors ----------------
  const HAIR_COLORS = {
    black: { label: "Black", color: "#1c1917" },
    darkbrown: { label: "Dark Brown", color: "#3b2415" },
    brown: { label: "Brown", color: "#78350f" },
    lightbrown: { label: "Light Brown", color: "#a16207" },
    blonde: { label: "Blonde", color: "#eab308" },
    darkblonde: { label: "Dark Blonde", color: "#b8860b" },
    auburn: { label: "Auburn", color: "#8b3a1a" },
    red: { label: "Red", color: "#b91c1c" },
    gray: { label: "Gray", color: "#9ca3af" },
    white: { label: "White", color: "#f4f4f5" },
    blue: { label: "Blue", color: "#2563eb" },
    cyan: { label: "Cyan", color: "#06b6d4" },
    green: { label: "Green", color: "#16a34a" },
    purple: { label: "Purple", color: "#7c3aed" },
    pink: { label: "Pink", color: "#ec4899" }
  };

  // ---------------- Hairstyles (gender-filtered, visually distinct) ----------------
  const MALE_HAIRSTYLES = {
    short: { label: "Short", draw: (c) => `<rect x="5" y="1" width="6" height="2" fill="${c}"/>` },
    buzz: { label: "Buzz Cut", draw: (c) => `<rect x="5" y="2" width="6" height="1" fill="${c}"/>` },
    sidepart: { label: "Side Part", draw: (c) => `<rect x="5" y="1" width="6" height="2" fill="${c}"/><rect x="5" y="3" width="1" height="1" fill="${c}"/>` },
    spiky: { label: "Spiky", draw: (c) => `
        <rect x="5" y="1" width="6" height="1" fill="${c}"/>
        <rect x="4" y="0" width="1" height="1" fill="${c}"/>
        <rect x="6" y="0" width="1" height="1" fill="${c}"/>
        <rect x="8" y="0" width="1" height="1" fill="${c}"/>
        <rect x="11" y="0" width="1" height="1" fill="${c}"/>
        <rect x="5" y="2" width="1" height="1" fill="${c}"/>` },
    messy: { label: "Messy", draw: (c) => `
        <rect x="4" y="1" width="8" height="2" fill="${c}"/>
        <rect x="3" y="2" width="1" height="1" fill="${c}"/>
        <rect x="12" y="2" width="1" height="1" fill="${c}"/>
        <rect x="6" y="0" width="1" height="1" fill="${c}"/>` },
    curlyshort: { label: "Curly Short", draw: (c) => `
        <rect x="4" y="1" width="8" height="2" fill="${c}"/>
        <rect x="4" y="0" width="2" height="1" fill="${c}"/>
        <rect x="7" y="0" width="2" height="1" fill="${c}"/>
        <rect x="10" y="0" width="2" height="1" fill="${c}"/>` },
    undercut: { label: "Undercut", draw: (c) => `<rect x="5" y="0" width="6" height="2" fill="${c}"/>` },
    pompadour: { label: "Pompadour", draw: (c) => `<rect x="5" y="0" width="6" height="1" fill="${c}"/><rect x="6" y="1" width="4" height="2" fill="${c}"/>` },
    medium: { label: "Medium", draw: (c) => `<rect x="4" y="1" width="8" height="2" fill="${c}"/><rect x="4" y="3" width="1" height="2" fill="${c}"/><rect x="11" y="3" width="1" height="2" fill="${c}"/>` },
    slickedback: { label: "Slicked Back", draw: (c) => `<rect x="5" y="1" width="6" height="1" fill="${c}"/><rect x="10" y="2" width="2" height="1" fill="${c}"/>` }
  };

  const FEMALE_HAIRSTYLES = {
    short: { label: "Short", draw: (c) => `<rect x="4" y="1" width="8" height="2" fill="${c}"/><rect x="4" y="3" width="1" height="1" fill="${c}"/><rect x="11" y="3" width="1" height="1" fill="${c}"/>` },
    bob: { label: "Bob", draw: (c) => `<rect x="4" y="1" width="8" height="2" fill="${c}"/><rect x="4" y="3" width="1" height="3" fill="${c}"/><rect x="11" y="3" width="1" height="3" fill="${c}"/>` },
    longstraight: { label: "Long Straight", draw: (c) => `<rect x="4" y="1" width="8" height="2" fill="${c}"/><rect x="4" y="3" width="1" height="8" fill="${c}"/><rect x="11" y="3" width="1" height="8" fill="${c}"/>` },
    longwavy: { label: "Long Wavy", draw: (c) => `
        <rect x="4" y="1" width="8" height="2" fill="${c}"/>
        <rect x="3" y="3" width="2" height="3" fill="${c}"/>
        <rect x="11" y="3" width="2" height="3" fill="${c}"/>
        <rect x="4" y="7" width="1" height="3" fill="${c}"/>
        <rect x="11" y="7" width="1" height="3" fill="${c}"/>` },
    curly: { label: "Curly", draw: (c) => `
        <rect x="3" y="1" width="10" height="3" fill="${c}"/>
        <rect x="3" y="4" width="2" height="5" fill="${c}"/>
        <rect x="11" y="4" width="2" height="5" fill="${c}"/>` },
    ponytail: { label: "Ponytail", draw: (c) => `<rect x="4" y="1" width="8" height="2" fill="${c}"/><rect x="12" y="3" width="1" height="5" fill="${c}"/>` },
    twintails: { label: "Twin Tails", draw: (c) => `<rect x="4" y="1" width="8" height="2" fill="${c}"/><rect x="2" y="3" width="1" height="5" fill="${c}"/><rect x="13" y="3" width="1" height="5" fill="${c}"/>` },
    bun: { label: "Bun", draw: (c) => `<rect x="4" y="1" width="8" height="2" fill="${c}"/><rect x="6" y="0" width="4" height="1" fill="${c}"/>` },
    sideponytail: { label: "Side Ponytail", draw: (c) => `<rect x="4" y="1" width="8" height="2" fill="${c}"/><rect x="2" y="3" width="2" height="5" fill="${c}"/>` },
    braided: { label: "Braided Style", draw: (c) => `
        <rect x="4" y="1" width="8" height="2" fill="${c}"/>
        <rect x="4" y="3" width="1" height="1" fill="${c}"/><rect x="4" y="5" width="1" height="1" fill="${c}"/><rect x="4" y="7" width="1" height="1" fill="${c}"/>
        <rect x="11" y="3" width="1" height="1" fill="${c}"/><rect x="11" y="5" width="1" height="1" fill="${c}"/><rect x="11" y="7" width="1" height="1" fill="${c}"/>` }
  };

  const HAIRSTYLES_BY_GENDER = { male: MALE_HAIRSTYLES, female: FEMALE_HAIRSTYLES };

  const DEFAULT_HERO = {
    gender: "male",
    skinTone: "fair",
    hairStyle: "short",
    hairColor: "black",
    outfitColor: "blue"
  };

  function getOptions() {
    return {
      genders: { male: "Male", female: "Female" },
      outfitColors: OUTFIT_COLORS,
      skinTones: SKIN_TONES,
      hairColors: HAIR_COLORS,
      hairStylesByGender: HAIRSTYLES_BY_GENDER
    };
  }

  function getHairstylesForGender(gender) {
    return HAIRSTYLES_BY_GENDER[gender] || HAIRSTYLES_BY_GENDER.male;
  }

  // Normalizes/repairs any hero customization object (including old
  // pre-upgrade LocalStorage data that only has outfitColor/hairStyle/
  // hairColor) into a complete, valid object.
  function sanitize(custom) {
    const c = custom || {};
    const gender = c.gender === "female" ? "female" : "male";
    const styles = getHairstylesForGender(gender);
    const hairStyle = styles[c.hairStyle] ? c.hairStyle : Object.keys(styles)[0];

    return {
      gender,
      skinTone: SKIN_TONES[c.skinTone] ? c.skinTone : DEFAULT_HERO.skinTone,
      hairStyle,
      hairColor: HAIR_COLORS[c.hairColor] ? c.hairColor : DEFAULT_HERO.hairColor,
      outfitColor: OUTFIT_COLORS[c.outfitColor] ? c.outfitColor : DEFAULT_HERO.outfitColor
    };
  }

  // If the gender changes and the current hairstyle doesn't belong to the
  // new gender's collection, safely fall back to that gender's default.
  function changeGender(custom, newGender) {
    const gender = newGender === "female" ? "female" : "male";
    const styles = getHairstylesForGender(gender);
    const hairStyle = styles[custom.hairStyle] ? custom.hairStyle : Object.keys(styles)[0];
    return sanitize(Object.assign({}, custom, { gender, hairStyle }));
  }

  // Identifies whose local cache bucket to use. Logged-in users are keyed
  // by their account's userId so User A never reads/writes User B's
  // cached hero; logged-out browsing uses a separate "guest" bucket.
  function currentUserId_() {
    try {
      if (window.StudyBossAPI) {
        const session = StudyBossAPI.getSession();
        if (session && session.userId) return session.userId;
      }
    } catch (e) {}
    return "guest";
  }

  // Synchronous, LOCAL-ONLY read. This is a cache/fallback, not the
  // account source of truth — pages should call syncFromAccount() on
  // load for logged-in users to get the authoritative hero first.
  function load(userId) {
    const uid = userId || currentUserId_();
    const saved = StudyBossStorage.getHeroCustomization(uid);
    return sanitize(saved);
  }

  // Synchronous, LOCAL-ONLY write (used for live preview while editing).
  // Does NOT talk to the backend — use saveToAccount() for that.
  function save(custom, userId) {
    const uid = userId || currentUserId_();
    const clean = sanitize(custom);
    StudyBossStorage.saveHeroCustomization(clean, uid);
    return clean;
  }

  // Loads the authenticated user's hero from the backend (the source of
  // truth) and refreshes the local per-user cache with it. Falls back to
  // the local cache/default on any failure rather than guessing, and
  // never leaks another user's data since the cache is scoped by userId.
  async function syncFromAccount() {
    if (!window.StudyBossAPI || !StudyBossAPI.isLoggedIn()) {
      return { success: false, error: "NOT_LOGGED_IN", hero: load("guest") };
    }
    const uid = currentUserId_();
    try {
      const res = await StudyBossAPI.getProfile();
      if (res.success) {
        const hero = (res.data && res.data.heroCustomization)
          ? sanitize(res.data.heroCustomization)
          : sanitize(DEFAULT_HERO);
        StudyBossStorage.saveHeroCustomization(hero, uid);
        return { success: true, hero };
      }
      return { success: false, error: res.error || "LOAD_FAILED", message: res.message, hero: load(uid) };
    } catch (e) {
      return { success: false, error: "NETWORK_ERROR", hero: load(uid) };
    }
  }

  // Saves to the backend FIRST (source of truth), and only updates the
  // local cache once the backend confirms success. Never silently
  // swallows an error — callers must check res.success.
  async function saveToAccount(custom) {
    const clean = sanitize(custom);
    if (!window.StudyBossAPI || !StudyBossAPI.isLoggedIn()) {
      return { success: false, error: "NOT_LOGGED_IN", hero: clean };
    }
    try {
      const res = await StudyBossAPI.saveHero(clean);
      if (res.success) {
        StudyBossStorage.saveHeroCustomization(clean, currentUserId_());
        return { success: true, hero: clean };
      }
      return { success: false, error: res.error || "SAVE_FAILED", message: res.message };
    } catch (e) {
      return { success: false, error: "NETWORK_ERROR", message: "Could not reach the server." };
    }
  }

  // Returns an <svg> markup string for the given hero customization,
  // sized to fit wherever it's placed (matches .player-sprite styling).
  function renderSvg(custom, size) {
    const clean = sanitize(custom);
    const outfit = OUTFIT_COLORS[clean.outfitColor];
    const hair = HAIR_COLORS[clean.hairColor];
    const skin = SKIN_TONES[clean.skinTone];
    const styles = getHairstylesForGender(clean.gender);
    const style = styles[clean.hairStyle] || styles[Object.keys(styles)[0]];
    const px = size || 96;

    return `
      <svg viewBox="0 0 16 16" width="${px}" height="${px}" shape-rendering="crispEdges">
        <rect width="16" height="16" fill="none"/>
        <rect x="5" y="3" width="6" height="5" fill="${skin.color}"/>
        ${style.draw(hair.color)}
        <rect x="6" y="5" width="1" height="1" fill="#000"/>
        <rect x="9" y="5" width="1" height="1" fill="#000"/>
        <rect x="4" y="8" width="8" height="5" fill="${outfit.main}"/>
        <rect x="4" y="13" width="3" height="2" fill="${outfit.dark}"/>
        <rect x="9" y="13" width="3" height="2" fill="${outfit.dark}"/>
      </svg>
    `;
  }

  return {
    DEFAULT_HERO,
    getOptions,
    getHairstylesForGender,
    changeGender,
    load,
    save,
    syncFromAccount,
    saveToAccount,
    sanitize,
    renderSvg
  };
})();
