
const API_BASE = (() => {
  const { protocol, hostname, port } = window.location;
  if (protocol === "file:") {
    return "http://127.0.0.1:8000";
  }
  if (["5500", "5501", "5502", "3000", "5173"].includes(port)) {
    return `http://${hostname || "127.0.0.1"}:8000`;
  }
  return "";
})();

function apiUrl(path) {
  return `${API_BASE}${path}`;
}

const problemForm = document.getElementById("problem-form");
const problemInput = document.getElementById("problem-input");
const subjectSelect = document.getElementById("subject-select");
const charCount = document.getElementById("char-count");
const resultSection = document.getElementById("result-section");
const resultTopic = document.getElementById("result-topic");
const analyseButton = document.getElementById("analyse-button");
const toast = document.getElementById("toast");

let currentSessionId = null;
let currentQuestion = null;
let quizQuestions = [];
let historyItems = [];
let historySection = document.getElementById("history-section");
let currentView = "overview";
let lastProblem = "";
let lastSelectedAnswer = null;

// --------------------------------------------------
// GENERAL HELPERS
// --------------------------------------------------

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 3200);
}

function setBusy(isBusy, label = "Thinking") {
  analyseButton.disabled = isBusy;
  analyseButton.innerHTML = isBusy
    ? `${label} <span class="button-spinner"></span>`
    : 'Start conversation <span>↗</span>';
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function formatErrorDetail(detail, fallbackMessage) {
  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const messages = detail
      .map((item) => (item && typeof item.msg === "string" ? item.msg : ""))
      .filter(Boolean);
    if (messages.length > 0) {
      return messages.join(" ");
    }
  }
  return fallbackMessage;
}

async function parseApiResponse(response, fallbackMessage) {
  const rawText = await response.text();
  let data = {};
  if (rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      if (!response.ok) {
        throw new Error(fallbackMessage);
      }
      throw new Error("The server returned an unexpected response.");
    }
  }
  if (!response.ok) {
    throw new Error(formatErrorDetail(data?.detail, fallbackMessage));
  }
  return data;
}

function formatFetchError(error) {
  if (error instanceof TypeError) {
    const target = API_BASE || window.location.origin;
    return new Error(
      `Could not reach the backend server at ${target}. Make sure Uvicorn is running and open http://127.0.0.1:8000 in your browser.`
    );
  }
  return error;
}

function setActiveNav(navId) {
  document.querySelectorAll(".sidebar .nav-item").forEach((item) => {
    item.classList.toggle("active", item.id === navId);
  });
}

function scrollToLatest() {
  resultSection.scrollIntoView({
    behavior: "smooth",
    block: "end"
  });
}

function updateBreadcrumb(value) {
  const breadcrumb = document.getElementById("breadcrumb-current");
  if (breadcrumb) breadcrumb.textContent = value;
}

function showConversation() {
  resultSection.classList.remove("hidden");

  resultSection.innerHTML = `
    <div class="chat-thread" id="chat-thread"></div>
  `;

  return document.getElementById("chat-thread");
}

function addUserMessage(message) {
  const thread = document.getElementById("chat-thread");
  if (!thread) return;

  const messageElement = document.createElement("div");
  messageElement.className = "chat-message user";

  messageElement.innerHTML = `
    <div class="chat-avatar">Y</div>
    <div class="chat-message-content">
      <span class="chat-sender">You</span>
      <div class="chat-bubble">
        ${escapeHtml(message).replace(/\n/g, "<br>")}
      </div>
    </div>
  `;

  thread.appendChild(messageElement);
  scrollToLatest();
}

function addAssistantMessage(content, extraClass = "") {
  const thread = document.getElementById("chat-thread");
  if (!thread) return null;

  const messageElement = document.createElement("div");
  messageElement.className = `chat-message assistant ${extraClass}`;

  messageElement.innerHTML = `
    <div class="chat-avatar">✳</div>
    <div class="chat-message-content">
      <span class="chat-sender">Concept Detective</span>
      <div class="chat-bubble">
        ${content}
      </div>
    </div>
  `;

  thread.appendChild(messageElement);
  scrollToLatest();

  return messageElement;
}

