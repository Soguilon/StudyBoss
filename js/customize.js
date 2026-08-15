/* ==========================================================
   customize.js
   Wires up the "Customize Hero" section on the dashboard:
   gender toggle, skin tone, hairstyle (gender-filtered),
   hair color, outfit color swatches, live preview, save.
   ========================================================== */

(function () {
  async function initHeroCustomization() {
    const preview = document.getElementById("hero-preview");
    const genderRow = document.getElementById("gender-swatches");
    const skinRow = document.getElementById("skin-swatches");
    const outfitRow = document.getElementById("outfit-swatches");
    const hairStyleRow = document.getElementById("hairstyle-swatches");
    const hairColorRow = document.getElementById("haircolor-swatches");
    const saveBtn = document.getElementById("save-hero-btn");

    if (!preview || !outfitRow || !hairStyleRow || !hairColorRow || !saveBtn) {
      return; // not on a page with hero customization
    }

    // A small status line under the Save button for clear success/error
    // feedback. Reuses #hero-save-note if the page already has one
    // (login.html), otherwise creates it.
    let statusEl = document.getElementById("hero-save-note");
    if (!statusEl) {
      statusEl = document.createElement("p");
      statusEl.className = "muted";
      statusEl.id = "hero-save-note";
      statusEl.style.marginTop = "8px";
      saveBtn.insertAdjacentElement("afterend", statusEl);
    }

    const options = HeroSystem.getOptions();

    // For logged-in users, Google Sheets (via Code.gs) is the source of
    // truth: load it before first render so the customizer/preview never
    // show a stale or another account's cached hero. Falls back to the
    // local cache/default if the backend can't be reached.
    let current;
    if (window.StudyBossAPI && StudyBossAPI.isLoggedIn()) {
      const res = await HeroSystem.syncFromAccount();
      current = res.hero;
      if (!res.success && res.error !== "NOT_LOGGED_IN") {
        statusEl.innerHTML = `<span class="error-box">Could not load your saved hero (${res.message || res.error}). Showing your last known hero.</span>`;
      }
    } else {
      current = HeroSystem.load("guest");
    }

    function renderPreview() {
      preview.innerHTML = HeroSystem.renderSvg(current, 96);
    }

    function buildColorSwatches(container, choices, currentKey, onPick, colorFn) {
      container.innerHTML = "";
      Object.keys(choices).forEach((key) => {
        const choice = choices[key];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "swatch-btn" + (key === currentKey ? " selected" : "");
        btn.title = choice.label;
        btn.innerHTML = `<span class="swatch-dot" style="background:${colorFn(choice)}"></span>${choice.label}`;
        btn.addEventListener("click", () => onPick(key));
        container.appendChild(btn);
      });
    }

    function buildGenderSwatches() {
      if (!genderRow) return;
      genderRow.innerHTML = "";
      Object.keys(options.genders).forEach((key) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "swatch-btn" + (key === current.gender ? " selected" : "");
        btn.textContent = options.genders[key];
        btn.addEventListener("click", () => {
          current = HeroSystem.changeGender(current, key);
          rerenderAll();
        });
        genderRow.appendChild(btn);
      });
    }

    function buildHairStyleSwatches() {
      hairStyleRow.innerHTML = "";
      const styles = HeroSystem.getHairstylesForGender(current.gender);
      Object.keys(styles).forEach((styleKey) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "swatch-btn" + (styleKey === current.hairStyle ? " selected" : "");
        btn.textContent = styles[styleKey].label;
        btn.addEventListener("click", () => {
          current = HeroSystem.sanitize(Object.assign({}, current, { hairStyle: styleKey }));
          rerenderAll();
        });
        hairStyleRow.appendChild(btn);
      });
    }

    function rerenderAll() {
      renderPreview();
      buildGenderSwatches();
      if (skinRow) {
        buildColorSwatches(skinRow, options.skinTones, current.skinTone, (key) => {
          current = HeroSystem.sanitize(Object.assign({}, current, { skinTone: key }));
          rerenderAll();
        }, (choice) => choice.color);
      }
      buildColorSwatches(outfitRow, options.outfitColors, current.outfitColor, (key) => {
        current = HeroSystem.sanitize(Object.assign({}, current, { outfitColor: key }));
        rerenderAll();
      }, (choice) => choice.main);
      buildHairStyleSwatches();
      buildColorSwatches(hairColorRow, options.hairColors, current.hairColor, (key) => {
        current = HeroSystem.sanitize(Object.assign({}, current, { hairColor: key }));
        rerenderAll();
      }, (choice) => choice.color);
    }

    saveBtn.addEventListener("click", async () => {
      saveBtn.disabled = true;
      const original = saveBtn.textContent;
      saveBtn.textContent = "SAVING...";
      statusEl.innerHTML = "";

      if (window.StudyBossAPI && StudyBossAPI.isLoggedIn()) {
        // Logged in: the backend is the source of truth. Only show
        // success once it confirms the save; on failure, show a clear
        // error, keep editing state, and keep the user logged in.
        const res = await HeroSystem.saveToAccount(current);
        if (res.success) {
          current = res.hero;
          saveBtn.textContent = "SAVED!";
          statusEl.innerHTML = "";
        } else {
          saveBtn.textContent = original;
          statusEl.innerHTML = `<span class="error-box">Could not save your hero (${res.message || res.error || "unknown error"}). Please try again.</span>`;
        }
      } else {
        // Logged out: fall back to the local guest cache only.
        current = HeroSystem.save(current, "guest");
        saveBtn.textContent = "SAVED!";
        statusEl.textContent = "Log in to save this hero to your account for online battles.";
      }

      saveBtn.disabled = false;
      setTimeout(() => {
        if (saveBtn.textContent === "SAVED!") saveBtn.textContent = "SAVE HERO";
      }, 1200);
    });

    rerenderAll();
  }

  document.addEventListener("DOMContentLoaded", () => {
    if (document.body.dataset.page === "home") {
      initHeroCustomization();
    }
  });

  // Exposed so login.html can trigger a re-init after account hero loads.
  window.initHeroCustomization = initHeroCustomization;
})();
