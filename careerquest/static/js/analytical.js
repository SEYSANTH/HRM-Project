// static/js/analytical.js
document.addEventListener("DOMContentLoaded", function () {
  const startBtn = document.getElementById("startAnalytical");
  const desc = document.getElementById("desc");
  const quizArea = document.getElementById("quizArea");
  const questionBox = document.getElementById("questionBox");
  const choicesBox = document.getElementById("choicesBox");
  const qnum = document.getElementById("qnum");
  const qtotal = document.getElementById("qtotal");
  const qtimer = document.getElementById("qtimer");
  const PER_Q = 12;

  const MASTER = [
    { q: "Which completes: AB, BC, CD, ?", choices: ["DE","DA","EF","BE"], answer: 0 },
    { q: "Next number: 5,10,20,40,?", choices: ["60","70","80","100"], answer: 2 },
    { q: "Odd one out: Square, Triangle, Circle, Rectangle", choices: ["Square","Triangle","Circle","Rectangle"], answer: 2 },
    { q: "If A>B & B>C, which is true?", choices: ["A>C","C>A","A=B","None"], answer: 0 },
    { q: "Which is multiple of 5: 24,30,36,42?", choices: ["24","30","36","42"], answer: 1 },
    { q: "Complete: 2,6,12,20,?", choices: ["30","28","26","24"], answer: 1 },
    { q: "Which next: 2,3,5,8,13,?", choices: ["18","20","21","22"], answer: 2 },
    { q: "If CAT=312 and DOG=415, sum CAT+DOG=?", choices: ["727","727","727","727"], answer: 0 }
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
    const payload = { module_name: "analytical", score_value: score, time_taken: totalTime, attempts: questions.length };
    fetch("/submit_score",{ method:"POST", credentials:"same-origin", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload) })
      .then(r=>r.json()).then(d=>{ if(d && d.success) window.location.href = `/result/${d.attempt_id}`; else alert("Could not save"); })
      .catch(()=>alert("Network error"));
  }

  if(startBtn) startBtn.addEventListener("click", startQuiz);
});
