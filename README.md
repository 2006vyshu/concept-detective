# 🕵️ Concept Detective
### Discover what you don't know. Learn what you need.

An AI-powered learning companion that goes beyond traditional quizzes to uncover the foundational concepts students may be struggling with.

Instead of simply giving answers, **Concept Detective works backwards through prerequisite concepts**, asks targeted diagnostic questions, and creates a personalized learning experience to help students understand what they missed.

<p align="center">
  <a href="https://concept-detective.onrender.com/">
    <strong>🚀 Try the Live Demo</strong>
  </a>
</p>

---

## ✨ What Makes Concept Detective Different?

Traditional learning tools often focus on whether a student got an answer right or wrong.

Concept Detective focuses on **why they got stuck**.

Students submit a problem they are struggling with, and the AI investigates the foundational knowledge behind it to identify possible learning gaps.

## 🧠 How It Works

| Step | What Happens |
|---|---|
| 01 — Submit | Students enter a problem they are struggling with. |
| 02 — Investigate | AI builds a trail of prerequisite concepts. |
| 03 — Diagnose | Three targeted questions test foundational understanding. |
| 04 — Discover | AI identifies the concepts that may need attention. |
| 05 — Learn | Students receive a personalized explanation, example, and quiz. |

## 🚀 Key Features

- **Reverse-Tree Diagnostic Probing:** Investigates prerequisite concepts instead of relying on generic quizzes.
- **AI-Generated Questions:** Creates targeted questions based on the submitted problem.
- **Personalized Learning Patches:** Provides focused explanations and examples for identified knowledge gaps.
- **Interactive Knowledge Checks:** Reinforces understanding with a short quiz.
- **Learning History:** Stores previous learning sessions for later reference.
- **Connected Full-Stack Architecture:** Integrates a JavaScript frontend with a Python FastAPI backend.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| HTML5 | Frontend structure |
| CSS3 | Styling and responsive design |
| JavaScript | Interactive frontend |
| Python | Backend logic |
| FastAPI | API and application server |
| Google Gemini API | AI-powered analysis and learning content |
| SQLite | Session and learning history storage |

## 📁 Project Structure

```text
concept_detective/
│
├── backend/
│   ├── main.py
│   └── requirements.txt
│
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── script.js
│
├── .env.example
├── .gitignore
└── README.md
```

## 💻 Getting Started

Follow these steps to run Concept Detective locally.

### 1. Requirements

- Windows 10/11
- Python 3.11 or newer
- Visual Studio Code
- A Google Gemini API key

Get your API key here: [Google AI Studio](https://aistudio.google.com/api-keys)

### 2. Open the Project

Extract the project ZIP file.

In VS Code, select **File → Open Folder** and open the `concept_detective` folder.

### 3. Create a Virtual Environment

Open the VS Code PowerShell terminal and run:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
```

If PowerShell blocks activation, run:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\.venv\Scripts\Activate.ps1
```

### 4. Install Dependencies

```powershell
python -m pip install --upgrade pip
pip install -r backend\requirements.txt
```

### 5. Configure Your Gemini API Key

1. Find `.env.example` in the project root.
2. Create a copy of the file.
3. Rename the copy to `.env`.
4. Open `.env` and replace `PASTE_YOUR_GEMINI_API_KEY_HERE` with your actual API key.
5. Save the file.

**Important:** Never share your API key or upload your `.env` file to GitHub. The `.env` file is excluded through `.gitignore`.

### 6. Run the Application

From the project root, execute:

```powershell
python -m uvicorn backend.main:app --reload
```

Open the application in your browser:

**http://127.0.0.1:8000**

The FastAPI server serves both the frontend and backend. Do not open `index.html` directly or use Live Server for this connected version.

### 7. Verify the Backend

Visit:

```text
http://127.0.0.1:8000/api/health
```

A successful response should contain:

```json
{
  "status": "ok",
  "gemini_configured": true
}
```

## 🔧 Troubleshooting

| Problem | Solution |
|---|---|
| Gemini API key missing | Check that `.env` is in the project root and restart Uvicorn. |
| `ModuleNotFoundError` | Activate `.venv` and reinstall dependencies. |
| PowerShell activation blocked | Run the execution policy command above. |
| Port 8000 already in use | Stop the previous server using `Ctrl+C`, or run on port 8001. |
| Gemini model or quota error | Verify your API key, model availability, and usage limits in Google AI Studio. |

To use another port:

```powershell
python -m uvicorn backend.main:app --reload --port 8001
```

Then visit `http://127.0.0.1:8001`.

## 🔮 Future Improvements

- More adaptive diagnostic questions.
- Deeper prerequisite concept mapping.
- Interactive micro-learning sandboxes.
- Progress tracking and personalized learning paths.
- Expanded subject and topic support.

## 🎯 Project Vision

Concept Detective aims to make learning more personal by helping students understand not just what they got wrong, but the foundational concepts that may have caused them to struggle.

**Because better learning begins with discovering what you don't know.**

---

## ⚠️ Project Note

This is an initial prototype, not a validated educational assessment tool. The identified knowledge gap is a best-effort inference based on three diagnostic questions and should be treated as a learning hypothesis rather than a formal diagnosis.