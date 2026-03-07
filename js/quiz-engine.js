// Quiz Engine Module
// Handles quiz functionality, scoring, and progress tracking

class QuizEngine {
  constructor(topicId, questions) {
    this.topicId = topicId;
    this.questions = questions;
    this.currentQuestion = 0;
    this.score = 0;
    this.answers = [];
    this.userId = null;
  }

  async init() {
    const user = await getUser();
    this.userId = user?.id || null;
  }

  getQuestion(index) {
    return this.questions[index] || null;
  }

  async submitAnswer(questionIndex, selectedAnswer) {
    const question = this.questions[questionIndex];
    const isCorrect = selectedAnswer === question.correct;

    this.answers[questionIndex] = {
      selected: selectedAnswer,
      correct: question.correct,
      isCorrect: isCorrect,
    };

    if (isCorrect) this.score++;

    // Record to database if user is logged in
    if (this.userId) {
      await recordAnswer(this.userId, question.id, this.topicId, isCorrect);
    }

    return isCorrect;
  }

  getScore() {
    return {
      score: this.score,
      total: this.questions.length,
      percentage: Math.round((this.score / this.questions.length) * 100),
    };
  }

  isPassed(passMark = 70) {
    return this.getScore().percentage >= passMark;
  }

  reset() {
    this.currentQuestion = 0;
    this.score = 0;
    this.answers = [];
  }
}

// ============================================
// QUIZ UI COMPONENTS
// ============================================

function createQuizContainer(containerId, questions, topicId, sectionTitle) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const quiz = new QuizEngine(topicId, questions);

  container.innerHTML = `
    <div class="quiz-section">
      <div class="quiz-header">
        <div class="quiz-title">
          <span class="quiz-icon">&#128221;</span>
          Practice Questions: ${sectionTitle}
        </div>
        <div class="quiz-progress">
          <span class="quiz-score">Score: <strong id="${containerId}-score">0</strong>/${questions.length}</span>
        </div>
      </div>
      <div class="quiz-content" id="${containerId}-content">
        ${questions.map((q, i) => createQuestionHTML(q, i, containerId)).join("")}
      </div>
      <div class="quiz-actions">
        <button class="btn-reset" onclick="resetQuiz('${containerId}', ${JSON.stringify(questions).replace(/"/g, "&quot;")}, '${topicId}', '${sectionTitle}')">
          &#8635; Reset Quiz
        </button>
      </div>
    </div>
  `;

  // Store quiz instance
  window[`quiz_${containerId}`] = quiz;
  quiz.init();
}

function createQuestionHTML(question, index, containerId) {
  const optionsHTML = question.options
    .map(
      (opt, optIndex) => `
    <label class="quiz-option" data-question="${index}" data-option="${optIndex}">
      <input type="radio" name="${containerId}-q${index}" value="${optIndex}" 
             onchange="handleAnswer('${containerId}', ${index}, ${optIndex})">
      <span class="option-marker">${String.fromCharCode(65 + optIndex)}</span>
      <span class="option-text">${opt}</span>
      <span class="option-feedback"></span>
    </label>
  `,
    )
    .join("");

  return `
    <div class="quiz-question" id="${containerId}-q${index}" data-answered="false">
      <div class="question-number">Question ${index + 1}</div>
      <div class="question-text">${question.question}</div>
      <div class="question-options">
        ${optionsHTML}
      </div>
      <div class="question-explanation" id="${containerId}-exp${index}" style="display:none;">
        <div class="explanation-icon">&#128161;</div>
        <div class="explanation-text">${question.explanation || ""}</div>
      </div>
    </div>
  `;
}

