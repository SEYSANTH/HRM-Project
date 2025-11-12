// static/js/memory.js
document.addEventListener("DOMContentLoaded", function () {
  const grid = document.getElementById("gameArea");
  const timerSpan = document.getElementById("timer");
  const movesSpan = document.getElementById("moves");
  const matchesSpan = document.getElementById("matches");
  const restartBtn = document.getElementById("restartBtn");
  const startBtn = document.getElementById("startMemory");
  const EMOJIS_ALL = ["🐶","🐱","🦊","🐻","🐼","🐵","🐸","🦁","🦄","🐷","🐔","🐧","🐯","🐨","🐮","🐝"];

  let deck=[], firstCard=null, secondCard=null, lockBoard=false, matchedPairs=0, moves=0;
  let startTime=null, timerInterval=null;

  function shuffle(arr){ for(let i=arr.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [arr[i],arr[j]]=[arr[j],arr[i]];} }

  function startTimer(){ startTime = Date.now(); if(timerInterval) clearInterval(timerInterval); timerInterval = setInterval(()=> { timerSpan.textContent = Math.floor((Date.now()-startTime)/1000); }, 150); }
  function stopTimer(){ if(timerInterval) clearInterval(timerInterval); timerInterval = null; }

  function resetGame(){
    grid.innerHTML = "";
    const pool = EMOJIS_ALL.slice();
    shuffle(pool);
    const chosen = pool.slice(0,8);
    deck = chosen.concat(chosen);
    shuffle(deck);
    firstCard = null; secondCard = null; lockBoard=false; matchedPairs=0; moves=0; startTime=null;
    timerSpan.textContent = "0"; movesSpan.textContent = "0"; matchesSpan.textContent = "0/8";
    deck.forEach((emoji, idx) => {
      const btn = document.createElement("div");
      btn.className = "mem-card";
      btn.dataset.emoji = emoji;
      btn.dataset.index = idx;
      btn.textContent = "";
      btn.addEventListener("click", onCardClick);
      grid.appendChild(btn);
    });
  }

  function revealCard(card){ card.textContent = card.dataset.emoji; card.classList.add("revealed"); }
  function hideCard(card){ card.textContent = ""; card.classList.remove("revealed"); }

  function onCardClick(e){
    const card = e.currentTarget;
    if (lockBoard) return;
    if (card.classList.contains("matched")) return;
    if (!startTime) startTimer();
    if (card === firstCard) return;
    revealCard(card);
    if (!firstCard){ firstCard = card; return; }
    secondCard = card;
    moves++; movesSpan.textContent = moves;
    if (firstCard.dataset.emoji === secondCard.dataset.emoji){
      firstCard.classList.add("matched"); secondCard.classList.add("matched");
      matchedPairs++; matchesSpan.textContent = `${matchedPairs}/8`;
      firstCard = null; secondCard = null;
      if (matchedPairs === 8){
        stopTimer();
        const totalTime = Math.floor((Date.now() - startTime)/1000);
        const baseScore = matchedPairs * 10;
        const timePenalty = Math.floor(totalTime / 5);
        const finalScore = Math.max(0, baseScore - timePenalty);
        const payload = { module_name: "memory", score_value: finalScore, time_taken: totalTime, attempts: moves };
        fetch("/submit_score", { method:"POST", credentials:"same-origin", headers:{"Content-Type":"application/json"}, body:JSON.stringify(payload) })
          .then(r=>r.json()).then(d=>{ if (d && d.success) window.location.href = `/result/${d.attempt_id}`; else alert("Could not save"); })
          .catch(()=>alert("Network error"));
      }
      return;
    }
    lockBoard = true;
    setTimeout(()=> { hideCard(firstCard); hideCard(secondCard); firstCard = null; secondCard = null; lockBoard = false; }, 700);
  }

  if (startBtn) startBtn.addEventListener("click", function(){
    const desc = document.getElementById("desc");
    const wrapper = document.getElementById("gameAreaWrapper");
    if (desc) desc.style.display = "none";
    if (wrapper) wrapper.style.display = "block";
    resetGame();
  });

  if (restartBtn) restartBtn.addEventListener("click", resetGame);
});
