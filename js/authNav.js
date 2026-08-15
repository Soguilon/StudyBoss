/* ==========================================================
   authNav.js
   Updates the top-nav account link on every page to reflect
   whether the user is currently logged in.
   ========================================================== */
(function () {
  document.addEventListener("DOMContentLoaded", () => {
    const link = document.getElementById("nav-account-link");
    if (!link) return;
    const session = StudyBossAPI.getSession();
    if (session && session.token) {
      link.textContent = session.displayName || session.username || "Account";
      link.href = "login.html";
    } else {
      link.textContent = "Login";
      link.href = "login.html";
    }
  });
})();
