// static/js/logic.js
document.addEventListener("DOMContentLoaded", function () {
  const startBtn = document.getElementById("startLogic");
  const desc = document.getElementById("desc");
  const logicArea = document.getElementById("logicArea");
  const questionBox = document.getElementById("questionBox");
  const choicesBox = document.getElementById("choicesBox");
  const qnumSpan = document.getElementById("qnum");
  const qtotalSpan = document.getElementById("qtotal");
  const qtimerSpan = document.getElementById("qtimer");

  const PER_Q = 12; // seconds

  const MASTER = [
    { q: "Which number completes the pattern: 2,4,8,16,?", choices: ["18","20","32","24"], answer: 2 },
    { q: "If all Bloops are Razzies and all Razzies are Lazzies, are all Bloops Lazzies?", choices: ["Yes","No","Only sometimes","Cannot tell"], answer: 0 },
    { q: "Odd one out: Apple, Banana, Carrot, Grape", choices: ["Apple","Banana","Carrot","Grape"], answer: 2 },
    { q: "Next in sequence: 1,1,2,3,5,8,?", choices: ["11","12","13","10"], answer: 2 },
    { q: "Missing number: 7,14,28,?", choices: ["42","54","56","66"], answer: 2 },
    { q: "Which completes: 4,9,16,25,?", choices: ["30","35","36","27"], answer: 2 },
    { q: "If A=1,B=2... Z=26, what is CAT?", choices: ["24","26","32","30"], answer: 3 },
    { q: "Choose next: 3,6,11,18,?", choices: ["21","27","28","26"], answer: 2 }
  ];

  function shuffle(arr){ const a=arr.slice(); for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]];} return a; }

  let questions = [], currentIndex = -1, correct = 0;
  let questionStart = 0, timerInterval = null, timeoutHandle = null, questionActive = false, totalTime = 0;

  function prepare() {
    questions = shuffle(MASTER).slice(0, 6);
    qtotalSpan.textContent = questions.length;
    currentIndex = -1; correct = 0; totalTime = 0;
  }

  function startQuiz() {
    if (desc) desc.style.display = "none";
    if (logicArea) logicArea.style.display = "block";
    prepare();
    nextQuestion();
  }

  function startQuestion() {
    questionStart = Date.now();
    questionActive = true;
    // clear previous timers
    if (timerInterval) clearInterval(timerInterval);
    if (timeoutHandle) clearTimeout(timeoutHandle);

    // visual countdown
    timerInterval = setInterval(() => {
      if (!questionActive) return clearInterval(timerInterval);
      const elapsed = Math.floor((Date.now() - questionStart) / 1000);
      const rem = Math.max(0, PER_Q - elapsed);
      qtimerSpan.textContent = rem;
    }, 150);

    // final timeout
    timeoutHandle = setTimeout(() => {
      if (!questionActive) return;
      questionActive = false;
      totalTime += PER_Q;
      // auto-advance
      Array.from(choicesBox.children).forEach(b => b.disabled = true);
      setTimeout(nextQuestion, 200);
    }, PER_Q * 1000 + 100);
  }

  function showQuestion(i) {
    qnumSpan.textContent = i + 1;
    const q = questions[i];
    questionBox.textContent = q.q;
    choicesBox.innerHTML = "";
    q.choices.forEach((c, idx) => {
      const btn = document.createElement("button");
      btn.className = "list-group-item list-group-item-action";
      btn.textContent = c;
      btn.addEventListener("click", () => chooseAnswer(idx));
      choicesBox.appendChild(btn);
    });
    startQuestion();
  }

  function chooseAnswer(choiceIdx) {
    if (!questionActive) return;
    questionActive = false;
    if (timerInterval) clearInterval(timerInterval);
    if (timeoutHandle) clearTimeout(timeoutHandle);
    const elapsed = Math.max(1, Math.round((Date.now() - questionStart) / 1000));
    totalTime += elapsed;
    const q = questions[currentIndex];
    if (choiceIdx === q.answer) correct++;
    Array.from(choicesBox.children).forEach(b => b.disabled = true);
    setTimeout(nextQuestion, 250);
  }

  function nextQuestion() {
    currentIndex++;
    if (currentIndex >= questions.length) {
      finish();
      return;
    }
    showQuestion(currentIndex);
  }

  function finish() {
    if (timerInterval) clearInterval(timerInterval);
    if (timeoutHandle) clearTimeout(timeoutHandle);
    questionActive = false;
    const base = correct * 20;
    const penalty = Math.floor(totalTime / 5);
    const score = Math.max(0, base - penalty);
    const payload = { module_name: "logic", score_value: score, time_taken: totalTime, attempts: questions.length };
    fetch("/submit_score", {
      method: "POST", credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then(r => r.json()).then(d => {
      if (d && d.success) window.location.href = `/result/${d.attempt_id}`;
      else alert("Could not save score");
    }).catch(() => alert("Network error"));
  }

  if (startBtn) startBtn.addEventListener("click", startQuiz);
});
