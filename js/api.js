/* ==========================================================
   api.js
   Centralized frontend <-> backend communication layer.
   Talks to a Google Apps Script Web App (Code.gs) which uses
   Google Sheets as its database. ALL fetch/API calls for
   accounts and online battles go through this file.

   Configure API_URL below with your deployed Apps Script Web
   App URL (ends in /exec) after deployment. See README.md.

   Session handling: only a session TOKEN and small, non-
   sensitive display info are kept in LocalStorage. The backend
   is the source of truth for who the token belongs to.
   ========================================================== */

const StudyBossAPI = (function () {
  // ---- CONFIGURE THIS after deploying Code.gs as a Web App ----
  const API_URL = "https://script.google.com/macros/s/AKfycbwHNRmRMYvaezgz9uySOXDiRUVDq-6REVMa7pak6Zvgujjvt8p2iSrJgjp_Z8oO6zsS/exec";

  const SESSION_KEY = "sb_session"; // { token, userId, displayName, username }

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setSession(session) {
    if (!session) {
      localStorage.removeItem(SESSION_KEY);
      return;
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  function isLoggedIn() {
    const s = getSession();
    return !!(s && s.token);
  }

  // Apps Script Web Apps handle GET/POST simply and avoid CORS preflight
  // issues when we avoid custom headers, so requests are sent as POST
  // with a text/plain body containing JSON (no preflight triggered).
  async function call(action, payload) {
    if (!API_URL || API_URL.indexOf("PASTE_YOUR") === 0) {
      return { success: false, error: "API_NOT_CONFIGURED", message: "Set API_URL in js/api.js first." };
    }
    const session = getSession();
    const body = Object.assign({}, payload || {}, {
      action,
      token: session ? session.token : null
    });

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        body: JSON.stringify(body),
        headers: { "Content-Type": "text/plain;charset=utf-8" }
      });
      const data = await res.json();
      return data;
    } catch (err) {
      return { success: false, error: "NETWORK_ERROR", message: "Could not reach the server." };
    }
  }

  // ---------------- AUTH ----------------
  async function register(username, password, displayName) {
    const res = await call("register", { username, password, displayName });
    return res;
  }

  async function login(username, password) {
    const res = await call("login", { username, password });
    if (res.success) {
      setSession({
        token: res.data.token,
        userId: res.data.userId,
        username: res.data.username,
        displayName: res.data.displayName
      });
    }
    return res;
  }

  async function logout() {
    await call("logout", {});
    setSession(null);
  }

  // Clears the local session WITHOUT calling the backend. Only meant to
  // be used when the backend has already explicitly told us the session
  // is invalid/expired (e.g. an INVALID_SESSION error) — never on a
  // network error or other temporary failure.
  function clearLocalSession() {
    setSession(null);
  }

  async function validateSession() {
    if (!isLoggedIn()) return { success: false, error: "NO_SESSION" };
    const res = await call("validateSession", {});
    // Only clear the session when the backend explicitly says it's
    // invalid/expired — never on a network error or other temporary
    // failure, so auto-refresh/polling can never log the user out.
    if (!res.success && res.error === "INVALID_SESSION") setSession(null);
    return res;
  }

  // ---------------- PROFILE ----------------
  async function getProfile() {
    return call("getProfile", {});
  }

  async function saveHero(heroCustomization) {
    return call("saveHero", { heroCustomization });
  }

  // ---------------- MULTIPLAYER ----------------
  async function createRoom(examType, questions) {
    return call("createRoom", { examType, questions });
  }

  async function getRoom(roomCode) {
    return call("getRoom", { roomCode });
  }

  async function joinRoom(roomCode) {
    return call("joinRoom", { roomCode });
  }

  async function cancelRoom(roomCode) {
    return call("cancelRoom", { roomCode });
  }

  async function getBattleState(roomCode) {
    return call("getBattleState", { roomCode });
  }

  async function submitAnswer(roomCode, questionIndex, answer) {
    return call("submitAnswer", { roomCode, questionIndex, answer });
  }

  async function leaveRoom(roomCode) {
    return call("leaveRoom", { roomCode });
  }

  return {
    getSession,
    isLoggedIn,
    register,
    login,
    logout,
    clearLocalSession,
    validateSession,
    getProfile,
    saveHero,
    createRoom,
    getRoom,
    joinRoom,
    cancelRoom,
    getBattleState,
    submitAnswer,
    leaveRoom
  };
})();
