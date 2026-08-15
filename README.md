# Study Boss

## Project Name
Study Boss

## Project Purpose
Study Boss is a gamified study web application built as a BSIS student
project. Students upload their own study material (TXT, PDF, or DOCX),
and the app automatically turns that material into quiz questions used
in a simple turn-based "boss battle." Answering correctly damages the
boss; answering incorrectly damages the player. The goal is to make
reviewing notes more engaging than a plain quiz.

## Features
- Upload TXT, PDF, or DOCX study material
- Rule-based extraction of term/definition pairs from the uploaded text
- Automatic generation of three question types: Multiple Choice,
  Identification, and True/False
- Turn-based boss battle with Player HP and Boss HP
- Victory / Defeat screens with accuracy statistics
- Review Mistakes section (view, delete individual, clear all)
- Home dashboard with real statistics pulled from LocalStorage
  (questions answered, accuracy, bosses defeated, recent materials)
- Pixel-art, retro-RPG themed UI
- Fully responsive layout (mobile through desktop)

## Technology Used
- HTML5
- CSS3 (Flexbox, Grid, media queries — mobile-first)
- Vanilla JavaScript (no frameworks)
- LocalStorage for all data persistence
- pdf.js (CDN) — used only to extract raw text from PDF files
- mammoth.js (CDN) — used only to extract raw text from DOCX files

No backend, no database, and no server-side code are used. The entire
application runs in the browser.

## Why AI Is NOT Used
This project intentionally avoids AI, machine learning, and any LLM or
external AI API (including OpenAI, Claude, Gemini, etc.). The
assignment requires demonstrating that useful, interactive study tools
can be built with straightforward, transparent, rule-based logic that
a student can fully read, understand, and explain — with no "black
box" behavior and no reliance on paid or rate-limited external AI
services.

## How Rule-Based Question Generation Works
Question generation happens entirely through pattern matching and
predefined templates — there is no AI or statistical model involved.

1. **Text extraction** — the uploaded file's raw text is extracted
   (directly for TXT, via pdf.js for PDF, via mammoth.js for DOCX).
2. **Term/definition detection** — the extracted text is scanned line
   by line and sentence by sentence using regular expressions that
   look for common study-note patterns, such as:
   - `TERM: Definition`
   - `TERM - Definition`
   - `TERM is ...`
   - `TERM refers to ...`
   - `TERM means ...`
   - `TERM is defined as ...`
3. **Validation** — every detected term/definition pair is checked for
   reasonable length and content before being used. Duplicate terms
   are removed.
4. **Question building** — each valid pair is turned into up to three
   question templates:
   - **Multiple Choice**: the definition is shown, and distractor
     options are pulled from other detected terms (duplicates are
     rejected).
   - **Identification**: the definition is shown, and the user types
     the term.
   - **True/False**: a statement is built from the term and
     definition, sometimes swapping in a different term to make the
     statement false.
5. **Final validation** — every generated question is checked again
   (non-empty prompt, valid correct answer, unique options, etc.)
   before being added to the question set. If too few valid questions
   can be generated, the app shows a clear error instead of starting
   a battle.

## How to Run the Project
1. Unzip `Study-Boss.zip`.
2. Open `index.html` in any modern web browser (Chrome, Edge, Firefox).
   No server or installation is required — it is a static site.
   (Optional: serving the folder with a simple local server such as
   `npx serve` or the VS Code "Live Server" extension avoids any
   browser file-access restrictions on some systems, particularly for
   PDF/DOCX parsing.)
3. From the Home page, click **START STUDYING**.
4. On the Upload page, choose a TXT, PDF, or DOCX file and click
   **PROCESS FILE**.
5. Review the summary, then click **START BATTLE**.
6. Answer questions to defeat the boss. Wrong answers are saved
   automatically to the Review Mistakes page.