function showTypingMessage(message = "Thinking through your answer...") {
  return addAssistantMessage(`
    <div class="chat-typing">
      <span></span>
      <span></span>
      <span></span>
      <small>${escapeHtml(message)}</small>
    </div>
  `, "typing-message");
}

// --------------------------------------------------
// INPUT AND EXAMPLE CHIPS
// --------------------------------------------------

problemInput.addEventListener("input", () => {
  charCount.textContent = `${problemInput.value.length} / 3000`;
});

document.querySelectorAll(".example-chip").forEach((button) => {
  button.addEventListener("click", () => {
    problemInput.value = button.dataset.example;
    charCount.textContent = `${problemInput.value.length} / 3000`;
    problemInput.focus();

    document.getElementById("diagnosis").scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  });
});

// --------------------------------------------------
// START A NEW DIAGNOSIS
// --------------------------------------------------

problemForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const problem = problemInput.value.trim();

  if (!problem) {
    showToast("Write a question or choose an example to get started.");
    problemInput.focus();
    return;
  }

  if (problem.length < 8) {
    showToast("Please write at least 8 characters so we have enough context.");
    problemInput.focus();
    return;
  }

  lastProblem = problem;
  currentSessionId = null;
  currentQuestion = null;
  quizQuestions = [];
  lastSelectedAnswer = null;

  const selectedSubject = subjectSelect.value || null;

  setBusy(true, "Investigating");

  showConversation();
  addUserMessage(problem);

  addAssistantMessage(`
    <p>Let's investigate this together. 🔍</p>
    <p>I'm breaking your problem into smaller concepts and checking which foundations you already understand.</p>
  `);

  const typingMessage = showTypingMessage(
    "Analysing your problem and preparing diagnostic questions..."
  );

  try {
    const response = await fetch(apiUrl("/api/diagnose"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        problem,
        subject: selectedSubject
      })
    });

    const data = await parseApiResponse(
      response,
      "The diagnosis request failed."
    );

    currentSessionId = data.session_id;

    if (resultTopic) {
      resultTopic.textContent = problem.length > 78
        ? `${problem.slice(0, 75)}…`
        : problem;
    }

    typingMessage.remove();

    renderDiagnostic(data);

    problemInput.value = "";
    charCount.textContent = "0 / 3000";

    currentView = "conversation";
    setActiveNav("new-session-nav");
    updateBreadcrumb("New diagnosis");

  } catch (rawError) {
    const error = formatFetchError(rawError);
    typingMessage.remove();

    const errorMessage = addAssistantMessage(`
      <h3>Let's try that again.</h3>
      <p>${escapeHtml(error.message)}</p>
      <p class="error-hint">
        Start the backend server from the <code>concept_detective</code> folder and open <code>http://127.0.0.1:8000</code> (with your Gemini API key in <code>.env</code>).
      </p>
      <button class="text-button retry-diagnosis-btn" type="button">
        ↻ Try again
      </button>
    `);

    errorMessage?.querySelector(".retry-diagnosis-btn")?.addEventListener("click", (btnEvent) => {
      btnEvent.currentTarget.disabled = true;
      problemInput.value = problem;
      charCount.textContent = `${problem.length} / 3000`;
      problemForm.requestSubmit();
    });

  } finally {
    setBusy(false);
  }
});

// --------------------------------------------------
// INITIAL DIAGNOSIS RESPONSE
// --------------------------------------------------

function renderDiagnostic(data) {
  const concepts = (data.concept_map || []).map((concept, index) => `
    <div class="concept-row">
      <span class="concept-index">
        ${String(index + 1).padStart(2, "0")}
      </span>
      <div>
        <strong>${escapeHtml(concept.name)}</strong>
        <small>${escapeHtml(concept.why_needed)}</small>
      </div>
    </div>
  `).join("");

  addAssistantMessage(`
    <div class="chat-response-heading">
      <span class="chat-step-label">YOUR DIAGNOSTIC PATH</span>
      <h2>Let's work backwards. ✨</h2>
    </div>

    <p>${escapeHtml(data.problem_summary)}</p>

    <details class="concept-details">
      <summary>Explore the concepts behind your problem</summary>
      <div class="concept-map">
        ${concepts}
      </div>
    </details>
  `);

  showDiagnosticQuestion(data.first_question);
}