async function handleAnswer(containerId, questionIndex, selectedOption) {
  const quiz = window[`quiz_${containerId}`];
  if (!quiz) return;

  const questionEl = document.getElementById(
    `${containerId}-q${questionIndex}`,
  );
  if (questionEl.dataset.answered === "true") return;

  const isCorrect = await quiz.submitAnswer(questionIndex, selectedOption);
  questionEl.dataset.answered = "true";

  // Update UI
  const options = questionEl.querySelectorAll(".quiz-option");
  const question = quiz.getQuestion(questionIndex);

  options.forEach((opt, idx) => {
    const input = opt.querySelector("input");
    input.disabled = true;

    if (idx === question.correct) {
      opt.classList.add("correct");
      opt.querySelector(".option-feedback").innerHTML = "&#10004;";
    } else if (idx === selectedOption && !isCorrect) {
      opt.classList.add("incorrect");
      opt.querySelector(".option-feedback").innerHTML = "&#10008;";
    }
  });

  // Show explanation
  const expEl = document.getElementById(`${containerId}-exp${questionIndex}`);
  if (expEl) expEl.style.display = "flex";

  // Update score
  const scoreEl = document.getElementById(`${containerId}-score`);
  if (scoreEl) scoreEl.textContent = quiz.score;

  // Update stats panel if exists
  if (typeof loadUserStats === "function" && quiz.userId) {
    loadUserStats(quiz.userId);
  }
}

function resetQuiz(containerId, questions, topicId, sectionTitle) {
  createQuizContainer(containerId, questions, topicId, sectionTitle);
}

// ============================================
// EXAM MODE
// ============================================

class ExamEngine extends QuizEngine {
  constructor(questions, timeLimit = 60) {
    super("exam", questions);
    this.timeLimit = timeLimit * 60; // Convert to seconds
    this.timeRemaining = this.timeLimit;
    this.timerInterval = null;
    this.isSubmitted = false;
  }

  startTimer(callback) {
    this.timerInterval = setInterval(() => {
      this.timeRemaining--;
      if (callback) callback(this.timeRemaining);
      if (this.timeRemaining <= 0) {
        this.stopTimer();
        this.autoSubmit();
      }
    }, 1000);
  }

  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  autoSubmit() {
    if (!this.isSubmitted) {
      this.isSubmitted = true;
      this.submitExam();
    }
  }

  async submitExam() {
    this.stopTimer();
    this.isSubmitted = true;
    const result = this.getScore();
    const passed = this.isPassed(70);

    if (this.userId) {
      await recordExamAttempt(this.userId, result.score, result.total, passed);
    }

    return { ...result, passed };
  }

  formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }
}

function createExamUI(containerId, questions, timeLimit = 60) {
  const container = document.getElementById(containerId);
  if (!container) return;

  const exam = new ExamEngine(questions, timeLimit);
  window.currentExam = exam;

  container.innerHTML = `
    <div class="exam-container">
      <div class="exam-header">
        <div class="exam-info">
          <h2>&#128218; Certification Practice Exam</h2>
          <p>Answer all questions. You need <strong>70%</strong> or higher to pass.</p>
        </div>
        <div class="exam-timer" id="exam-timer">
          <span class="timer-icon">&#9202;</span>
          <span class="timer-value" id="timer-value">${exam.formatTime(exam.timeRemaining)}</span>
        </div>
      </div>
      <div class="exam-progress-bar">
        <div class="progress-fill" id="exam-progress" style="width: 0%"></div>
      </div>
      <div class="exam-questions" id="exam-questions">
        ${questions.map((q, i) => createExamQuestionHTML(q, i)).join("")}
      </div>
      <div class="exam-actions">
        <button class="btn-submit-exam" id="btn-submit" onclick="submitExam()">
          Submit Exam
        </button>
      </div>
      <div class="exam-results" id="exam-results" style="display: none;"></div>
    </div>
  `;

  exam.init().then(() => {
    exam.startTimer((remaining) => {
      const timerEl = document.getElementById("timer-value");
      if (timerEl) {
        timerEl.textContent = exam.formatTime(remaining);
        if (remaining < 300) timerEl.parentElement.classList.add("warning");
        if (remaining < 60) timerEl.parentElement.classList.add("critical");
      }
    });
  });
}

function createExamQuestionHTML(question, index) {
  const optionsHTML = question.options
    .map(
      (opt, optIndex) => `
    <label class="exam-option" data-question="${index}" data-option="${optIndex}">
      <input type="radio" name="exam-q${index}" value="${optIndex}" 
             onchange="markExamAnswer(${index}, ${optIndex})">
      <span class="option-marker">${String.fromCharCode(65 + optIndex)}</span>
      <span class="option-text">${opt}</span>
    </label>
  `,
    )
    .join("");

  return `
    <div class="exam-question" id="exam-q${index}">
      <div class="question-header">
        <span class="question-number">Q${index + 1}</span>
        <span class="question-topic">${question.topic || "General"}</span>
      </div>
      <div class="question-text">${question.question}</div>
      <div class="question-options">${optionsHTML}</div>
    </div>
  `;
}