## Supported File Types
- **TXT** — fully supported, read directly by the browser.
- **PDF** — supported via pdf.js; works best with PDFs that contain
  real selectable text (not scanned images).
- **DOCX** — supported via mammoth.js, which extracts raw text from
  the document body.

## LocalStorage Usage
All application data is stored in the browser's LocalStorage — nothing
is sent to a server:

- `sb_materials` — metadata about uploaded study materials (file name,
  questions generated, terms detected, date)
- `sb_current_questions` — the question set generated from the most
  recently processed file
- `sb_active_battle` — the in-progress battle state (HP, current
  question index, running correct/wrong counts), so a battle survives
  an accidental page refresh
- `sb_mistakes` — saved incorrect answers for the Review Mistakes page
- `sb_stats` — cumulative statistics (total answered, total correct,
  total wrong, bosses defeated) shown on the Home dashboard

## Limitations
- Rule-based extraction works best with structured study materials
  (clear "Term: Definition" style notes). Free-flowing paragraphs with
  no clear term/definition structure will produce few or no questions.
- Poorly formatted or unstructured documents may produce fewer usable
  questions than expected.
- Scanned PDFs (image-only, no real text layer) will not produce
  readable text, since this project does not use OCR.
- The system does not use AI — it cannot "understand" meaning the way
  an AI model would, so unusual or highly non-standard phrasing may
  not be detected.
- Question quality and quantity depend directly on how well the
  uploaded study material follows a recognizable definition pattern.
- Multiple Choice questions require enough distinct terms in the
  material to build fair distractor options; very short documents may
  only generate Identification or True/False questions.

## Project Structure
```
Study-Boss/
├── index.html          Home / Dashboard
├── upload.html          Upload & question generation
├── battle.html           Boss battle screen
├── results.html          Victory / Defeat results
├── review.html            Review Mistakes
├── css/
│   ├── style.css          Core pixel-art theme
│   └── responsive.css     Mobile-first responsive rules
├── js/
│   ├── app.js              Shared UI helpers (dashboard rendering)
│   ├── storage.js          Centralized LocalStorage utility
│   ├── fileHandler.js      File reading / text extraction
│   ├── textProcessor.js    Rule-based term/definition extraction
│   ├── questionGenerator.js Rule-based question building & validation
│   └── battle.js            Battle state & turn logic
├── assets/
│   └── images/
└── README.md
```

---

# ONLINE UPGRADE (v2): Accounts + Online Battles + Expanded Hero

This section documents the additions on top of the original Study Boss
project. The original single-player app (upload → generate questions →
battle a random boss) is unchanged and still works fully offline with
LocalStorage. Everything below is additive.

## 1. What's new

- **Expanded hero customization** (`js/hero.js`, `js/customize.js`):
  gender selection, 9 skin tones, 19 outfit colors, 15 hair colors, and
  10 gender-filtered hairstyles each for Male and Female. Still visual
  only — never touches damage/HP/accuracy.
- **Accounts** (`login.html`, `js/api.js`, `Code.gs`): register/login/
  logout with hashed+salted passwords stored in Google Sheets, session
  tokens, and account-bound hero customization.
- **Online Battle** (`online.html`): host a room from a processed study
  file, get a 6-character room code, and have a second logged-in player
  join and battle using the same questions. The backend (Google Apps
  Script) is authoritative for HP, answer order, and the winner.

## 2. Google Sheet setup

1. Create a new Google Sheet. Copy its ID from the URL:
   `https://docs.google.com/spreadsheets/d/`**`THIS_PART`**`/edit`
2. Open **Extensions → Apps Script**, delete the default `Code.gs`
   content, and paste in this project's `Code.gs`.
3. In `Code.gs`, set:
   ```js
   const SHEET_ID = "YOUR_SHEET_ID_HERE";
   ```
4. You do **not** need to manually create tabs/columns — the script
   auto-creates them on first run: `USERS`, `SESSIONS`, `ROOMS`,
   `BATTLES` (see the column list documented in the comment block at
   the top of `Code.gs`).