// --------------------------------------------------
// DIAGNOSTIC QUESTIONS
// --------------------------------------------------


function showDiagnosticQuestion(question) {
  if (!question || !Array.isArray(question.options)) {
    addAssistantMessage(`
      <p>We ran into an issue loading the next question. Please start a new diagnosis.</p>
    `);
    return;
  }

  currentQuestion = question;
  const radioName = `answer-${escapeHtml(question.id || question.number || "q")}`;

  const options = question.options.map((option, index) => `
    <label class="answer-option">
      <input
        type="radio"
        name="${radioName}"
        value="${index}"
        required
      >
      <span class="option-letter">
        ${String.fromCharCode(65 + index)}
      </span>
      <span>${escapeHtml(option)}</span>
    </label>
  `).join("");

  const message = addAssistantMessage(`
    <div class="chat-question">
      <span class="chat-step-label">QUICK KNOWLEDGE CHECK</span>

      <div class="question-progress">
        Question ${escapeHtml(question.number)} of ${escapeHtml(question.total)}
      </div>

      <h3>${escapeHtml(question.question)}</h3>

      <p class="question-concept">
        Checking: ${escapeHtml(question.concept)}
      </p>

      <form class="answer-options">
        ${options}

        <button class="primary-button" type="submit">
          Submit answer <span>↗</span>
        </button>
      </form>
    </div>
  `);

  const answerForm = message?.querySelector(".answer-options");
  answerForm?.addEventListener("submit", submitDiagnosticAnswer);
}

// --------------------------------------------------
// SUBMIT A DIAGNOSTIC ANSWER
// --------------------------------------------------

async function submitDiagnosticAnswer(event) {
  event.preventDefault();
  const form = event.currentTarget;

  const selected = form.querySelector('input[type="radio"]:checked');

  if (!selected) {
    showToast("Please select an answer first.");
    return;
  }

  const selectedOption = Number(selected.value);
  const selectedLabel = selected.closest(".answer-option")
    .querySelector("span:last-child").textContent.trim();

  lastSelectedAnswer = {
    selectedOption,
    selectedLabel
  };

  const button = form.querySelector("button");
  button.disabled = true;

  form.querySelectorAll("input").forEach((input) => {
    input.disabled = true;
  });

  addUserMessage(selectedLabel);

  const typingMessage = showTypingMessage(
    "Checking your understanding..."
  );

  await sendDiagnosticAnswer(selectedOption, typingMessage);
}

async function sendDiagnosticAnswer(selectedOption, typingMessage) {
  try {
    const response = await fetch(apiUrl("/api/answer"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        session_id: currentSessionId,
        question_id: currentQuestion.id,
        selected_option: selectedOption
      })
    });

    const data = await parseApiResponse(
      response,
      "Could not submit your answer."
    );

    typingMessage.remove();

    if (data.status === "next_question") {
      addAssistantMessage(`
        <p>Thanks! Let's check one more concept before we identify the exact gap.</p>
      `);

      showDiagnosticQuestion(data.next_question);
    } else {
      addAssistantMessage(`
        <p>I've finished analysing your answers. I have a better idea of where we should start. 🎯</p>
      `);

      renderLearningPatch(data.report);
    }

  } catch (rawError) {
    const error = formatFetchError(rawError);
    typingMessage.remove();
    showToast(error.message);

    const retryMessage = addAssistantMessage(`
      <p>I couldn't submit that answer. You can retry it below.</p>
      <button class="text-button retry-answer-btn" type="button">
        ↻ Retry answer
      </button>
    `);

    retryMessage?.querySelector(".retry-answer-btn")?.addEventListener("click", (btnEvent) => {
      if (!lastSelectedAnswer || !currentQuestion) return;
      btnEvent.currentTarget.disabled = true;
      const retryTyping = showTypingMessage("Retrying your answer...");
      sendDiagnosticAnswer(lastSelectedAnswer.selectedOption, retryTyping);
    });
  }
}

