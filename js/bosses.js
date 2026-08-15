/* ==========================================================
   bosses.js
   Predefined pixel-art boss variants. A random boss is chosen
   once when a NEW battle starts (see battle.js) and then stays
   fixed for the rest of that battle via saved battle state.
   ========================================================== */

const BossSystem = (function () {
  // Each boss is a 16x16 pixel-art sprite (same grid/style as the
  // rest of Study Boss's pixel art) with a distinct silhouette so
  // variety isn't just a palette swap.
  const BOSSES = [
    {
      id: "knowledge-beast",
      name: "Knowledge Beast",
      svg: `
        <rect width="16" height="16" fill="none"/>
        <rect x="3" y="2" width="10" height="8" fill="#7c3aed"/>
        <rect x="2" y="0" width="1" height="2" fill="#4c1d95"/>
        <rect x="13" y="0" width="1" height="2" fill="#4c1d95"/>
        <rect x="4" y="4" width="2" height="2" fill="#fff"/>
        <rect x="10" y="4" width="2" height="2" fill="#fff"/>
        <rect x="5" y="4" width="1" height="1" fill="#000"/>
        <rect x="11" y="4" width="1" height="1" fill="#000"/>
        <rect x="5" y="7" width="6" height="1" fill="#2b0f5e"/>
        <rect x="2" y="10" width="12" height="3" fill="#5b21b6"/>
        <rect x="1" y="9" width="2" height="2" fill="#7c3aed"/>
        <rect x="13" y="9" width="2" height="2" fill="#7c3aed"/>
      `
    },
    {
      id: "quiz-slime",
      name: "Quiz Slime",
      svg: `
        <rect width="16" height="16" fill="none"/>
        <rect x="4" y="6" width="8" height="6" fill="#4ade80"/>
        <rect x="3" y="8" width="1" height="4" fill="#22c55e"/>
        <rect x="12" y="8" width="1" height="4" fill="#22c55e"/>
        <rect x="5" y="12" width="6" height="1" fill="#166534"/>
        <rect x="6" y="8" width="1" height="1" fill="#000"/>
        <rect x="9" y="8" width="1" height="1" fill="#000"/>
        <rect x="6" y="10" width="4" height="1" fill="#166534"/>
        <rect x="5" y="5" width="2" height="1" fill="#bbf7d0"/>
      `
    },
    {
      id: "data-golem",
      name: "Data Golem",
      svg: `
        <rect width="16" height="16" fill="none"/>
        <rect x="7" y="1" width="2" height="2" fill="#94a3b8"/>
        <rect x="7" y="0" width="2" height="1" fill="#38bdf8"/>
        <rect x="4" y="3" width="8" height="6" fill="#64748b"/>
        <rect x="5" y="5" width="2" height="2" fill="#38bdf8"/>
        <rect x="9" y="5" width="2" height="2" fill="#38bdf8"/>
        <rect x="2" y="4" width="2" height="5" fill="#475569"/>
        <rect x="12" y="4" width="2" height="5" fill="#475569"/>
        <rect x="4" y="9" width="8" height="4" fill="#475569"/>
        <rect x="4" y="13" width="3" height="2" fill="#334155"/>
        <rect x="9" y="13" width="3" height="2" fill="#334155"/>
      `
    },
    {
      id: "syntax-dragon",
      name: "Syntax Dragon",
      svg: `
        <rect width="16" height="16" fill="none"/>
        <rect x="0" y="5" width="4" height="3" fill="#f97316"/>
        <rect x="12" y="5" width="4" height="3" fill="#f97316"/>
        <rect x="5" y="3" width="6" height="6" fill="#ea580c"/>
        <rect x="6" y="1" width="1" height="2" fill="#c2410c"/>
        <rect x="9" y="1" width="1" height="2" fill="#c2410c"/>
        <rect x="6" y="5" width="1" height="1" fill="#fff"/>
        <rect x="9" y="5" width="1" height="1" fill="#fff"/>
        <rect x="7" y="8" width="1" height="1" fill="#000"/>
        <rect x="8" y="8" width="1" height="1" fill="#000"/>
        <rect x="4" y="9" width="8" height="3" fill="#c2410c"/>
        <rect x="6" y="12" width="1" height="2" fill="#9a3412"/>
        <rect x="9" y="12" width="1" height="2" fill="#9a3412"/>
      `
    },
    {
      id: "confusion-phantom",
      name: "Confusion Phantom",
      svg: `
        <rect width="16" height="16" fill="none"/>
        <rect x="4" y="2" width="8" height="7" fill="#c4b5fd"/>
        <rect x="3" y="4" width="1" height="5" fill="#a78bfa"/>
        <rect x="12" y="4" width="1" height="5" fill="#a78bfa"/>
        <rect x="6" y="4" width="1" height="2" fill="#1e1b4b"/>
        <rect x="9" y="4" width="1" height="2" fill="#1e1b4b"/>
        <rect x="4" y="9" width="2" height="2" fill="#c4b5fd"/>
        <rect x="7" y="9" width="2" height="2" fill="#c4b5fd"/>
        <rect x="10" y="9" width="2" height="2" fill="#c4b5fd"/>
        <rect x="5" y="9" width="2" height="1" fill="none"/>
      `
    }
  ];

  function getAll() {
    return BOSSES;
  }

  function getById(id) {
    return BOSSES.find((b) => b.id === id) || BOSSES[0];
  }

  function pickRandom() {
    const boss = BOSSES[Math.floor(Math.random() * BOSSES.length)];
    return { bossId: boss.id, bossName: boss.name };
  }

  // Returns an <svg> markup string for the given boss id, sized to fit
  // wherever it's placed (matches the existing .boss-sprite styling).
  function renderSvg(id, size) {
    const boss = getById(id);
    const px = size || 96;
    return `<svg viewBox="0 0 16 16" width="${px}" height="${px}" shape-rendering="crispEdges">${boss.svg}</svg>`;
  }

  return { getAll, getById, pickRandom, renderSvg };
})();
