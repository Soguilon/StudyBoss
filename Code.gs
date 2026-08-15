/* ==========================================================
   Code.gs
   Study Boss Online — Google Apps Script backend.
   Backend/database: Google Apps Script + Google Sheets ONLY.
   No external services, no AI.

   Deploy as a Web App (Execute as: Me, Access: Anyone) and
   paste the /exec URL into js/api.js (API_URL).

   ---------------- SHEETS ----------------
   Set SHEET_ID below to your Google Sheet's ID. The script will
   auto-create the following tabs & headers on first run:

   USERS
     userId | username | usernameLower | displayName | passwordHash |
     salt | heroCustomizationJSON | createdAt

   SESSIONS
     token | userId | createdAt | lastSeenAt

   ROOMS  (a room IS the battle: host+joiner+state, per the
           "don't overcomplicate the database" guidance)
     roomCode | hostUserId | hostDisplayName | hostHeroJSON |
     joinerUserId | joinerDisplayName | joinerHeroJSON |
     examType | questionsJSON | status | currentIndex | roundId |
     roundResolved | hostHP | joinerHP | winnerUserId |
     submissionsJSON | createdAt | updatedAt

   BATTLES (finished online battle history — optional, additive)
     roomCode | hostUserId | joinerUserId | winnerUserId |
     examType | totalQuestions | finishedAt
   ========================================================== */

const SHEET_ID = "1itcbr5vgSWbVPjxHpxL_OuI7s4a9LAF0kvAMLruIzos";

const MAX_HP = 100;
const DAMAGE_PER_HIT = 10;
const SESSION_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const ROOM_EXPIRE_MS = 60 * 60 * 1000; // 1 hour idle rooms are treated as expired
const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no O/0, I/1

// ---------------- HTTP ENTRY POINT ----------------

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonOut({ success: false, error: "BAD_REQUEST", message: "Invalid request body." });
  }

  const action = body.action;
  try {
    switch (action) {
      case "register": return jsonOut(handleRegister(body));
      case "login": return jsonOut(handleLogin(body));
      case "logout": return jsonOut(handleLogout(body));
      case "validateSession": return jsonOut(handleValidateSession(body));
      case "getProfile": return jsonOut(handleGetProfile(body));
      case "saveHero": return jsonOut(handleSaveHero(body));
      case "createRoom": return jsonOut(handleCreateRoom(body));
      case "getRoom": return jsonOut(handleGetRoom(body));
      case "joinRoom": return jsonOut(handleJoinRoom(body));
      case "cancelRoom": return jsonOut(handleCancelRoom(body));
      case "getBattleState": return jsonOut(handleGetBattleState(body));
      case "submitAnswer": return jsonOut(handleSubmitAnswer(body));
      case "leaveRoom": return jsonOut(handleLeaveRoom(body));
      default:
        return jsonOut({ success: false, error: "UNKNOWN_ACTION", message: "Unknown action." });
    }
  } catch (err) {
    // Never leak stack traces / internal details to the frontend.
    return jsonOut({ success: false, error: "SERVER_ERROR", message: "Something went wrong." });
  }
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// ---------------- SHEET HELPERS ----------------

function ss_() {
  return SpreadsheetApp.openById(SHEET_ID);
}

const SHEET_SCHEMAS = {
  USERS: ["userId", "username", "usernameLower", "displayName", "passwordHash", "salt", "heroCustomizationJSON", "createdAt"],
  SESSIONS: ["token", "userId", "createdAt", "lastSeenAt"],
  ROOMS: ["roomCode", "hostUserId", "hostDisplayName", "hostHeroJSON", "joinerUserId", "joinerDisplayName", "joinerHeroJSON",
    "examType", "questionsJSON", "status", "currentIndex", "roundId", "roundResolved", "hostHP", "joinerHP",
    "winnerUserId", "submissionsJSON", "createdAt", "updatedAt"],
  BATTLES: ["roomCode", "hostUserId", "joinerUserId", "winnerUserId", "examType", "totalQuestions", "finishedAt"]
};