// --------------------------------------------------
// PERSONALIZED LEARNING PATCH
// --------------------------------------------------

function renderLearningPatch(report) {
  if (!report) {
    addAssistantMessage(`
      <p>We couldn't load the learning report. Please start a new diagnosis.</p>
    `);
    return;
  }

  quizQuestions = report.quiz || [];
  const lesson = report.lesson || null;

  const concepts = (report.prerequisite_review || []).map((item) => `
    <div class="review-row">
      <span class="${item.mastered ? "review-good" : "review-gap"}">
        ${item.mastered ? "✓" : "!"}
      </span>

      <div>
        <strong>${escapeHtml(item.concept)}</strong>
        <small>${escapeHtml(item.evidence)}</small>
      </div>
    </div>
  `).join("");

  const quizMarkup = quizQuestions.map((question, qIndex) => `
    <fieldset class="quiz-question">
      <legend>
        ${qIndex + 1}. ${escapeHtml(question.question)}
      </legend>

      ${(question.options || []).map((option, optionIndex) => `
        <label class="answer-option quiz-option">
          <input
            type="radio"
            name="quiz-${qIndex}"
            value="${optionIndex}"
            required
          >

          <span class="option-letter">
            ${String.fromCharCode(65 + optionIndex)}
          </span>

          <span>${escapeHtml(option)}</span>
        </label>
      `).join("")}
    </fieldset>
  `).join("");

  addAssistantMessage(`
    <div class="chat-response-heading">
      <span class="chat-step-label">YOUR LEARNING PATCH</span>
      <h2>We found a place to start! 🎯</h2>
    </div>

    <div class="gap-banner">
      <span class="gap-kicker">LIKELY KNOWLEDGE GAP</span>

      <h3>${escapeHtml(report.identified_gap)}</h3>

      <p>${escapeHtml(report.gap_reason)}</p>
    </div>

    <details class="review-details">
      <summary>Your prerequisite concept check</summary>

      <div class="review-list">
        ${concepts}
      </div>
    </details>

    ${lesson ? `
      <div class="lesson-card">
        <div class="chat-step-label">A SHORT EXPLANATION</div>

        <h3>${escapeHtml(lesson.title)}</h3>

        <p>${escapeHtml(lesson.explanation)}</p>

        <div class="worked-example">
          <strong>Let's see an example</strong>
          <p>${escapeHtml(lesson.example)}</p>
        </div>

        <p class="lesson-tip">
          <strong>Remember:</strong>
          ${escapeHtml(lesson.takeaway)}
        </p>
      </div>
    ` : ""}

    <div class="quiz-card">
      <div class="chat-step-label">CHECK YOUR UNDERSTANDING</div>

      <h3>A tiny quiz, just to make it stick.</h3>

      <form id="quiz-form">
        ${quizMarkup}

        <button class="primary-button" type="submit">
          Check my understanding <span>↗</span>
        </button>
      </form>

      <div id="quiz-feedback"></div>
    </div>
  `);

  const thread = document.getElementById("chat-thread");

  const newProblemButton = document.createElement("button");
  newProblemButton.className = "text-button";
  newProblemButton.type = "button";
  newProblemButton.textContent = "＋ Start another diagnosis";
  newProblemButton.addEventListener("click", resetSession);

  thread.appendChild(newProblemButton);

  document.getElementById("quiz-form").addEventListener(
    "submit",
    submitQuiz
  );

  scrollToLatest();
}

// --------------------------------------------------
// QUIZ SUBMISSION
// --------------------------------------------------

