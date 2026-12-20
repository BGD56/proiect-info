const tips = [
  "Nu trebuie să faci totul astăzi. Trebuie doar să știi care este următorul pas.",
  "O sarcină clar definită este mai ușor de început decât una vagă.",
  "Lasă puțin spațiu între activități. Pauzele fac și ele parte din plan.",
  "Prioritățile nu sunt lucrurile care fac cel mai mult zgomot, ci cele care contează pentru tine.",
  "Un plan bun nu trebuie să fie perfect. Trebuie să poată fi adaptat."
];

const statuses = [
  { limit: 25, text: "Pregătim spațiul tău..." },
  { limit: 55, text: "Încărcăm programul și calendarul..." },
  { limit: 85, text: "Sincronizăm obiectivele și seria..." },
  { limit: 100, text: "Spațiul tău este pregătit." }
];

const tipText = document.getElementById("tip-text");
const tipCounter = document.getElementById("tip-counter");
const progressBar = document.getElementById("progress-bar");
const progressValue = document.getElementById("progress-value");
const progressTrack = document.getElementById("progress-track");
const loadingStatus = document.getElementById("loading-status");
const loadingDate = document.getElementById("loadingDate");
const stepItems = Array.from(document.querySelectorAll(".step-item"));

let currentTip = 0;
let progress = 0;

// Aplică tema de accent salvată în dashboard, dacă există
try {
  const savedSettings = JSON.parse(localStorage.getItem("organitime-dashboard-settings") || "{}");
  if (savedSettings.accent && savedSettings.accent !== "purple") {
    document.documentElement.setAttribute("data-accent", savedSettings.accent);
  }
} catch {
  // Ignoră dacă localStorage nu conține setări valide
}

// Afișează data curentă în română, exact ca în dashboard
if (loadingDate) {
  const formatted = new Date().toLocaleDateString("ro-RO", {
    weekday: "long",
    day: "numeric",
    month: "long"
  });
  loadingDate.textContent = formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function updateSteps(currentProgress) {
  stepItems.forEach((step, idx) => {
    const threshold = Number(step.dataset.threshold || 0);
    const nextStep = stepItems[idx + 1];
    const nextThreshold = nextStep ? Number(nextStep.dataset.threshold || 100) : 100;
    const dot = step.querySelector(".step-dot");

    if (currentProgress >= nextThreshold) {
      step.classList.remove("active");
      step.classList.add("done");
      if (dot) dot.textContent = "✓";
    } else if (currentProgress >= threshold) {
      step.classList.add("active");
      step.classList.remove("done");
      if (dot) dot.textContent = String(idx + 1);
    } else {
      step.classList.remove("active", "done");
      if (dot) dot.textContent = String(idx + 1);
    }
  });
}

// Schimbă sfatul la fiecare 5 secunde
setInterval(() => {
  if (!tipText || !tipCounter) return;
  currentTip = (currentTip + 1) % tips.length;
  tipText.style.opacity = "0";

  setTimeout(() => {
    tipText.textContent = tips[currentTip];
    tipCounter.textContent = `SFAT ${String(currentTip + 1).padStart(2, "0")} / ${String(tips.length).padStart(2, "0")}`;
    tipText.style.opacity = "1";
  }, 200);
}, 5000);

const loadingInterval = setInterval(() => {
  if (progress >= 100) {
    clearInterval(loadingInterval);
    if (loadingStatus) loadingStatus.textContent = "Spațiul tău este pregătit.";
    updateSteps(100);

    setTimeout(() => {
      const isInSubfolder = window.location.pathname.toLowerCase().includes("/loading/");
      window.location.href = isInSubfolder ? "../Dashboard/dashboard.html" : "Dashboard/dashboard.html";
    }, 450);
    return;
  }

  const remaining = 100 - progress;
  const increment = Math.max(1, Math.ceil(remaining * 0.14));
  progress = Math.min(100, progress + increment);

  if (progressBar) progressBar.style.width = `${progress}%`;
  if (progressValue) progressValue.textContent = `${progress}%`;
  if (progressTrack) progressTrack.setAttribute("aria-valuenow", String(progress));

  const status = statuses.find((item) => progress <= item.limit);
  if (status && loadingStatus) {
    loadingStatus.textContent = status.text;
  }

  updateSteps(progress);
}, 280);
