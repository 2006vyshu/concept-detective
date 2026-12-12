# Concept Detective — connected frontend + backend

This project serves the HTML/CSS/JavaScript frontend from FastAPI and connects it to Gemini from the Python backend.

## 1. Requirements
- Windows 10/11
- Python 3.11 or newer
- VS Code
- A Gemini API key from https://aistudio.google.com/api-keys

## 2. Open the project
Extract the ZIP, then in VS Code choose **File → Open Folder** and open `concept_detective`.

## 3. Create a virtual environment (PowerShell terminal)
```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
```
If PowerShell blocks activation, run this once in the same terminal:
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

## 4. Install packages
```powershell
python -m pip install --upgrade pip
pip install -r backend\requirements.txt
```

## 5. Add your Gemini API key
In VS Code Explorer:
1. Copy `.env.example`.
2. Rename the copy to `.env` (the filename is exactly `.env`, with no `.txt`).
3. Open `.env` and replace `PASTE_YOUR_GEMINI_API_KEY_HERE` with your real key.
4. Save the file.

Get a key from https://aistudio.google.com/api-keys.

**Keep the key private.** Do not paste it into `script.js`, `index.html`, screenshots, or chat messages. The `.env` file is ignored by Git.

## 6. Start the complete website
From the project root (the folder containing `backend` and `frontend`), run:
```powershell
python -m uvicorn backend.main:app --reload
```
Open http://127.0.0.1:8000 in your browser.

The frontend and backend use the same address. Do not open `index.html` directly and do not use Live Server for this connected version.

## 7. Check the backend
Open http://127.0.0.1:8000/api/health.
You should see JSON containing `"status":"ok"` and `"gemini_configured":true`.

## How the first version works
1. The student submits a problem.
2. Gemini generates a prerequisite concept trail and three diagnostic questions.
3. The student answers the questions one at a time.
4. Gemini reviews the evidence and creates a short explanation, example, and three-question quiz.
5. FastAPI scores the quiz and SQLite stores the session.

This is an initial prototype, not a validated educational assessment. The identified gap is a best-effort inference from three questions; it should be treated as a learning hypothesis, not a formal diagnosis.

## Troubleshooting
- **`GEMINI_API_KEY` missing:** confirm `.env` is in the project root, not inside `backend`, then restart Uvicorn.
- **`ModuleNotFoundError`:** activate `.venv` and rerun `pip install -r backend\requirements.txt`.
- **PowerShell activation blocked:** use the `Set-ExecutionPolicy -Scope Process ...` command above.
- **Port 8000 already in use:** stop the old server with `Ctrl+C`, or use `python -m uvicorn backend.main:app --reload --port 8001` and open port 8001.
- **Gemini model or quota error:** confirm the key is active and the selected model is available to your AI Studio project. Check usage and limits in AI Studio.