async function submitQuiz(event) {
  event.preventDefault();

  const answers = quizQuestions.map((_, index) => {
    const selected = document.querySelector(
      `input[name="quiz-${index}"]:checked`
    );

    return selected ? Number(selected.value) : null;
  });

  if (answers.some((answer) => answer === null)) {
    showToast("Please answer every quiz question.");
    return;
  }

  const button = event.currentTarget.querySelector("button");

  button.disabled = true;
  button.textContent = "Checking your answers...";

  try {
    const response = await fetch(apiUrl("/api/quiz-submit"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        session_id: currentSessionId,
        answers
      })
    });

    const data = await parseApiResponse(
      response,
      "Could not check the quiz."
    );

    const feedback = document.getElementById("quiz-feedback");

    feedback.innerHTML = `
      <div class="quiz-score">
        <strong>${escapeHtml(data.score)} / ${escapeHtml(data.total)}</strong>

        <span>
          ${data.passed
            ? "Nice work — you've strengthened this concept! 🎉"
            : "Good effort. Review the explanation and keep practising."}
        </span>
      </div>

      ${(data.feedback || []).map((item, index) => `
        <div class="quiz-feedback-row">
          <strong>
            ${index + 1}. ${item.correct ? "Correct ✓" : "Not quite"}
          </strong>

          <p>${escapeHtml(item.explanation)}</p>
        </div>
      `).join("")}
    `;

    button.textContent = "Quiz completed ✓";

    document.querySelectorAll("#quiz-form input").forEach((input) => {
      input.disabled = true;
    });

    addAssistantMessage(`
      <h3>${data.passed ? "Amazing progress! 🎉" : "Keep going! 💜"}</h3>
      <p>
        ${data.passed
          ? "You've strengthened your understanding of this concept."
          : "You've taken an important step. Keep reviewing the explanation and practising."}
      </p>
      <p>Your quiz score: <strong>${escapeHtml(data.score)} / ${escapeHtml(data.total)}</strong></p>
    `);

  } catch (rawError) {
    const error = formatFetchError(rawError);
    showToast(error.message);

    button.disabled = false;
    button.textContent = "Check my understanding ↗";
  }
}

// --------------------------------------------------
// OVERVIEW
// --------------------------------------------------

function showOverview() {
  const wasViewingHistory = currentView === "previous-diagnosis";
  currentView = "overview";
  setActiveNav("overview-nav");

  document.querySelector(".welcome-section")?.classList.remove("hidden");
  document.getElementById("diagnosis")?.classList.remove("hidden");

  if (wasViewingHistory) {
    resultSection.innerHTML = "";
  }

  const hasLiveThread = Boolean(resultSection.querySelector("#chat-thread"));
  resultSection.classList.toggle("hidden", !hasLiveThread);

  document.querySelector(".how-section")?.classList.remove("hidden");

  historySection?.classList.add("hidden");

  updateBreadcrumb("Overview");
}

// --------------------------------------------------
// HISTORY SECTION
// --------------------------------------------------

function createHistorySection() {
  if (historySection) return historySection;

  historySection = document.createElement("section");

  historySection.id = "history-section";
  historySection.className = "history-section hidden";

  historySection.innerHTML = `
    <div class="history-header">
      <div>
        <div class="step-label">
          <span>03</span> YOUR LEARNING JOURNEY
        </div>

        <h2>Your diagnosis history</h2>

        <p>Revisit your previous diagnoses and learning progress.</p>
      </div>

      <button class="secondary-button" id="history-refresh" type="button">
        ↻ Refresh history
      </button>
    </div>

    <div id="history-list"></div>

    <div id="history-empty" class="hidden">
      <h3>No diagnoses yet</h3>

      <p>Your previous diagnoses will appear here.</p>

      <button class="primary-button" id="history-new-diagnosis" type="button">
        Start a diagnosis ↗
      </button>
    </div>

    <button class="text-button" id="history-back" type="button">
      ← Back to overview
    </button>
  `;

  resultSection.parentNode.insertBefore(
    historySection,
    resultSection.nextSibling
  );

  document.getElementById("history-refresh").addEventListener(
    "click",
    loadHistory
  );

  document.getElementById("history-back").addEventListener(
    "click",
    showOverview
  );

  document.getElementById("history-new-diagnosis").addEventListener(
    "click",
    resetSession
  );

  return historySection;
}

// --------------------------------------------------
// OPEN HISTORY
// --------------------------------------------------