function getSheet_(name) {
  const spreadsheet = ss_();
  let sheet = spreadsheet.getSheetByName(name);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(name);
    sheet.appendRow(SHEET_SCHEMAS[name]);
  } else if (sheet.getLastRow() === 0) {
    sheet.appendRow(SHEET_SCHEMAS[name]);
  }
  return sheet;
}

function headerIndex_(sheet) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const map = {};
  headers.forEach((h, i) => { map[h] = i; });
  return map;
}

// Finds a row by column value. Returns { rowNum, row, cols } or null. rowNum is 1-indexed sheet row.
function findRow_(sheet, colName, value) {
  const cols = headerIndex_(sheet);
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  const data = sheet.getRange(2, 1, lastRow - 1, sheet.getLastColumn()).getValues();
  for (let i = 0; i < data.length; i++) {
    if (String(data[i][cols[colName]]) === String(value)) {
      return { rowNum: i + 2, row: data[i], cols };
    }
  }
  return null;
}

function rowToObject_(row, cols) {
  const obj = {};
  Object.keys(cols).forEach((key) => { obj[key] = row[cols[key]]; });
  return obj;
}

function writeRow_(sheet, rowNum, cols, obj) {
  const width = sheet.getLastColumn();
  const current = sheet.getRange(rowNum, 1, 1, width).getValues()[0];
  Object.keys(obj).forEach((key) => {
    if (cols.hasOwnProperty(key)) current[cols[key]] = obj[key];
  });
  sheet.getRange(rowNum, 1, 1, width).setValues([current]);
}

function appendObject_(sheet, obj) {
  const cols = headerIndex_(sheet);
  const width = sheet.getLastColumn();
  const row = new Array(width).fill("");
  Object.keys(obj).forEach((key) => {
    if (cols.hasOwnProperty(key)) row[cols[key]] = obj[key];
  });
  sheet.appendRow(row);
}

// ---------------- CRYPTO / IDS ----------------

function makeId_(prefix) {
  return (prefix || "id") + "_" + Utilities.getUuid().replace(/-/g, "").slice(0, 16);
}

function makeToken_() {
  return Utilities.getUuid().replace(/-/g, "") + Utilities.getUuid().replace(/-/g, "");
}

function randomSalt_() {
  return Utilities.getUuid().replace(/-/g, "");
}

function hashPassword_(password, salt) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ":" + password);
  return bytes.map((b) => ("0" + (b & 0xFF).toString(16)).slice(-2)).join("");
}

function makeRoomCode_() {
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += ROOM_CODE_CHARS.charAt(Math.floor(Math.random() * ROOM_CODE_CHARS.length));
  }
  return code;
}

function uniqueRoomCode_(sheet) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const code = makeRoomCode_();
    if (!findRow_(sheet, "roomCode", code)) return code;
  }
  throw new Error("Could not generate a unique room code.");
}

// ---------------- AUTH HELPERS ----------------

// How often lastSeenAt is allowed to be written to the SESSIONS sheet,
// per session. Auth/expiry is still checked on every single request —
// this only throttles the (non-security-relevant) "touch" write so fast
// multiplayer polling (~700ms) doesn't hit Google Sheets with a write on
// every request.
const LAST_SEEN_TOUCH_INTERVAL_MS = 45 * 1000; // 45s (within the 30-60s window)