function markExamAnswer(questionIndex, selectedOption) {
  const exam = window.currentExam;
  if (!exam || exam.isSubmitted) return;

  exam.answers[questionIndex] = { selected: selectedOption };

  // Update progress bar
  const answered = exam.answers.filter((a) => a !== undefined).length;
  const progressEl = document.getElementById("exam-progress");
  if (progressEl) {
    progressEl.style.width = `${(answered / exam.questions.length) * 100}%`;
  }

  // Mark question as answered visually
  const qEl = document.getElementById(`exam-q${questionIndex}`);
  if (qEl) qEl.classList.add("answered");
}

async function submitExam() {
  const exam = window.currentExam;
  if (!exam || exam.isSubmitted) return;

  // Calculate score
  exam.questions.forEach((q, i) => {
    if (exam.answers[i]) {
      const isCorrect = exam.answers[i].selected === q.correct;
      exam.answers[i].isCorrect = isCorrect;
      exam.answers[i].correct = q.correct;
      if (isCorrect) exam.score++;
    }
  });

  const result = await exam.submitExam();

  // Show results
  const resultsEl = document.getElementById("exam-results");
  const questionsEl = document.getElementById("exam-questions");
  const btnEl = document.getElementById("btn-submit");

  if (btnEl) btnEl.style.display = "none";
  if (questionsEl) questionsEl.style.display = "none";

  if (resultsEl) {
    resultsEl.style.display = "block";
    resultsEl.innerHTML = `
      <div class="results-card ${result.passed ? "passed" : "failed"}">
        <div class="results-icon">${result.passed ? "&#127942;" : "&#128546;"}</div>
        <div class="results-status">${result.passed ? "PASSED!" : "NOT PASSED"}</div>
        <div class="results-score">
          <div class="score-circle">
            <svg viewBox="0 0 36 36">
              <path class="circle-bg" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"/>
              <path class="circle-fill" stroke-dasharray="${result.percentage}, 100" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"/>
            </svg>
            <span class="score-value">${result.percentage}%</span>
          </div>
          <div class="score-details">${result.score} / ${result.total} correct</div>
          <div class="pass-mark">Pass mark: 70%</div>
        </div>
        <div class="results-actions">
          <button class="btn-review" onclick="reviewExam()">Review Answers</button>
          <button class="btn-retry" onclick="location.reload()">Try Again</button>
        </div>
      </div>
    `;
  }
}

function reviewExam() {
  const exam = window.currentExam;
  if (!exam) return;

  const resultsEl = document.getElementById("exam-results");
  if (!resultsEl) return;

  let reviewHTML = '<div class="review-container"><h3>Answer Review</h3>';

  exam.questions.forEach((q, i) => {
    const answer = exam.answers[i];
    const isCorrect = answer?.isCorrect || false;
    const selected = answer?.selected;

    reviewHTML += `
      <div class="review-question ${isCorrect ? "correct" : "incorrect"}">
        <div class="review-header">
          <span class="review-number">Q${i + 1}</span>
          <span class="review-status">${isCorrect ? "&#10004; Correct" : "&#10008; Incorrect"}</span>
        </div>
        <div class="review-text">${q.question}</div>
        <div class="review-options">
          ${q.options
            .map(
              (opt, optIdx) => `
            <div class="review-option ${optIdx === q.correct ? "correct-answer" : ""} ${optIdx === selected && !isCorrect ? "wrong-answer" : ""}">
              <span class="option-marker">${String.fromCharCode(65 + optIdx)}</span>
              ${opt}
              ${optIdx === q.correct ? '<span class="correct-label">&#10004;</span>' : ""}
              ${optIdx === selected && !isCorrect ? '<span class="wrong-label">Your answer</span>' : ""}
            </div>
          `,
            )
            .join("")}
        </div>
        ${q.explanation ? `<div class="review-explanation"><strong>Explanation:</strong> ${q.explanation}</div>` : ""}
      </div>
    `;
  });

  reviewHTML +=
    '<button class="btn-back" onclick="location.reload()">Back to Exam</button></div>';
  resultsEl.innerHTML = reviewHTML;
}
