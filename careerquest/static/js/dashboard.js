// static/js/dashboard.js
// Loads attempts (attempt_score & perf_index) and plots Perf Index vs date (date-only).
window.onload = async () => {
  const table = document.getElementById("scoresTable");
  const tbody = table ? table.querySelector("tbody") : null;
  const canvas = document.getElementById("scoresChart");
  const errorBox = document.getElementById("errorBox");

  if (!table || !tbody || !canvas) {
    console.warn("Dashboard elements missing.");
    if (errorBox) errorBox.innerText = "Dashboard UI elements not found.";
    return;
  }

  const ctx = canvas.getContext("2d");

  try {
    const res = await fetch("/api/scores_summary", { credentials: "same-origin" });
    if (!res.ok) throw new Error(`Server responded ${res.status}`);
    const payload = await res.json();
    if (!payload || !payload.success || !Array.isArray(payload.data)) {
      throw new Error("Bad API response");
    }

    const attempts = payload.data; // oldest -> newest
    tbody.innerHTML = "";

    const labels = [];
    const perfValues = [];

    // Fill table (show newest first)
    const rev = attempts.slice().reverse();
    rev.forEach((a, idx) => {
      const perf = Number(a.perf_index || 0);
      tbody.insertAdjacentHTML("beforeend", `
        <tr>
          <td>${idx + 1}</td>
          <td>${a.module}</td>
          <td>${a.score}</td>
          <td>${Number(a.time_taken).toFixed(1)}</td>
          <td>${perf.toFixed(3)}</td>
          <td>${a.date}</td>
        </tr>
      `);
    });

    // Prepare chart data using chronological order (oldest -> newest)
    attempts.forEach(a => {
      labels.push(a.date); // date-only from API
      perfValues.push(Number(a.perf_index || 0));
    });

    // destroy old chart safely
    if (window.scoresChart && typeof window.scoresChart.destroy === "function") {
      try { window.scoresChart.destroy(); } catch (e) { console.warn(e); }
      window.scoresChart = null;
    }

    if (typeof Chart === "undefined") {
      throw new Error("Chart.js not available");
    }

    window.scoresChart = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [{
          label: "Performance Index (Score ÷ Time)",
          data: perfValues,
          borderColor: "rgba(75,192,192,1)",
          backgroundColor: "rgba(75,192,192,0.15)",
          tension: 0.25,
          fill: true
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: { title: { display: true, text: "Date" } },
          y: { title: { display: true, text: "Performance Index" }, beginAtZero: true }
        }
      }
    });

  } catch (err) {
    console.error("Dashboard error:", err);
    if (errorBox) errorBox.innerText = "Error loading dashboard data. See console for details.";
  }
};