// Resolves the authenticated user from a session token. NEVER trusts a
// frontend-supplied user ID directly — only the token is trusted, and it
// is looked up server-side. Session validity/expiration is checked on
// every call; only the lastSeenAt "touch" write is throttled.
function requireAuth_(body) {
  const token = body.token;
  if (!token) return null;
  const sessions = getSheet_("SESSIONS");
  const found = findRow_(sessions, "token", token);
  if (!found) return null;
  const session = rowToObject_(found.row, found.cols);
  const age = Date.now() - Number(session.createdAt);
  if (age > SESSION_MAX_AGE_MS) return null;

  // Only write lastSeenAt if it hasn't been touched recently. This keeps
  // the session "alive" for expiry purposes without writing to Sheets on
  // every single poll — expiration itself is still based on createdAt
  // above, so throttling this write never weakens the expiry check.
  const lastSeenAt = Number(session.lastSeenAt) || 0;
  if (Date.now() - lastSeenAt > LAST_SEEN_TOUCH_INTERVAL_MS) {
    writeRow_(sessions, found.rowNum, found.cols, { lastSeenAt: Date.now() });
  }

  const users = getSheet_("USERS");
  const userFound = findRow_(users, "userId", session.userId);
  if (!userFound) return null;
  return rowToObject_(userFound.row, userFound.cols);
}

function isValidUsername_(username) {
  return typeof username === "string" && /^[A-Za-z0-9_]{3,20}$/.test(username);
}

function isValidPassword_(password) {
  return typeof password === "string" && password.length >= 6;
}

function publicUser_(user) {
  return { userId: user.userId, username: user.username, displayName: user.displayName };
}

// ---------------- AUTH ACTIONS ----------------

function handleRegister(body) {
  const username = (body.username || "").trim();
  const password = body.password || "";
  const displayName = (body.displayName || username).trim().slice(0, 30);

  if (!isValidUsername_(username)) {
    return { success: false, error: "INVALID_USERNAME", message: "Username must be 3-20 letters, numbers, or underscores." };
  }
  if (!isValidPassword_(password)) {
    return { success: false, error: "INVALID_PASSWORD", message: "Password must be at least 6 characters." };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const users = getSheet_("USERS");
    if (findRow_(users, "usernameLower", username.toLowerCase())) {
      return { success: false, error: "USERNAME_TAKEN", message: "That username is already taken." };
    }

    const salt = randomSalt_();
    const passwordHash = hashPassword_(password, salt);
    const userId = makeId_("u");

    appendObject_(users, {
      userId,
      username,
      usernameLower: username.toLowerCase(),
      displayName,
      passwordHash,
      salt,
      heroCustomizationJSON: "",
      createdAt: Date.now()
    });

    return { success: true, data: { userId } };
  } finally {
    lock.releaseLock();
  }
}

function handleLogin(body) {
  const username = (body.username || "").trim();
  const password = body.password || "";

  const users = getSheet_("USERS");
  const found = findRow_(users, "usernameLower", username.toLowerCase());
  if (!found) {
    return { success: false, error: "INVALID_CREDENTIALS", message: "Incorrect username or password." };
  }
  const user = rowToObject_(found.row, found.cols);
  const attemptHash = hashPassword_(password, user.salt);
  if (attemptHash !== user.passwordHash) {
    return { success: false, error: "INVALID_CREDENTIALS", message: "Incorrect username or password." };
  }

  const token = makeToken_();
  const sessions = getSheet_("SESSIONS");
  appendObject_(sessions, {
    token,
    userId: user.userId,
    createdAt: Date.now(),
    lastSeenAt: Date.now()
  });

  return {
    success: true,
    data: { token, userId: user.userId, username: user.username, displayName: user.displayName }
  };
}

function handleLogout(body) {
  const token = body.token;
  if (!token) return { success: true };
  const sessions = getSheet_("SESSIONS");
  const found = findRow_(sessions, "token", token);
  if (found) sessions.deleteRow(found.rowNum);
  return { success: true };
}

function handleValidateSession(body) {
  const user = requireAuth_(body);
  if (!user) return { success: false, error: "INVALID_SESSION", message: "Session expired. Please log in again." };
  return { success: true, data: publicUser_(user) };
}

// ---------------- PROFILE ACTIONS ----------------

function handleGetProfile(body) {
  const user = requireAuth_(body);
  if (!user) return { success: false, error: "INVALID_SESSION", message: "Please log in." };
  let hero = null;
  try {
    hero = user.heroCustomizationJSON ? JSON.parse(user.heroCustomizationJSON) : null;
  } catch (e) { hero = null; }
  return { success: true, data: Object.assign(publicUser_(user), { heroCustomization: hero }) };
}