async function openHistory() {
  createHistorySection();

  currentView = "history";
  setActiveNav("history-nav");

  document.querySelector(".welcome-section")?.classList.add("hidden");
  document.getElementById("diagnosis")?.classList.add("hidden");

  resultSection.classList.add("hidden");

  document.querySelector(".how-section")?.classList.add("hidden");

  historySection.classList.remove("hidden");

  updateBreadcrumb("My history");

  await loadHistory();

  historySection.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

// --------------------------------------------------
// LOAD HISTORY
// --------------------------------------------------

async function loadHistory() {
  const list = document.getElementById("history-list");
  const empty = document.getElementById("history-empty");

  list.innerHTML = "<p>Loading your diagnosis history...</p>";
  empty.classList.add("hidden");

  try {
    const response = await fetch(apiUrl("/api/history"));
    const data = await parseApiResponse(response, "Could not load history.");

    historyItems = data.sessions || data.history || data || [];

    if (!historyItems.length) {
      list.innerHTML = "";
      empty.classList.remove("hidden");
      return;
    }

    empty.classList.add("hidden");

    list.innerHTML = historyItems.map((item) => {
      const date = item.created_at
        ? new Date(item.created_at).toLocaleString()
        : "Date unavailable";

      return `
        <article class="history-card">
          <div class="history-card-content">
            <span class="history-date">
              ${escapeHtml(date)}
            </span>

            <h3>${escapeHtml(item.problem || "Untitled diagnosis")}</h3>

            <p>
              ${escapeHtml(item.subject || "Subject not specified")}
              ${item.topic ? " · " + escapeHtml(item.topic) : ""}
            </p>

            <span class="history-status">
              ${escapeHtml(item.status || "Saved")}
            </span>
          </div>

          <button
            class="secondary-button history-open"
            type="button"
            data-session-id="${escapeHtml(item.session_id || item.id)}"
          >
            View diagnosis →
          </button>
        </article>
      `;
    }).join("");

    list.querySelectorAll(".history-open").forEach((button) => {
      button.addEventListener("click", () => {
        openPreviousDiagnosis(button.dataset.sessionId);
      });
    });

  } catch (rawError) {
    const error = formatFetchError(rawError);
    list.innerHTML = `
      <div class="error-panel">
        <h3>Couldn't load history</h3>

        <p>${escapeHtml(error.message)}</p>

        <button class="text-button" id="history-retry" type="button">
          ↻ Try again
        </button>
      </div>
    `;

    document.getElementById("history-retry").addEventListener(
      "click",
      loadHistory
    );
  }
}

// --------------------------------------------------
// OPEN A PREVIOUS DIAGNOSIS
// --------------------------------------------------

async function openPreviousDiagnosis(sessionId) {
  const list = document.getElementById("history-list");

  list.innerHTML = "<p>Opening your saved diagnosis...</p>";

  try {
    const response = await fetch(
      apiUrl(`/api/history/${encodeURIComponent(sessionId)}`)
    );

    const data = await parseApiResponse(
      response,
      "Could not open this diagnosis."
    );

    currentSessionId = sessionId;
    currentQuestion = null;
    quizQuestions = [];

    historySection.classList.add("hidden");

    document.querySelector(".welcome-section")?.classList.add("hidden");
    document.getElementById("diagnosis")?.classList.add("hidden");
    document.querySelector(".how-section")?.classList.add("hidden");

    showConversation();

    addUserMessage(data.problem || "Previously submitted problem");

    const diagnosis = data.diagnosis || {};
    const report = data.report || {};

    addAssistantMessage(`
      <h2>Your previous learning session</h2>
      <p>Here's the diagnostic path from your earlier session.</p>
    `);

    const concepts = diagnosis.concept_map || [];

    const conceptMarkup = concepts.map((concept, index) => `
      <div class="concept-row">
        <span class="concept-index">
          ${String(index + 1).padStart(2, "0")}
        </span>

        <div>
          <strong>${escapeHtml(concept.name)}</strong>
          <small>${escapeHtml(concept.why_needed)}</small>
        </div>
      </div>
    `).join("");

    if (conceptMarkup) {
      addAssistantMessage(`
        <details class="concept-details">
          <summary>Explore the original concept map</summary>
          <div class="concept-map">
            ${conceptMarkup}
          </div>
        </details>
      `);
    }

    if (report && report.identified_gap) {
      const review = (report.prerequisite_review || []).map((item) => `
        <div class="review-row">
          <span class="${item.mastered ? "review-good" : "review-gap"}">
            ${item.mastered ? "✓" : "!"}
          </span>

          <div>
            <strong>${escapeHtml(item.concept)}</strong>
            <small>${escapeHtml(item.evidence)}</small>
          </div>
        </div>
      `).join("");

      addAssistantMessage(`
        <div class="gap-banner">
          <span class="gap-kicker">LIKELY KNOWLEDGE GAP</span>

          <h3>${escapeHtml(report.identified_gap)}</h3>

          <p>${escapeHtml(report.gap_reason)}</p>
        </div>

        <details class="review-details">
          <summary>Your prerequisite concept check</summary>
          <div class="review-list">
            ${review}
          </div>
        </details>

        ${report.lesson ? `
          <div class="lesson-card">
            <div class="chat-step-label">YOUR LEARNING PATCH</div>

            <h3>${escapeHtml(report.lesson.title)}</h3>

            <p>${escapeHtml(report.lesson.explanation)}</p>

            <div class="worked-example">
              <strong>Let's see an example</strong>
              <p>${escapeHtml(report.lesson.example)}</p>
            </div>

            <p class="lesson-tip">
              <strong>Remember:</strong>
              ${escapeHtml(report.lesson.takeaway)}
            </p>
          </div>
        ` : ""}
      `);
    }

    const quizResult = data.quiz_result;

    if (quizResult) {
      addAssistantMessage(`
        <div class="quiz-card">
          <h3>Previous quiz result</h3>

          <div class="quiz-score">
            <strong>
              ${escapeHtml(quizResult.score ?? 0)} /
              ${escapeHtml(quizResult.total ?? 0)}
            </strong>

            <span>
              ${quizResult.passed ? "Well done! 🎉" : "Keep practising!"}
            </span>
          </div>
        </div>
      `);
    }

    const actions = document.createElement("div");
    actions.className = "history-conversation-actions";

    actions.innerHTML = `
      <button class="text-button" id="back-to-history" type="button">
        ← Back to history
      </button>

      <button class="text-button" id="history-start-new" type="button">
        ＋ Start a new diagnosis
      </button>
    `;

    document.getElementById("chat-thread").appendChild(actions);

    document.getElementById("back-to-history").addEventListener(
      "click",
      openHistory
    );

    document.getElementById("history-start-new").addEventListener(
      "click",
      resetSession
    );

    currentView = "previous-diagnosis";
    updateBreadcrumb("Previous diagnosis");

    scrollToLatest();

  } catch (rawError) {
    const error = formatFetchError(rawError);
    showToast(error.message);
    await loadHistory();
  }
}

// --------------------------------------------------
// RESET AND START AGAIN
// --------------------------------------------------

function resetSession() {
  currentSessionId = null;
  currentQuestion = null;
  quizQuestions = [];
  lastProblem = "";
  lastSelectedAnswer = null;

  problemInput.value = "";
  subjectSelect.value = "";
  charCount.textContent = "0 / 3000";

  resultSection.innerHTML = "";
  resultSection.classList.add("hidden");

  if (historySection) {
    historySection.classList.add("hidden");
  }

  showOverview();
  setActiveNav("new-session-nav");

  problemInput.focus();

  document.getElementById("diagnosis").scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
}

// --------------------------------------------------
// NAVIGATION
// --------------------------------------------------

document.getElementById("start-over")?.addEventListener(
  "click",
  resetSession
);

document.getElementById("new-session-nav").addEventListener(
  "click",
  resetSession
);

document.getElementById("history-nav").addEventListener(
  "click",
  openHistory
);

document.getElementById("overview-nav")?.addEventListener(
  "click",
  showOverview
);
