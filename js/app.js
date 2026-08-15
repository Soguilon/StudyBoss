/* ==========================================================
   app.js
   Shared helper functions used across pages (mainly the
   dashboard/home page). Keeps HTML files free of duplicated logic.
   ========================================================== */

const App = (function () {
  function renderDashboard() {
    const stats = StudyBossStorage.getStats();
    const accuracy = StudyBossStorage.getAccuracy();
    const materials = StudyBossStorage.getMaterials();

    const elAnswered = document.getElementById("stat-answered");
    const elAccuracy = document.getElementById("stat-accuracy");
    const elBosses = document.getElementById("stat-bosses");
    const elMaterials = document.getElementById("recent-materials");

    if (elAnswered) elAnswered.textContent = stats.totalAnswered;
    if (elAccuracy) elAccuracy.textContent = accuracy + "%";
    if (elBosses) elBosses.textContent = stats.bossesDefeated;

    if (elMaterials) {
      elMaterials.innerHTML = "";
      if (materials.length === 0) {
        elMaterials.innerHTML = '<li class="empty-item">No study materials uploaded yet.</li>';
      } else {
        materials.slice(0, 5).forEach((m) => {
          const li = document.createElement("li");
          li.textContent = `${m.fileName} — ${m.questionsGenerated} questions`;
          elMaterials.appendChild(li);
        });
      }
    }
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str === undefined || str === null ? "" : str;
    return div.innerHTML;
  }

  const EXAM_TYPE_LABELS = {
    "multiple-choice": "Multiple Choice",
    "identification": "Identification",
    "true-false": "True / False",
    "mixed": "Mixed"
  };

  function formatExamType(examType) {
    // Older records saved before the exam type feature existed won't have
    // this field at all — fall back to "Mixed" rather than breaking.
    return EXAM_TYPE_LABELS[examType] || "Mixed";
  }

  function formatDate(iso) {
    try {
      return new Date(iso).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric"
      });
    } catch (err) {
      return "";
    }
  }

  function renderBattleHistory() {
    const listEl = document.getElementById("battle-history-list");
    if (!listEl) return;

    const battles = StudyBossStorage.getBattleHistory();

    if (battles.length === 0) {
      listEl.innerHTML = '<p class="muted">No battle records yet.</p>';
      return;
    }

    listEl.innerHTML = "";
    battles.slice(0, 10).forEach((b) => {
      const card = document.createElement("div");
      card.className = "pixel-panel tight mistake-card battle-record-card";
      const resultLabel = b.result === "victory" ? "VICTORY" : "DEFEAT";
      const resultClass = b.result === "victory" ? "victory" : "defeat";
      card.innerHTML = `
        <div><strong>${escapeHtml(b.bossName || "The Knowledge Beast")}</strong></div>
        <div class="result-tag ${resultClass}">${resultLabel}</div>
        <div class="meta">${escapeHtml(formatExamType(b.examType))} &mdash; ${b.accuracy}% Accuracy</div>
        <div class="meta">${b.correctAnswers} / ${b.totalQuestions} Correct</div>
        <div class="meta">${escapeHtml(b.materialName || "Unknown")} &middot; ${formatDate(b.date)}</div>
      `;
      listEl.appendChild(card);
    });
  }

  return { renderDashboard, renderBattleHistory, escapeHtml };
})();

document.addEventListener("DOMContentLoaded", () => {
  if (document.body.dataset.page === "home") {
    App.renderDashboard();
    App.renderBattleHistory();
  }
});