function handleSaveHero(body) {
  const user = requireAuth_(body);
  if (!user) return { success: false, error: "INVALID_SESSION", message: "Please log in." };
  const hero = body.heroCustomization || {};
  const users = getSheet_("USERS");
  const found = findRow_(users, "userId", user.userId);
  if (!found) return { success: false, error: "USER_NOT_FOUND" };
  writeRow_(users, found.rowNum, found.cols, { heroCustomizationJSON: JSON.stringify(hero) });
  return { success: true, data: { heroCustomization: hero } };
}

// ---------------- ROOM / BATTLE HELPERS ----------------

function safeQuestionsForClient_(questions, revealAnswers) {
  return (questions || []).map((q) => {
    const copy = { id: q.id, type: q.type, prompt: q.prompt, options: q.options || null, source: q.source };
    if (revealAnswers) copy.correctAnswer = q.correctAnswer;
    return copy;
  });
}

function roomToClient_(roomObj, forUserId) {
  let questions = [];
  let submissions = [];
  try { questions = JSON.parse(roomObj.questionsJSON || "[]"); } catch (e) {}
  try { submissions = JSON.parse(roomObj.submissionsJSON || "[]"); } catch (e) {}

  const currentIndex = Number(roomObj.currentIndex) || 0;
  const roundResolved = String(roomObj.roundResolved) === "true";
  const currentQuestion = questions[currentIndex] || null;

  // Only reveal the correct answer once the round is resolved, so the
  // opponent can't peek at it mid-round from network traffic.
  const clientQuestion = currentQuestion
    ? Object.assign(
        { id: currentQuestion.id, type: currentQuestion.type, prompt: currentQuestion.prompt, options: currentQuestion.options || null },
        roundResolved ? { correctAnswer: currentQuestion.correctAnswer } : {}
      )
    : null;

  const mySubmitted = submissions.some((s) => s.roundId === Number(roomObj.roundId) && s.userId === forUserId);

  let hostHero = null, joinerHero = null;
  try { hostHero = roomObj.hostHeroJSON ? JSON.parse(roomObj.hostHeroJSON) : null; } catch (e) {}
  try { joinerHero = roomObj.joinerHeroJSON ? JSON.parse(roomObj.joinerHeroJSON) : null; } catch (e) {}

  return {
    roomCode: roomObj.roomCode,
    status: roomObj.status,
    examType: roomObj.examType,
    totalQuestions: questions.length,
    currentIndex,
    roundId: Number(roomObj.roundId),
    roundResolved,
    question: clientQuestion,
    hostUserId: roomObj.hostUserId,
    hostDisplayName: roomObj.hostDisplayName,
    hostHero,
    hostHP: Number(roomObj.hostHP),
    joinerUserId: roomObj.joinerUserId,
    joinerDisplayName: roomObj.joinerDisplayName,
    joinerHero,
    joinerHP: Number(roomObj.joinerHP),
    winnerUserId: roomObj.winnerUserId || null,
    youSubmittedThisRound: mySubmitted,
    lastRoundResult: roomObj._lastRoundResult || null
  };
}

function isRoomExpired_(roomObj) {
  return (Date.now() - Number(roomObj.updatedAt)) > ROOM_EXPIRE_MS;
}

// ---------------- ROOM ACTIONS ----------------

