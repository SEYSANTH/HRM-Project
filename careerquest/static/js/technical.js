// static/js/technical.js
document.addEventListener("DOMContentLoaded", function () {
  const startBtn = document.getElementById("startTechnical");
  const desc = document.getElementById("desc");
  const quizArea = document.getElementById("quizArea");
  const questionBox = document.getElementById("questionBox");
  const choicesBox = document.getElementById("choicesBox");
  const qnum = document.getElementById("qnum");
  const qtotal = document.getElementById("qtotal");
  const qtimer = document.getElementById("qtimer");
  const PER_Q = 12;

  const MASTER = [
    { q: "What does HTML stand for?", choices: ["HyperText Markup Language","HotMail","Hyperlinks and Text Markup","None"], answer: 0 },
    { q: "Which language is used for styling web pages?", choices: ["Python","CSS","C++","Java"], answer: 1 },
    { q: "Which is a Python data type?", choices: ["list","div","span","section"], answer: 0 },
    { q: "HTTP status for 'Not Found'?", choices: ["200","301","404","500"], answer: 2 },
    { q: "What does SQL stand for?", choices: ["Structured Query Language","Simple Query Language","Server Query Language","Sequential Query Language"], answer: 0 },
    { q: "Keyword to create function in Python?", choices: ["def","func","function","create"], answer: 0 },
    { q: "HTML tag for paragraph?", choices: ["<p>","<para>","<text>","<div>"], answer: 0 },
    { q: "Client-side example language?", choices: ["Python","PHP","JavaScript","SQL"], answer: 2 }
  ];

  function shuffle(a){ const arr=a.slice(); for(let i=arr.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [arr[i],arr[j]]=[arr[j],arr[i]];} return arr; }

  let questions=[], idx=-1, correct=0, totalTime=0, questionStart=0, timerInterval=null, timeoutHandle=null, questionActive=false;

  function prepare(){ questions = shuffle(MASTER).slice(0,5); qtotal.textContent = questions.length; idx=-1; correct=0; totalTime=0; }

  function startQuiz(){ if(desc) desc.style.display="none"; if(quizArea) quizArea.style.display="block"; prepare(); nextQ(); }

  function startQuestion(){
    questionStart = Date.now(); questionActive = true;
    if (timerInterval) clearInterval(timerInterval); if (timeoutHandle) clearTimeout(timeoutHandle);
    timerInterval = setInterval(()=>{ if(!questionActive) return clearInterval(timerInterval); const elapsed=Math.floor((Date.now()-questionStart)/1000); qtimer.textContent = Math.max(0, PER_Q - elapsed); },150);
    timeoutHandle = setTimeout(()=>{ if(!questionActive) return; questionActive=false; totalTime += PER_Q; Array.from(choicesBox.children).forEach(b=>b.disabled=true); setTimeout(nextQ,200); }, PER_Q*1000 + 100);
  }

  function showQ(i){
    qnum.textContent = i+1; questionBox.textContent = questions[i].q; choicesBox.innerHTML="";
    questions[i].choices.forEach((c,j)=>{ const b=document.createElement("button"); b.className="list-group-item list-group-item-action"; b.textContent=c; b.addEventListener("click", ()=> choose(j)); choicesBox.appendChild(b); });
    startQuestion();
  }

  function choose(choiceIdx){
    if(!questionActive) return; questionActive=false; if(timerInterval) clearInterval(timerInterval); if(timeoutHandle) clearTimeout(timeoutHandle);
    const elapsed = Math.max(1, Math.round((Date.now()-questionStart)/1000)); totalTime += elapsed;
    if(choiceIdx === questions[idx].answer) correct++;
    Array.from(choicesBox.children).forEach(b=>b.disabled=true);
    setTimeout(nextQ,250);
  }

  function nextQ(){ idx++; if(idx>=questions.length) return finish(); showQ(idx); }

  function finish(){ if(timerInterval) clearInterval(timerInterval); if(timeoutHandle) clearTimeout(timeoutHandle); questionActive=false;
    const score = Math.max(0, correct*20 - Math.floor(totalTime/5));
    const payload = { module_name: "technical", score_value: score, time_taken: totalTime, attempts: questions.length };
    fetch("/submit_score",{ method:"POST", credentials:"same-origin", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload) })
      .then(r=>r.json()).then(d=>{ if(d && d.success) window.location.href = `/result/${d.attempt_id}`; else alert("Could not save"); })
      .catch(()=>alert("Network error"));
  }

  if(startBtn) startBtn.addEventListener("click", startQuiz);
});