### Sheet/column summary

| Sheet | Columns |
|---|---|
| USERS | userId, username, usernameLower, displayName, passwordHash, salt, heroCustomizationJSON, createdAt |
| SESSIONS | token, userId, createdAt, lastSeenAt |
| ROOMS | roomCode, hostUserId, hostDisplayName, hostHeroJSON, joinerUserId, joinerDisplayName, joinerHeroJSON, examType, questionsJSON, status, currentIndex, roundId, roundResolved, hostHP, joinerHP, winnerUserId, submissionsJSON, createdAt, updatedAt |
| BATTLES | roomCode, hostUserId, joinerUserId, winnerUserId, examType, totalQuestions, finishedAt |

A `ROOM` row doubles as the battle's live state (per the "don't
overcomplicate the database" guidance) instead of a separate
BATTLE_PLAYERS/BATTLE_STATE sheet.

## 3. Deploy the Apps Script Web App

1. In the Apps Script editor: **Deploy → New deployment**.
2. Type: **Web app**.
3. Execute as: **Me**.
4. Who has access: **Anyone**.
5. Click **Deploy**, authorize the requested permissions (it needs
   access to the Sheet you created), and copy the **Web app URL**
   (ends in `/exec`).

Redeploy (New deployment, not just Save) any time you change `Code.gs`.

## 4. Configure the frontend

Open `js/api.js` and set:
```js
const API_URL = "PASTE_YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE";
```
to the `/exec` URL from step 3.

## 5. Required permissions

The Web App needs permission to read/write the Google Sheet under the
deploying account ("Execute as: Me"). No other Google API scopes are
required — no external auth providers are used.

## 6. Testing registration/login

1. Open `login.html`, click "Register here", create a username
   (3–20 letters/numbers/underscore) and password (6+ chars).
2. You should be logged in automatically and see "Your Hero" load.
3. Refresh the page — you should stay logged in (session token in
   LocalStorage, validated against the SESSIONS sheet).
4. Try registering the same username again — it should be rejected.
5. Check the `USERS` sheet: `passwordHash`/`salt` are stored, never
   the raw password.

## 7. Testing hosting

1. Log in as **User A** in one browser (or normal window).
2. Go to `online.html` → **HOST BATTLE**.
3. Upload a TXT/PDF/DOCX with "Term: Definition" style notes, process
   it, pick an exam type, and click **CREATE ROOM**.
4. Note the 6-character room code shown.

## 8. Testing joining with a second account/browser

1. Log in as **User B** in a **different browser or incognito window**
   (a session token is per-browser, so this simulates two devices).
2. Go to `online.html` → **JOIN BATTLE**, enter User A's room code.
3. Both windows should transition into the battle within ~1–2 seconds
   (polling). Answer questions in both windows and confirm: only the
   first correct answer per question deals damage, HP stays in sync,
   and the battle ends when either side reaches 0 HP.

## 9. Known limitations of polling-based synchronization

- This is **not** true real-time (no WebSockets) — it's ~1–1.5 second
  polling via `getRoom` / `getBattleState`, which is what's practical
  on Google Apps Script + Sheets.
- There can be up to ~1.5 seconds of visual lag before both players see
  a state change (e.g. opponent joining, HP updating).
- `LockService` serializes concurrent `submitAnswer` calls so exactly
  one resolution happens per question, but if both players submit in
  the same instant, whoever's request reaches the lock first is
  processed first — order is still decided by the **server timestamp**
  recorded when each request is handled, not client time.
- Apps Script has execution quotas; very heavy concurrent use is not
  what this design targets — it's intentionally scoped for a small
  BSIS class project (two players per room, small rosters).
- Idle "waiting" rooms are treated as expired after 1 hour but are not
  actively garbage-collected from the sheet; a teacher/admin can
  periodically clear old rows from `ROOMS` if desired.