function handleCreateRoom(body) {
  const user = requireAuth_(body);
  if (!user) return { success: false, error: "INVALID_SESSION", message: "Please log in to host." };

  const examType = body.examType || "mixed";
  const questions = Array.isArray(body.questions) ? body.questions : [];
  if (questions.length < 4) {
    return { success: false, error: "NOT_ENOUGH_QUESTIONS", message: "Not enough questions to host a battle." };
  }
  // Validate each question has the minimum required shape server-side.
  for (const q of questions) {
    if (!q || !q.prompt || !q.correctAnswer || !q.type) {
      return { success: false, error: "INVALID_QUESTION_DATA", message: "Question data is malformed." };
    }
  }

  let heroJSON = "";
  try {
    heroJSON = user.heroCustomizationJSON ? user.heroCustomizationJSON : "";
  } catch (e) {}

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  let roomCode;
  try {
    const rooms = getSheet_("ROOMS");
    roomCode = uniqueRoomCode_(rooms);
    appendObject_(rooms, {
      roomCode,
      hostUserId: user.userId,
      hostDisplayName: user.displayName,
      hostHeroJSON: heroJSON,
      joinerUserId: "",
      joinerDisplayName: "",
      joinerHeroJSON: "",
      examType,
      questionsJSON: JSON.stringify(questions),
      status: "waiting",
      currentIndex: 0,
      roundId: 1,
      roundResolved: false,
      hostHP: MAX_HP,
      joinerHP: MAX_HP,
      winnerUserId: "",
      submissionsJSON: "[]",
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
  } finally {
    lock.releaseLock();
  }

  return { success: true, data: { roomCode } };
}

function handleGetRoom(body) {
  const user = requireAuth_(body);
  if (!user) return { success: false, error: "INVALID_SESSION", message: "Please log in." };
  const roomCode = (body.roomCode || "").toUpperCase().trim();
  const rooms = getSheet_("ROOMS");
  const found = findRow_(rooms, "roomCode", roomCode);
  if (!found) return { success: false, error: "ROOM_NOT_FOUND", message: "Room not found." };
  const roomObj = rowToObject_(found.row, found.cols);
  return { success: true, data: roomToClient_(roomObj, user.userId) };
}

function handleJoinRoom(body) {
  const user = requireAuth_(body);
  if (!user) return { success: false, error: "INVALID_SESSION", message: "Please log in to join." };
  const roomCode = (body.roomCode || "").toUpperCase().trim();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const rooms = getSheet_("ROOMS");
    const found = findRow_(rooms, "roomCode", roomCode);
    if (!found) return { success: false, error: "ROOM_NOT_FOUND", message: "Room not found." };
    const roomObj = rowToObject_(found.row, found.cols);

    if (isRoomExpired_(roomObj) && roomObj.status === "waiting") {
      return { success: false, error: "ROOM_EXPIRED", message: "This room has expired." };
    }
    if (roomObj.status === "cancelled") {
      return { success: false, error: "ROOM_CANCELLED", message: "This room has been cancelled." };
    }
    if (roomObj.status !== "waiting") {
      return { success: false, error: "ROOM_FULL", message: "Battle is already full or already started." };
    }
    if (roomObj.hostUserId === user.userId) {
      return { success: false, error: "CANNOT_JOIN_OWN_ROOM", message: "You cannot join your own room." };
    }

    let heroJSON = user.heroCustomizationJSON || "";

    writeRow_(rooms, found.rowNum, found.cols, {
      joinerUserId: user.userId,
      joinerDisplayName: user.displayName,
      joinerHeroJSON: heroJSON,
      status: "active",
      hostHP: MAX_HP,
      joinerHP: MAX_HP,
      currentIndex: 0,
      roundId: 1,
      roundResolved: false,
      submissionsJSON: "[]",
      updatedAt: Date.now()
    });

    return { success: true, data: { roomCode } };
  } finally {
    lock.releaseLock();
  }
}

function handleCancelRoom(body) {
  const user = requireAuth_(body);
  if (!user) return { success: false, error: "INVALID_SESSION", message: "Please log in." };
  const roomCode = (body.roomCode || "").toUpperCase().trim();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const rooms = getSheet_("ROOMS");
    const found = findRow_(rooms, "roomCode", roomCode);
    if (!found) return { success: false, error: "ROOM_NOT_FOUND", message: "Room not found." };
    const roomObj = rowToObject_(found.row, found.cols);
    if (roomObj.hostUserId !== user.userId) {
      return { success: false, error: "NOT_HOST", message: "Only the host can cancel this room." };
    }
    writeRow_(rooms, found.rowNum, found.cols, { status: "cancelled", updatedAt: Date.now() });
    return { success: true };
  } finally {
    lock.releaseLock();
  }
}

function handleLeaveRoom(body) {
  const user = requireAuth_(body);
  if (!user) return { success: false, error: "INVALID_SESSION", message: "Please log in." };
  const roomCode = (body.roomCode || "").toUpperCase().trim();

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const rooms = getSheet_("ROOMS");
    const found = findRow_(rooms, "roomCode", roomCode);
    if (!found) return { success: false, error: "ROOM_NOT_FOUND", message: "Room not found." };
    const roomObj = rowToObject_(found.row, found.cols);

    if (roomObj.status === "active" && (roomObj.hostUserId === user.userId || roomObj.joinerUserId === user.userId)) {
      // The remaining player automatically wins if the battle was active.
      const winnerId = roomObj.hostUserId === user.userId ? roomObj.joinerUserId : roomObj.hostUserId;
      writeRow_(rooms, found.rowNum, found.cols, { status: "finished", winnerUserId: winnerId, updatedAt: Date.now() });
    } else if (roomObj.status === "waiting" && roomObj.hostUserId === user.userId) {
      writeRow_(rooms, found.rowNum, found.cols, { status: "cancelled", updatedAt: Date.now() });
    }
    return { success: true };
  } finally {
    lock.releaseLock();
  }
}

function handleGetBattleState(body) {
  const user = requireAuth_(body);
  if (!user) return { success: false, error: "INVALID_SESSION", message: "Please log in." };
  const roomCode = (body.roomCode || "").toUpperCase().trim();
  const rooms = getSheet_("ROOMS");
  const found = findRow_(rooms, "roomCode", roomCode);
  if (!found) return { success: false, error: "ROOM_NOT_FOUND", message: "Room not found." };
  const roomObj = rowToObject_(found.row, found.cols);

  if (roomObj.hostUserId !== user.userId && roomObj.joinerUserId !== user.userId) {
    return { success: false, error: "NOT_IN_ROOM", message: "You are not part of this battle." };
  }

  return { success: true, data: roomToClient_(roomObj, user.userId) };
}

// The core competitive-answer resolution. Uses LockService so concurrent
// submissions from both players are handled safely and only ONE
// resolution ever happens per round.
function handleSubmitAnswer(body) {
  const user = requireAuth_(body);
  if (!user) return { success: false, error: "INVALID_SESSION", message: "Please log in." };
  const roomCode = (body.roomCode || "").toUpperCase().trim();
  const questionIndex = Number(body.questionIndex);
  const answer = (body.answer === null || body.answer === undefined) ? "" : String(body.answer);

  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const rooms = getSheet_("ROOMS");
    const found = findRow_(rooms, "roomCode", roomCode);
    if (!found) return { success: false, error: "ROOM_NOT_FOUND", message: "Room not found." };
    const roomObj = rowToObject_(found.row, found.cols);

    if (roomObj.status !== "active") {
      return { success: false, error: "BATTLE_NOT_ACTIVE", message: "This battle is not active." };
    }
    if (roomObj.hostUserId !== user.userId && roomObj.joinerUserId !== user.userId) {
      return { success: false, error: "NOT_IN_ROOM", message: "You are not part of this battle." };
    }
    if (questionIndex !== Number(roomObj.currentIndex)) {
      return { success: false, error: "STALE_QUESTION", message: "This question has already moved on." };
    }
    if (String(roomObj.roundResolved) === "true") {
      return { success: false, error: "ALREADY_RESOLVED", message: "This question is already resolved." };
    }

    let questions = [];
    try { questions = JSON.parse(roomObj.questionsJSON || "[]"); } catch (e) {}
    const question = questions[questionIndex];
    if (!question) return { success: false, error: "NO_QUESTION", message: "No active question." };

    let submissions = [];
    try { submissions = JSON.parse(roomObj.submissionsJSON || "[]"); } catch (e) {}

    const roundId = Number(roomObj.roundId);
    const alreadySubmitted = submissions.some((s) => s.roundId === roundId && s.userId === user.userId);
    if (alreadySubmitted) {
      return { success: false, error: "ALREADY_SUBMITTED", message: "You already answered this question." };
    }

    const isCorrect = answer.trim().toLowerCase() === String(question.correctAnswer).trim().toLowerCase();

    // Server-generated timestamp — the client's clock is never trusted.
    submissions.push({
      roundId,
      userId: user.userId,
      answer,
      isCorrect,
      serverTimestamp: Date.now()
    });

    const isHost = roomObj.hostUserId === user.userId;
    const opponentId = isHost ? roomObj.joinerUserId : roomObj.hostUserId;
    const opponentSubmitted = submissions.some((s) => s.roundId === roundId && s.userId === opponentId);

    let hostHP = Number(roomObj.hostHP);
    let joinerHP = Number(roomObj.joinerHP);
    let resolved = false;
    let resultForCaller = { isCorrect, dealtDamage: false };

    // Determine the earliest submission(s) for this round so far.
    const roundSubs = submissions.filter((s) => s.roundId === roundId).sort((a, b) => a.serverTimestamp - b.serverTimestamp);
    const earliestCorrect = roundSubs.find((s) => s.isCorrect);

    if (earliestCorrect) {
      // Earliest correct answer deals damage; resolve immediately (this
      // also correctly handles: first wrong, second correct -> second wins).
      const attackerIsHost = earliestCorrect.userId === roomObj.hostUserId;
      if (attackerIsHost) {
        joinerHP = Math.max(0, joinerHP - DAMAGE_PER_HIT);
      } else {
        hostHP = Math.max(0, hostHP - DAMAGE_PER_HIT);
      }
      resolved = true;
      resultForCaller.dealtDamage = (earliestCorrect.userId === user.userId);
    } else if (opponentSubmitted) {
      // Both players have now submitted for this round and neither was
      // correct: no damage, round resolves with no winner.
      resolved = true;
    }
    // else: only one (possibly wrong) submission so far — wait for the
    // other player, per the "wrong answer doesn't end the round" rule.

    let status = roomObj.status;
    let winnerUserId = "";
    let nextIndex = Number(roomObj.currentIndex);
    let nextRoundId = roundId;
    let nextResolved = resolved;

    if (resolved) {
      if (hostHP <= 0 || joinerHP <= 0) {
        status = "finished";
        winnerUserId = hostHP <= 0 ? roomObj.joinerUserId : roomObj.hostUserId;
        // Record battle history (additive; failure here should not break the response).
        try {
          appendObject_(getSheet_("BATTLES"), {
            roomCode,
            hostUserId: roomObj.hostUserId,
            joinerUserId: roomObj.joinerUserId,
            winnerUserId,
            examType: roomObj.examType,
            totalQuestions: questions.length,
            finishedAt: Date.now()
          });
        } catch (e) {}
      } else if (nextIndex + 1 >= questions.length) {
        // Ran out of questions before either HP hit 0: higher HP wins.
        status = "finished";
        winnerUserId = hostHP === joinerHP ? "" : (hostHP > joinerHP ? roomObj.hostUserId : roomObj.joinerUserId);
      } else {
        nextIndex = nextIndex + 1;
        nextRoundId = roundId + 1;
        nextResolved = false;
      }
    }

    writeRow_(rooms, found.rowNum, found.cols, {
      hostHP,
      joinerHP,
      status,
      winnerUserId,
      currentIndex: nextIndex,
      roundId: nextRoundId,
      roundResolved: nextResolved,
      submissionsJSON: JSON.stringify(submissions),
      updatedAt: Date.now()
    });

    return { success: true, data: resultForCaller };
  } finally {
    lock.releaseLock();
  }
}
