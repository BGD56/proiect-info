// ==========================================
// ORGANITIME - DASHBOARD FUNCTIONALITY
// ==========================================

const STORAGE_KEYS = {
  events: "organitime-dashboard-events",
  goals: "organitime-dashboard-goals",
  challenges: "organitime-dashboard-challenges",
  activityDays: "organitime-dashboard-activity-days",
  profile: "organitime-dashboard-profile",
  settings: "organitime-dashboard-settings"
};

const CATEGORY_LABELS = {
  personal: "Personal",
  study: "Studii",
  work: "Muncă",
  health: "Sănătate",
  other: "Altele"
};

const CATEGORY_COLORS = {
  personal: "#7667e8",
  study: "#508ad8",
  work: "#e78b48",
  health: "#35a98b",
  other: "#9ea4b8"
};

const CHALLENGE_CATALOG = [
  { id: "c1", title: "25 de minute fără distrageri", desc: "Pune telefonul deoparte și lucrează focusat 25 de minute." },
  { id: "c2", title: "Planifică primele 3 priorități", desc: "Alege 3 lucruri care chiar contează azi și finalizează măcar unul." },
  { id: "c3", title: "Pauză activă de 10 minute", desc: "Ridică-te de la birou, fă câțiva pași sau întinde-te puțin." },
  { id: "c4", title: "Regula celor 2 minute", desc: "Rezolvă imediat o sarcină mică pe care ai amânat-o." },
  { id: "c5", title: "Hidratare & energie", desc: "Bea un pahar mare cu apă înainte să începi următoarea activitate." },
  { id: "c6", title: "Ordine în spațiul de lucru", desc: "Eliberează biroul și lasă doar lucrurile necesare pentru azi." },
  { id: "c7", title: "15 minute de lectură", desc: "Citește ceva care te inspiră sau te ajută să înveți ceva nou." },
  { id: "c8", title: "Recapitulare de seară", desc: "Notează un lucru bun realizat azi și pregătește o sarcină pentru mâine." },
  { id: "c9", title: "O oră fără rețele sociale", desc: "Oferă-ți o fereastră liniștită pentru studiu, muncă sau relaxare." },
  { id: "c10", title: "Mulțumește cuiva azi", desc: "Trimite un mesaj scurt de apreciere unui coleg, prieten sau membru al familiei." }
];

const WEEKDAYS_SHORT = ["L", "M", "M", "J", "V", "S", "D"];

// ==========================================
// SAFE STORAGE & STATE
// ==========================================

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

const defaultProfile = {
  name: "Contul meu",
  subtitle: "Spațiul tău personal",
  motto: "Un pas pe rând. Tu alegi ritmul.",
  avatarColor: "#7667e8"
};

const defaultSettings = {
  showCompleted: true,
  defaultTime: "09:00",
  accent: "purple"
};

const defaultChallengeState = {
  completedDates: {}, // { "YYYY-MM-DD": { id, title, desc } }
  customForDate: {},  // { "YYYY-MM-DD": { id, title, desc } }
  totalCompleted: 0
};

let events = readStorage(STORAGE_KEYS.events, []);
let goals = readStorage(STORAGE_KEYS.goals, []);
let challengeState = { ...defaultChallengeState, ...readStorage(STORAGE_KEYS.challenges, {}) };
let activityDays = readStorage(STORAGE_KEYS.activityDays, []);
let profile = { ...defaultProfile, ...readStorage(STORAGE_KEYS.profile, {}) };
let settings = { ...defaultSettings, ...readStorage(STORAGE_KEYS.settings, {}) };

let currentMonthDate = new Date();
let selectedDate = new Date();
let editingEventId = null;
let goalFilter = "all";
let toastTimer = null;

// ==========================================
// DATE HELPERS
// ==========================================

function formatDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateKey(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function capitalize(str) {
  return str ? str.charAt(0).toUpperCase() + str.slice(1) : "";
}

function formatRomanianDate(date, withWeekday = false) {
  const opts = withWeekday
    ? { weekday: "long", day: "numeric", month: "long", year: "numeric" }
    : { day: "numeric", month: "long", year: "numeric" };
  return capitalize(date.toLocaleDateString("ro-RO", opts));
}

function pluralizeRo(count, singular, plural) {
  if (count === 1) return `1 ${singular}`;
  if (count === 0 || (count % 100 >= 1 && count % 100 <= 19)) {
    return `${count} ${plural}`;
  }
  return `${count} de ${plural}`;
}

function getMondayOfWeek(date) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = copy.getDay(); // 0=Sun..6=Sat
  const diff = (day + 6) % 7;
  copy.setDate(copy.getDate() - diff);
  return copy;
}

// ==========================================
// DOM REFERENCES
// ==========================================

const dom = {
  accountButton: document.getElementById("accountButton"),
  accountAvatar: document.getElementById("accountAvatar"),
  accountName: document.getElementById("accountName"),
  accountSubtitle: document.getElementById("accountSubtitle"),
  settingsButton: document.getElementById("settingsButton"),

  todayLabel: document.getElementById("todayLabel"),
  welcomeHeading: document.getElementById("welcomeHeading"),
  welcomeSubtitle: document.getElementById("welcomeSubtitle"),
  currentDate: document.getElementById("currentDate"),

  scheduleCount: document.getElementById("scheduleCount"),
  scheduleDescription: document.getElementById("scheduleDescription"),
  scheduleList: document.getElementById("scheduleList"),
  scheduleEmpty: document.getElementById("scheduleEmpty"),
  addScheduleButton: document.getElementById("addScheduleButton"),

  addEventButton: document.getElementById("addEventButton"),
  prevMonth: document.getElementById("prevMonth"),
  monthLabel: document.getElementById("monthLabel"),
  nextMonth: document.getElementById("nextMonth"),
  todayButton: document.getElementById("todayButton"),
  calendarGrid: document.getElementById("calendarGrid"),
  selectedDateLabel: document.getElementById("selectedDateLabel"),
  selectedEventCount: document.getElementById("selectedEventCount"),
  calendarEvents: document.getElementById("calendarEvents"),

  goalsBadge: document.getElementById("goalsBadge"),
  goalsPreviewList: document.getElementById("goalsPreviewList"),
  openGoalsButton: document.getElementById("openGoalsButton"),

  progressBadge: document.getElementById("progressBadge"),
  progressRing: document.getElementById("progressRing"),
  progressRingValue: document.getElementById("progressRingValue"),
  progressSummaryTitle: document.getElementById("progressSummaryTitle"),
  progressSummaryDetail: document.getElementById("progressSummaryDetail"),
  openProgressButton: document.getElementById("openProgressButton"),

  challengeBadge: document.getElementById("challengeBadge"),
  challengeCard: document.getElementById("challengeCard"),
  toggleDailyChallengeButton: document.getElementById("toggleDailyChallengeButton"),
  dailyChallengeTitle: document.getElementById("dailyChallengeTitle"),
  dailyChallengeDesc: document.getElementById("dailyChallengeDesc"),
  openChallengesButton: document.getElementById("openChallengesButton"),

  streakBadge: document.getElementById("streakBadge"),
  streakFlame: document.getElementById("streakFlame"),
  streakCountText: document.getElementById("streakCountText"),
  streakSubtext: document.getElementById("streakSubtext"),
  weekDots: document.getElementById("weekDots"),
  openStreakButton: document.getElementById("openStreakButton"),
  streakActionLabel: document.getElementById("streakActionLabel"),

  eventDialog: document.getElementById("eventDialog"),
  eventForm: document.getElementById("eventForm"),
  dialogTitle: document.getElementById("dialogTitle"),
  closeDialog: document.getElementById("closeDialog"),
  cancelDialog: document.getElementById("cancelDialog"),
  saveEventButton: document.getElementById("saveEventButton"),
  eventTitle: document.getElementById("eventTitle"),
  eventDate: document.getElementById("eventDate"),
  eventTime: document.getElementById("eventTime"),
  eventCategory: document.getElementById("eventCategory"),
  eventNotes: document.getElementById("eventNotes"),
  formError: document.getElementById("formError"),

  goalsDialog: document.getElementById("goalsDialog"),
  goalForm: document.getElementById("goalForm"),
  goalTitleInput: document.getElementById("goalTitleInput"),
  goalCategoryInput: document.getElementById("goalCategoryInput"),
  goalsFilterTabs: document.getElementById("goalsFilterTabs"),
  goalsDialogList: document.getElementById("goalsDialogList"),

  progressDialog: document.getElementById("progressDialog"),
  progressStatsGrid: document.getElementById("progressStatsGrid"),
  categoryProgressBars: document.getElementById("categoryProgressBars"),
  weeklyActivityBars: document.getElementById("weeklyActivityBars"),

  challengesDialog: document.getElementById("challengesDialog"),
  featuredChallengeBox: document.getElementById("featuredChallengeBox"),
  customChallengeForm: document.getElementById("customChallengeForm"),
  customChallengeInput: document.getElementById("customChallengeInput"),
  challengesCatalogList: document.getElementById("challengesCatalogList"),

  streakDialog: document.getElementById("streakDialog"),
  streakHeroBox: document.getElementById("streakHeroBox"),
  streakBestLabel: document.getElementById("streakBestLabel"),
  streakHeatmap: document.getElementById("streakHeatmap"),
  manualCheckinButton: document.getElementById("manualCheckinButton"),

  accountDialog: document.getElementById("accountDialog"),
  accountForm: document.getElementById("accountForm"),
  profileNameInput: document.getElementById("profileNameInput"),
  profileSubtitleInput: document.getElementById("profileSubtitleInput"),
  profileMottoInput: document.getElementById("profileMottoInput"),
  avatarColorSwatches: document.getElementById("avatarColorSwatches"),

  settingsDialog: document.getElementById("settingsDialog"),
  settingShowCompleted: document.getElementById("settingShowCompleted"),
  settingDefaultTime: document.getElementById("settingDefaultTime"),
  accentThemeSwatches: document.getElementById("accentThemeSwatches"),
  exportDataButton: document.getElementById("exportDataButton"),
  resetDataButton: document.getElementById("resetDataButton"),

  toast: document.getElementById("toast")
};

// ==========================================
// TOAST & DIALOG HELPERS
// ==========================================

function showToast(message) {
  if (!dom.toast) return;
  dom.toast.textContent = message;
  dom.toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.toast.classList.remove("visible");
  }, 2600);
}

function openDialog(dialog) {
  if (dialog && !dialog.open) {
    dialog.showModal();
  }
}

function closeDialog(dialog) {
  if (dialog && dialog.open) {
    dialog.close();
  }
}

// ==========================================
// STREAK & ACTIVITY LOGGING
// ==========================================

function recordTodayActivity() {
  const todayKey = formatDateKey(new Date());
  if (!activityDays.includes(todayKey)) {
    activityDays.push(todayKey);
    activityDays.sort();
    writeStorage(STORAGE_KEYS.activityDays, activityDays);
  }
}

function getAllActiveDaySet() {
  const set = new Set(activityDays);
  events.forEach((ev) => {
    if (ev.completed && ev.date) set.add(ev.date);
  });
  Object.keys(challengeState.completedDates || {}).forEach((dateKey) => {
    set.add(dateKey);
  });
  return set;
}

function computeStreaks() {
  const activeSet = getAllActiveDaySet();
  const today = new Date();
  const todayKey = formatDateKey(today);

  // Current streak: count backwards from today (or yesterday if today isn't logged yet)
  let currentStreak = 0;
  const cursor = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (!activeSet.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (activeSet.has(formatDateKey(cursor))) {
    currentStreak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  // Best streak across recorded dates
  const sortedDates = Array.from(activeSet).sort();
  let bestStreak = 0;
  let running = 0;
  let prevTime = null;
  sortedDates.forEach((key) => {
    const t = parseDateKey(key).getTime();
    if (prevTime !== null && Math.round((t - prevTime) / 86400000) === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
    prevTime = t;
  });

  return {
    currentStreak,
    bestStreak,
    checkedInToday: activeSet.has(todayKey),
    activeSet
  };
}

// ==========================================
// PROFILE, GREETING & SETTINGS
// ==========================================

function applySettings() {
  if (settings.accent && settings.accent !== "purple") {
    document.documentElement.setAttribute("data-accent", settings.accent);
  } else {
    document.documentElement.removeAttribute("data-accent");
  }
}

function renderHeaderAndWelcome() {
  const now = new Date();
  const hour = now.getHours();
  let greetingPrefix = "PLANIFICARE ZILNICĂ";
  if (hour < 12) greetingPrefix = "BUNĂ DIMINEAȚA • PLANIFICARE ZILNICĂ";
  else if (hour < 18) greetingPrefix = "BUNĂ ZIUA • PLANIFICARE ZILNICĂ";
  else greetingPrefix = "BUNĂ SEARA • PLANIFICARE ZILNICĂ";

  if (dom.todayLabel) dom.todayLabel.textContent = greetingPrefix;
  if (dom.currentDate) dom.currentDate.textContent = formatRomanianDate(now, true);

  const customName = profile.name && profile.name !== "Contul meu" ? profile.name.trim() : "";
  if (dom.welcomeHeading) {
    dom.welcomeHeading.innerHTML = "";
    const textNode = document.createTextNode(
      customName ? `Hai să-ți organizezi ziua, ${customName}` : "Hai să-ți organizezi ziua"
    );
    const period = document.createElement("span");
    period.className = "heading-period";
    period.textContent = ".";
    dom.welcomeHeading.append(textNode, period);
  }
  if (dom.welcomeSubtitle) {
    dom.welcomeSubtitle.textContent = profile.motto || defaultProfile.motto;
  }

  if (dom.accountName) dom.accountName.textContent = profile.name || defaultProfile.name;
  if (dom.accountSubtitle) dom.accountSubtitle.textContent = profile.subtitle || defaultProfile.subtitle;
  if (dom.accountAvatar) {
    const initial = (customName || "O").charAt(0).toUpperCase();
    dom.accountAvatar.textContent = initial;
    const color = profile.avatarColor || defaultProfile.avatarColor;
    dom.accountAvatar.style.background = `${color}1f`;
    dom.accountAvatar.style.color = color;
  }
}

// ==========================================
// SCHEDULE & CALENDAR
// ==========================================

function renderSchedule() {
  if (!dom.scheduleList) return;
  const dateKey = formatDateKey(selectedDate);
  const todayKey = formatDateKey(new Date());
  const allDayEvents = events
    .filter((ev) => ev.date === dateKey)
    .sort((a, b) => a.time.localeCompare(b.time));

  const visibleEvents = settings.showCompleted
    ? allDayEvents
    : allDayEvents.filter((ev) => !ev.completed);

  const completedCount = allDayEvents.filter((ev) => ev.completed).length;

  if (dom.scheduleCount) {
    dom.scheduleCount.textContent =
      allDayEvents.length === 0
        ? "0 activități"
        : `${completedCount}/${allDayEvents.length} finalizate`;
  }

  if (dom.scheduleDescription) {
    dom.scheduleDescription.textContent =
      dateKey === todayKey
        ? "Ce ai în plan pentru ziua de azi?"
        : `Activitățile planificate pentru ${formatRomanianDate(selectedDate)}.`;
  }

  dom.scheduleList.innerHTML = "";

  if (visibleEvents.length === 0) {
    if (dom.scheduleEmpty) {
      dom.scheduleEmpty.style.display = "block";
      const strong = dom.scheduleEmpty.querySelector("strong");
      const para = dom.scheduleEmpty.querySelector("p");
      if (allDayEvents.length > 0 && !settings.showCompleted) {
        if (strong) strong.textContent = "Toate activitățile sunt finalizate";
        if (para) para.textContent = "Ai terminat tot ce era planificat pentru această zi.";
      } else {
        if (strong) strong.textContent = "Ziua ta începe cu un plan";
        if (para) para.textContent = "Adaugă o activitate sau un eveniment în calendar, iar acesta va apărea și aici.";
      }
    }
    return;
  }

  if (dom.scheduleEmpty) dom.scheduleEmpty.style.display = "none";

  visibleEvents.forEach((ev) => {
    const item = document.createElement("div");
    item.className = `schedule-item${ev.completed ? " completed" : ""}`;

    const timeEl = document.createElement("div");
    timeEl.className = "schedule-time";
    timeEl.textContent = ev.time;

    const timelineEl = document.createElement("div");
    timelineEl.className = "timeline";
    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.className = "timeline-toggle";
    toggleBtn.setAttribute(
      "aria-label",
      ev.completed ? `Marchează "${ev.title}" ca nefinalizată` : `Finalizează "${ev.title}"`
    );
    toggleBtn.textContent = ev.completed ? "✓" : "";
    toggleBtn.addEventListener("click", () => toggleEventComplete(ev.id));
    timelineEl.appendChild(toggleBtn);

    const contentEl = document.createElement("div");
    contentEl.className = "schedule-content";
    const titleEl = document.createElement("strong");
    titleEl.textContent = ev.title;
    contentEl.appendChild(titleEl);

    if (ev.notes) {
      const notesEl = document.createElement("small");
      notesEl.textContent = ev.notes;
      contentEl.appendChild(notesEl);
    }

    const catEl = document.createElement("span");
    catEl.className = "category-label";
    catEl.setAttribute("data-cat", ev.category || "other");
    catEl.textContent = CATEGORY_LABELS[ev.category] || "Altele";
    contentEl.appendChild(catEl);

    const actionsEl = document.createElement("div");
    actionsEl.className = "schedule-actions";

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "edit-event";
    editBtn.title = "Editează";
    editBtn.setAttribute("aria-label", `Editează ${ev.title}`);
    editBtn.textContent = "✎";
    editBtn.addEventListener("click", () => openEventDialog(ev));

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "delete-event";
    deleteBtn.title = "Șterge";
    deleteBtn.setAttribute("aria-label", `Șterge ${ev.title}`);
    deleteBtn.textContent = "×";
    deleteBtn.addEventListener("click", () => deleteEvent(ev.id));

    actionsEl.append(editBtn, deleteBtn);
    item.append(timeEl, timelineEl, contentEl, actionsEl);
    dom.scheduleList.appendChild(item);
  });
}

function renderCalendar() {
  if (!dom.calendarGrid || !dom.monthLabel) return;

  dom.calendarGrid.innerHTML = "";
  const year = currentMonthDate.getFullYear();
  const month = currentMonthDate.getMonth();

  dom.monthLabel.textContent = capitalize(
    currentMonthDate.toLocaleDateString("ro-RO", { month: "long", year: "numeric" })
  );

  WEEKDAYS_SHORT.forEach((dayName) => {
    const header = document.createElement("div");
    header.className = "calendar-weekday";
    header.textContent = dayName;
    dom.calendarGrid.appendChild(header);
  });

  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();
  const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

  const todayKey = formatDateKey(new Date());
  const selectedKey = formatDateKey(selectedDate);
  const eventDates = new Set(events.map((ev) => ev.date));

  for (let i = 0; i < totalCells; i++) {
    const cellBtn = document.createElement("button");
    cellBtn.type = "button";
    cellBtn.className = "calendar-day";

    let cellDate;
    if (i < firstWeekday) {
      const dayNum = prevMonthDays - firstWeekday + i + 1;
      cellDate = new Date(year, month - 1, dayNum);
      cellBtn.classList.add("outside");
    } else if (i >= firstWeekday + daysInMonth) {
      const dayNum = i - (firstWeekday + daysInMonth) + 1;
      cellDate = new Date(year, month + 1, dayNum);
      cellBtn.classList.add("outside");
    } else {
      const dayNum = i - firstWeekday + 1;
      cellDate = new Date(year, month, dayNum);
    }

    const cellKey = formatDateKey(cellDate);
    cellBtn.textContent = String(cellDate.getDate());
    cellBtn.setAttribute("aria-label", formatRomanianDate(cellDate));

    if (cellKey === todayKey) cellBtn.classList.add("today");
    if (cellKey === selectedKey) cellBtn.classList.add("selected");

    if (eventDates.has(cellKey)) {
      const dot = document.createElement("span");
      dot.className = "event-indicator";
      cellBtn.appendChild(dot);
    }

    cellBtn.addEventListener("click", () => {
      selectedDate = cellDate;
      currentMonthDate = new Date(cellDate.getFullYear(), cellDate.getMonth(), 1);
      renderCalendar();
      renderSchedule();
      renderCalendarEvents();
    });

    dom.calendarGrid.appendChild(cellBtn);
  }

  renderCalendarEvents();
}

function renderCalendarEvents() {
  if (!dom.calendarEvents) return;
  const selectedKey = formatDateKey(selectedDate);
  const todayKey = formatDateKey(new Date());

  if (dom.selectedDateLabel) {
    dom.selectedDateLabel.textContent =
      selectedKey === todayKey
        ? `Astăzi, ${selectedDate.toLocaleDateString("ro-RO", { day: "numeric", month: "long" })}`
        : formatRomanianDate(selectedDate);
  }

  const dayEvents = events
    .filter((ev) => ev.date === selectedKey)
    .sort((a, b) => a.time.localeCompare(b.time));

  if (dom.selectedEventCount) {
    dom.selectedEventCount.textContent = pluralizeRo(dayEvents.length, "eveniment", "evenimente");
  }

  dom.calendarEvents.innerHTML = "";
  if (dayEvents.length === 0) {
    const empty = document.createElement("p");
    empty.className = "calendar-empty";
    empty.textContent = "Niciun eveniment în această zi. Apasă + Eveniment pentru a adăuga.";
    dom.calendarEvents.appendChild(empty);
    return;
  }

  dayEvents.forEach((ev) => {
    const card = document.createElement("div");
    card.className = `calendar-event${ev.completed ? " completed" : ""}`;
    card.title = "Apasă pentru a bifa / debifa";

    const bar = document.createElement("span");
    bar.className = "event-color-bar";
    bar.setAttribute("data-cat", ev.category || "other");

    const info = document.createElement("div");
    info.className = "event-info";

    const title = document.createElement("strong");
    title.textContent = ev.title;

    const meta = document.createElement("small");
    meta.textContent = `${ev.time} • ${CATEGORY_LABELS[ev.category] || "Altele"}${ev.completed ? " • Finalizat" : ""}`;

    info.append(title, meta);
    card.append(bar, info);
    card.addEventListener("click", () => toggleEventComplete(ev.id));
    dom.calendarEvents.appendChild(card);
  });
}

function openEventDialog(eventToEdit = null) {
  if (!dom.eventDialog || !dom.eventForm) return;
  dom.formError.textContent = "";

  if (eventToEdit) {
    editingEventId = eventToEdit.id;
    dom.dialogTitle.textContent = "Editează evenimentul";
    dom.saveEventButton.textContent = "Salvează modificările";
    dom.eventTitle.value = eventToEdit.title;
    dom.eventDate.value = eventToEdit.date;
    dom.eventTime.value = eventToEdit.time;
    dom.eventCategory.value = eventToEdit.category || "personal";
    dom.eventNotes.value = eventToEdit.notes || "";
  } else {
    editingEventId = null;
    dom.dialogTitle.textContent = "Adaugă un eveniment";
    dom.saveEventButton.textContent = "Salvează evenimentul";
    dom.eventForm.reset();
    dom.eventDate.value = formatDateKey(selectedDate);
    dom.eventTime.value = settings.defaultTime || "09:00";
  }

  openDialog(dom.eventDialog);
  dom.eventTitle.focus();
}

function handleEventSubmit(e) {
  e.preventDefault();
  const title = dom.eventTitle.value.trim();
  const date = dom.eventDate.value;
  const time = dom.eventTime.value;
  const category = dom.eventCategory.value;
  const notes = dom.eventNotes.value.trim();

  if (!title) {
    dom.formError.textContent = "Te rugăm să introduci un titlu pentru activitate.";
    dom.eventTitle.focus();
    return;
  }
  if (!date || !time) {
    dom.formError.textContent = "Te rugăm să selectezi data și ora.";
    return;
  }

  if (editingEventId !== null) {
    events = events.map((ev) =>
      ev.id === editingEventId ? { ...ev, title, date, time, category, notes } : ev
    );
    showToast("Activitatea a fost actualizată.");
  } else {
    events.push({
      id: Date.now(),
      title,
      date,
      time,
      category,
      notes,
      completed: false
    });
    showToast("Eveniment adăugat în planul tău.");
  }

  writeStorage(STORAGE_KEYS.events, events);
  selectedDate = parseDateKey(date);
  currentMonthDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
  closeDialog(dom.eventDialog);
  refreshAllViews();
}

function toggleEventComplete(eventId) {
  let completedNow = false;
  events = events.map((ev) => {
    if (ev.id !== eventId) return ev;
    completedNow = !ev.completed;
    return { ...ev, completed: completedNow };
  });

  writeStorage(STORAGE_KEYS.events, events);
  if (completedNow) {
    recordTodayActivity();
    showToast("Bravo! Activitate marcată ca finalizată.");
  }
  refreshAllViews();
}

function deleteEvent(eventId) {
  events = events.filter((ev) => ev.id !== eventId);
  writeStorage(STORAGE_KEYS.events, events);
  showToast("Activitatea a fost ștearsă.");
  refreshAllViews();
}

// ==========================================
// GOALS (OBIECTIVE)
// ==========================================

function renderGoalsCard() {
  if (!dom.goalsPreviewList || !dom.goalsBadge) return;
  const activeGoals = goals.filter((g) => !g.completed);
  const completedGoals = goals.filter((g) => g.completed);

  dom.goalsBadge.textContent =
    goals.length === 0
      ? "0 obiective"
      : `${completedGoals.length}/${goals.length} bifate`;

  dom.goalsPreviewList.innerHTML = "";

  const previewItems = [...activeGoals, ...completedGoals].slice(0, 2);
  if (previewItems.length === 0) {
    const hint = document.createElement("p");
    hint.className = "goals-empty-hint";
    hint.textContent = "Niciun obiectiv încă. Adaugă primul tău pas.";
    dom.goalsPreviewList.appendChild(hint);
    return;
  }

  previewItems.forEach((goal) => {
    const row = document.createElement("div");
    row.className = `goal-preview-item${goal.completed ? " completed" : ""}`;

    const btn = document.createElement("button");
    btn.type = "button";
    btn.setAttribute("aria-label", `Bifează obiectivul ${goal.title}`);
    btn.textContent = goal.completed ? "✓" : "";
    btn.addEventListener("click", () => toggleGoal(goal.id));

    const label = document.createElement("span");
    label.textContent = goal.title;

    row.append(btn, label);
    dom.goalsPreviewList.appendChild(row);
  });
}

function renderGoalsDialog() {
  if (!dom.goalsDialogList) return;
  dom.goalsDialogList.innerHTML = "";

  const filtered = goals.filter((g) => {
    if (goalFilter === "active") return !g.completed;
    if (goalFilter === "completed") return g.completed;
    return true;
  });

  if (filtered.length === 0) {
    const empty = document.createElement("p");
    empty.className = "dialog-empty";
    empty.textContent =
      goals.length === 0
        ? "Nu ai adăugat încă niciun obiectiv."
        : "Niciun obiectiv în această categorie.";
    dom.goalsDialogList.appendChild(empty);
    return;
  }

  filtered.forEach((goal) => {
    const row = document.createElement("div");
    row.className = `dialog-list-item${goal.completed ? " completed" : ""}`;

    const check = document.createElement("button");
    check.type = "button";
    check.className = "item-check";
    check.textContent = goal.completed ? "✓" : "";
    check.setAttribute("aria-label", `Marchează obiectivul ${goal.title}`);
    check.addEventListener("click", () => toggleGoal(goal.id));

    const info = document.createElement("div");
    info.className = "item-info";
    const title = document.createElement("strong");
    title.textContent = goal.title;
    const cat = document.createElement("small");
    cat.textContent = CATEGORY_LABELS[goal.category] || "Personal";
    info.append(title, cat);

    const del = document.createElement("button");
    del.type = "button";
    del.className = "delete-event";
    del.textContent = "×";
    del.setAttribute("aria-label", `Șterge obiectivul ${goal.title}`);
    del.addEventListener("click", () => deleteGoal(goal.id));

    row.append(check, info, del);
    dom.goalsDialogList.appendChild(row);
  });
}

function addGoal(e) {
  e.preventDefault();
  const title = dom.goalTitleInput.value.trim();
  const category = dom.goalCategoryInput.value;
  if (!title) return;

  goals.unshift({
    id: Date.now(),
    title,
    category,
    completed: false,
    createdAt: formatDateKey(new Date())
  });
  writeStorage(STORAGE_KEYS.goals, goals);
  dom.goalForm.reset();
  showToast("Obiectiv adăugat!");
  refreshAllViews();
}

function toggleGoal(goalId) {
  let completedNow = false;
  goals = goals.map((g) => {
    if (g.id !== goalId) return g;
    completedNow = !g.completed;
    return { ...g, completed: completedNow };
  });
  writeStorage(STORAGE_KEYS.goals, goals);
  if (completedNow) {
    recordTodayActivity();
    showToast("Obiectiv îndeplinit! Continuă tot așa.");
  }
  refreshAllViews();
}

function deleteGoal(goalId) {
  goals = goals.filter((g) => g.id !== goalId);
  writeStorage(STORAGE_KEYS.goals, goals);
  refreshAllViews();
}

// ==========================================
// DAILY CHALLENGES (PROVOCĂRI)
// ==========================================

function getChallengeForDate(dateKey) {
  if (challengeState.customForDate && challengeState.customForDate[dateKey]) {
    return challengeState.customForDate[dateKey];
  }
  // Deterministic daily rotation based on dateKey
  const hash = dateKey.split("").reduce((acc, ch) => acc + ch.charCodeAt(0) * 17, 0);
  return CHALLENGE_CATALOG[hash % CHALLENGE_CATALOG.length];
}

function isChallengeCompleted(dateKey) {
  return Boolean(challengeState.completedDates && challengeState.completedDates[dateKey]);
}

function renderChallengeCard() {
  const todayKey = formatDateKey(new Date());
  const challenge = getChallengeForDate(todayKey);
  const done = isChallengeCompleted(todayKey);

  if (dom.challengeBadge) {
    dom.challengeBadge.textContent = done ? "COMPLETATĂ" : "ACTIVĂ";
  }
  if (dom.challengeCard) {
    dom.challengeCard.classList.toggle("completed", done);
  }
  if (dom.toggleDailyChallengeButton) {
    dom.toggleDailyChallengeButton.textContent = done ? "✓" : "✧";
    dom.toggleDailyChallengeButton.setAttribute(
      "aria-label",
      done ? "Anulează finalizarea provocării" : "Finalizează provocarea zilei"
    );
  }
  if (dom.dailyChallengeTitle) dom.dailyChallengeTitle.textContent = challenge.title;
  if (dom.dailyChallengeDesc) dom.dailyChallengeDesc.textContent = challenge.desc;
}

function toggleTodayChallenge() {
  const todayKey = formatDateKey(new Date());
  const challenge = getChallengeForDate(todayKey);
  if (!challengeState.completedDates) challengeState.completedDates = {};

  if (isChallengeCompleted(todayKey)) {
    delete challengeState.completedDates[todayKey];
    challengeState.totalCompleted = Object.keys(challengeState.completedDates).length;
    writeStorage(STORAGE_KEYS.challenges, challengeState);
    showToast("Provocarea a fost marcată ca nefinalizată.");
  } else {
    challengeState.completedDates[todayKey] = challenge;
    challengeState.totalCompleted = Object.keys(challengeState.completedDates).length;
    writeStorage(STORAGE_KEYS.challenges, challengeState);
    recordTodayActivity();
    showToast("Felicitări! Ai completat provocarea zilei.");
  }
  refreshAllViews();
}

function selectChallengeForToday(challenge) {
  const todayKey = formatDateKey(new Date());
  if (!challengeState.customForDate) challengeState.customForDate = {};
  challengeState.customForDate[todayKey] = challenge;
  writeStorage(STORAGE_KEYS.challenges, challengeState);
  showToast("Provocarea de azi a fost actualizată.");
  refreshAllViews();
}

function renderChallengesDialog() {
  if (!dom.featuredChallengeBox || !dom.challengesCatalogList) return;
  const todayKey = formatDateKey(new Date());
  const activeChallenge = getChallengeForDate(todayKey);
  const done = isChallengeCompleted(todayKey);

  dom.featuredChallengeBox.className = `featured-challenge-box${done ? " completed" : ""}`;
  dom.featuredChallengeBox.innerHTML = "";

  const copy = document.createElement("div");
  const title = document.createElement("strong");
  title.textContent = activeChallenge.title;
  const desc = document.createElement("small");
  desc.textContent = activeChallenge.desc;
  copy.append(title, desc);

  const actionBtn = document.createElement("button");
  actionBtn.type = "button";
  actionBtn.className = done ? "secondary-button" : "primary-button";
  actionBtn.textContent = done ? "Completată ✓" : "Finalizează";
  actionBtn.addEventListener("click", toggleTodayChallenge);

  dom.featuredChallengeBox.append(copy, actionBtn);

  dom.challengesCatalogList.innerHTML = "";
  CHALLENGE_CATALOG.forEach((item) => {
    const row = document.createElement("div");
    row.className = "dialog-list-item";

    const info = document.createElement("div");
    info.className = "item-info";
    const t = document.createElement("strong");
    t.textContent = item.title;
    const d = document.createElement("small");
    d.textContent = item.desc;
    info.append(t, d);

    const pickBtn = document.createElement("button");
    pickBtn.type = "button";
    pickBtn.className = "secondary-button";
    const isCurrent = item.title === activeChallenge.title;
    pickBtn.textContent = isCurrent ? "Aleasă" : "Alege";
    pickBtn.disabled = isCurrent;
    pickBtn.addEventListener("click", () => selectChallengeForToday(item));

    row.append(info, pickBtn);
    dom.challengesCatalogList.appendChild(row);
  });
}

// ==========================================
// PROGRESS (PROGRES)
// ==========================================

function calculateTodayProgress() {
  const todayKey = formatDateKey(new Date());
  const todayEvents = events.filter((ev) => ev.date === todayKey);
  const doneEvents = todayEvents.filter((ev) => ev.completed).length;
  const doneChallenge = isChallengeCompleted(todayKey) ? 1 : 0;

  // Include today's events + daily challenge; if goals exist and no events today, reflect goals too
  let totalItems = todayEvents.length + 1; // +1 for daily challenge
  let completedItems = doneEvents + doneChallenge;

  if (todayEvents.length === 0 && goals.length > 0) {
    totalItems += goals.length;
    completedItems += goals.filter((g) => g.completed).length;
  }

  const pct = totalItems > 0 ? Math.round((completedItems / totalItems) * 100) : 0;
  return { pct, completedItems, totalItems, doneEvents, totalTodayEvents: todayEvents.length };
}

function renderProgressCard() {
  const { pct, completedItems, totalItems } = calculateTodayProgress();
  if (dom.progressRing) {
    dom.progressRing.style.setProperty("--pct", String(pct));
    dom.progressRing.setAttribute("aria-label", `Progres zilnic ${pct}%`);
  }
  if (dom.progressRingValue) dom.progressRingValue.textContent = `${pct}%`;
  if (dom.progressBadge) dom.progressBadge.textContent = `${pct}% AZI`;

  if (dom.progressSummaryTitle) {
    if (pct === 100) dom.progressSummaryTitle.textContent = "Zi completă!";
    else if (pct >= 50) dom.progressSummaryTitle.textContent = "Ritmul tău e excelent";
    else if (completedItems > 0) dom.progressSummaryTitle.textContent = "Ai început cu bine";
    else dom.progressSummaryTitle.textContent = "Începe ziua în ritmul tău";
  }
  if (dom.progressSummaryDetail) {
    const { totalTodayEvents } = calculateTodayProgress();
    dom.progressSummaryDetail.textContent =
      totalTodayEvents === 0 && goals.length === 0
        ? `${completedItems} din ${totalItems} (provocarea zilei)`
        : `${completedItems} din ${totalItems} sarcini finalizate`;
  }
}

function renderProgressDialog() {
  if (!dom.progressStatsGrid || !dom.categoryProgressBars || !dom.weeklyActivityBars) return;

  const totalEvents = events.length;
  const completedEvents = events.filter((ev) => ev.completed).length;
  const completedGoals = goals.filter((g) => g.completed).length;
  const completedChallenges = Object.keys(challengeState.completedDates || {}).length;
  const { currentStreak } = computeStreaks();

  const stats = [
    { value: `${completedEvents}/${totalEvents}`, label: "Activități finalizate" },
    { value: `${completedGoals}/${goals.length}`, label: "Obiective îndeplinite" },
    { value: `${completedChallenges}`, label: "Provocări completate" },
    { value: pluralizeRo(currentStreak, "zi", "zile"), label: "Serie activă curentă" }
  ];

  dom.progressStatsGrid.innerHTML = "";
  stats.forEach((s) => {
    const box = document.createElement("div");
    box.className = "stat-box";
    const strong = document.createElement("strong");
    strong.textContent = s.value;
    const span = document.createElement("span");
    span.textContent = s.label;
    box.append(strong, span);
    dom.progressStatsGrid.appendChild(box);
  });

  // Category distribution
  dom.categoryProgressBars.innerHTML = "";
  const categoryEntries = Object.keys(CATEGORY_LABELS);
  const maxCat = Math.max(
    1,
    ...categoryEntries.map((cat) => events.filter((ev) => (ev.category || "other") === cat).length)
  );

  categoryEntries.forEach((cat) => {
    const count = events.filter((ev) => (ev.category || "other") === cat).length;
    const row = document.createElement("div");
    row.className = "cat-bar-row";

    const label = document.createElement("span");
    label.textContent = CATEGORY_LABELS[cat];

    const track = document.createElement("div");
    track.className = "cat-bar-track";
    const fill = document.createElement("div");
    fill.className = "cat-bar-fill";
    fill.style.width = `${Math.round((count / maxCat) * 100)}%`;
    fill.style.background = CATEGORY_COLORS[cat];
    track.appendChild(fill);

    const val = document.createElement("span");
    val.className = "muted-small";
    val.textContent = `${count} act.`;

    row.append(label, track, val);
    dom.categoryProgressBars.appendChild(row);
  });

  // Weekly bars (Mon-Sun)
  dom.weeklyActivityBars.innerHTML = "";
  const monday = getMondayOfWeek(new Date());
  const counts = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const key = formatDateKey(d);
    const dayCompletedEvents = events.filter((ev) => ev.date === key && ev.completed).length;
    const dayChallenge = isChallengeCompleted(key) ? 1 : 0;
    const dayCheckin = activityDays.includes(key) ? 1 : 0;
    counts.push({ label: WEEKDAYS_SHORT[i], val: dayCompletedEvents + dayChallenge || dayCheckin });
  }
  const maxDay = Math.max(1, ...counts.map((c) => c.val));
  counts.forEach((c) => {
    const col = document.createElement("div");
    col.className = "week-bar-col";
    const bar = document.createElement("div");
    bar.className = `week-bar-fill${c.val > 0 ? " has-val" : ""}`;
    bar.style.height = `${Math.max(10, Math.round((c.val / maxDay) * 66))}px`;
    bar.title = `${c.label}: ${c.val}`;
    const lbl = document.createElement("span");
    lbl.textContent = c.label;
    col.append(bar, lbl);
    dom.weeklyActivityBars.appendChild(col);
  });
}

// ==========================================
// STREAK
// ==========================================

function renderStreakCard() {
  const { currentStreak, checkedInToday, activeSet } = computeStreaks();
  const todayKey = formatDateKey(new Date());

  if (dom.streakBadge) {
    dom.streakBadge.textContent = checkedInToday ? "BIFAT AZI" : currentStreak > 0 ? "ACTIV" : "NOU";
  }
  if (dom.streakFlame) {
    dom.streakFlame.classList.toggle("lit", currentStreak > 0 || checkedInToday);
  }
  if (dom.streakCountText) {
    dom.streakCountText.textContent = pluralizeRo(currentStreak, "zi", "zile");
  }
  if (dom.streakSubtext) {
    dom.streakSubtext.textContent = checkedInToday
      ? "Ai activitate înregistrată azi. Bravo!"
      : "Bifează o activitate sau fă check-in azi";
  }
  if (dom.streakActionLabel) {
    dom.streakActionLabel.textContent = checkedInToday ? "Vezi istoricul" : "Check-in azi";
  }

  if (dom.weekDots) {
    dom.weekDots.innerHTML = "";
    const monday = getMondayOfWeek(new Date());
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const key = formatDateKey(d);
      const dot = document.createElement("span");
      dot.textContent = WEEKDAYS_SHORT[i];
      if (activeSet.has(key)) dot.classList.add("active");
      if (key === todayKey) dot.classList.add("today");
      dot.title = formatRomanianDate(d);
      dom.weekDots.appendChild(dot);
    }
  }
}

function renderStreakDialog() {
  if (!dom.streakHeroBox || !dom.streakHeatmap) return;
  const { currentStreak, bestStreak, checkedInToday, activeSet } = computeStreaks();
  const today = new Date();
  const todayKey = formatDateKey(today);

  dom.streakHeroBox.innerHTML = "";
  const flame = document.createElement("span");
  flame.className = `streak-flame${currentStreak > 0 ? " lit" : ""}`;
  flame.textContent = "♨";

  const copy = document.createElement("div");
  const title = document.createElement("strong");
  title.textContent = `${pluralizeRo(currentStreak, "zi", "zile")} la rând`;
  const sub = document.createElement("small");
  sub.textContent = checkedInToday
    ? "Ziua de azi este deja contorizată în seria ta."
    : "Apasă butonul de mai jos sau finalizează o sarcină pentru a continua seria.";
  copy.append(title, sub);
  dom.streakHeroBox.append(flame, copy);

  if (dom.streakBestLabel) {
    dom.streakBestLabel.textContent = `Record: ${pluralizeRo(bestStreak, "zi", "zile")}`;
  }

  dom.streakHeatmap.innerHTML = "";
  for (let offset = 13; offset >= 0; offset--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
    const key = formatDateKey(d);
    const cell = document.createElement("div");
    cell.className = "heatmap-cell";
    if (activeSet.has(key)) cell.classList.add("active");
    if (key === todayKey) cell.classList.add("today");
    cell.textContent = `${d.getDate()}/${d.getMonth() + 1}`;
    cell.title = formatRomanianDate(d);
    dom.streakHeatmap.appendChild(cell);
  }

  if (dom.manualCheckinButton) {
    dom.manualCheckinButton.disabled = checkedInToday;
    dom.manualCheckinButton.textContent = checkedInToday
      ? "Check-in realizat pentru azi ✓"
      : "Fă check-in pentru azi";
  }
}

// ==========================================
// PROFILE & SETTINGS HANDLERS
// ==========================================

function openAccountDialog() {
  if (!dom.accountDialog) return;
  dom.profileNameInput.value = profile.name === "Contul meu" ? "" : profile.name;
  dom.profileSubtitleInput.value = profile.subtitle || "";
  dom.profileMottoInput.value = profile.motto || "";

  dom.avatarColorSwatches.querySelectorAll(".color-swatch").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.avatarColor === profile.avatarColor);
  });
  openDialog(dom.accountDialog);
}

function saveAccount(e) {
  e.preventDefault();
  const name = dom.profileNameInput.value.trim() || "Contul meu";
  const subtitle = dom.profileSubtitleInput.value.trim() || defaultProfile.subtitle;
  const motto = dom.profileMottoInput.value.trim() || defaultProfile.motto;
  const activeSwatch = dom.avatarColorSwatches.querySelector(".color-swatch.active");
  const avatarColor = activeSwatch ? activeSwatch.dataset.avatarColor : defaultProfile.avatarColor;

  profile = { name, subtitle, motto, avatarColor };
  writeStorage(STORAGE_KEYS.profile, profile);
  renderHeaderAndWelcome();
  closeDialog(dom.accountDialog);
  showToast("Profilul a fost salvat.");
}

function openSettingsDialog() {
  if (!dom.settingsDialog) return;
  dom.settingShowCompleted.checked = settings.showCompleted !== false;
  dom.settingDefaultTime.value = settings.defaultTime || "09:00";
  dom.accentThemeSwatches.querySelectorAll(".color-swatch").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.accent === (settings.accent || "purple"));
  });
  openDialog(dom.settingsDialog);
}

function exportDashboardData() {
  const payload = {
    exportedAt: new Date().toISOString(),
    events,
    goals,
    challengeState,
    activityDays,
    profile,
    settings
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `organitime-backup-${formatDateKey(new Date())}.json`;
  link.click();
  URL.revokeObjectURL(url);
  showToast("Datele au fost exportate.");
}

function resetAllData() {
  const confirmed = window.confirm(
    "Sigur vrei să ștergi toate evenimentele, obiectivele, provocările și seria salvată?"
  );
  if (!confirmed) return;

  Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
  events = [];
  goals = [];
  challengeState = { ...defaultChallengeState };
  activityDays = [];
  profile = { ...defaultProfile };
  settings = { ...defaultSettings };
  applySettings();
  closeDialog(dom.settingsDialog);
  refreshAllViews();
  showToast("Toate datele au fost resetate.");
}

// ==========================================
// REFRESH ALL
// ==========================================

function refreshAllViews() {
  renderHeaderAndWelcome();
  renderSchedule();
  renderCalendar();
  renderGoalsCard();
  renderProgressCard();
  renderChallengeCard();
  renderStreakCard();

  if (dom.goalsDialog?.open) renderGoalsDialog();
  if (dom.progressDialog?.open) renderProgressDialog();
  if (dom.challengesDialog?.open) renderChallengesDialog();
  if (dom.streakDialog?.open) renderStreakDialog();
}

// ==========================================
// EVENT LISTENERS
// ==========================================

dom.prevMonth?.addEventListener("click", () => {
  currentMonthDate.setMonth(currentMonthDate.getMonth() - 1);
  renderCalendar();
});

dom.nextMonth?.addEventListener("click", () => {
  currentMonthDate.setMonth(currentMonthDate.getMonth() + 1);
  renderCalendar();
});

dom.todayButton?.addEventListener("click", () => {
  const now = new Date();
  selectedDate = now;
  currentMonthDate = new Date(now.getFullYear(), now.getMonth(), 1);
  renderCalendar();
  renderSchedule();
});

dom.addEventButton?.addEventListener("click", () => openEventDialog(null));
dom.addScheduleButton?.addEventListener("click", () => openEventDialog(null));
dom.closeDialog?.addEventListener("click", () => closeDialog(dom.eventDialog));
dom.cancelDialog?.addEventListener("click", () => closeDialog(dom.eventDialog));
dom.eventForm?.addEventListener("submit", handleEventSubmit);

dom.openGoalsButton?.addEventListener("click", () => {
  renderGoalsDialog();
  openDialog(dom.goalsDialog);
});
dom.goalForm?.addEventListener("submit", addGoal);
dom.goalsFilterTabs?.addEventListener("click", (e) => {
  const tab = e.target.closest("[data-goal-filter]");
  if (!tab) return;
  goalFilter = tab.dataset.goalFilter;
  dom.goalsFilterTabs.querySelectorAll(".filter-tab").forEach((b) => {
    b.classList.toggle("active", b === tab);
  });
  renderGoalsDialog();
});

dom.openProgressButton?.addEventListener("click", () => {
  renderProgressDialog();
  openDialog(dom.progressDialog);
});

dom.toggleDailyChallengeButton?.addEventListener("click", toggleTodayChallenge);
dom.openChallengesButton?.addEventListener("click", () => {
  renderChallengesDialog();
  openDialog(dom.challengesDialog);
});
dom.customChallengeForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = dom.customChallengeInput.value.trim();
  if (!text) return;
  selectChallengeForToday({
    id: `custom-${Date.now()}`,
    title: text,
    desc: "Provocare personalizată pentru ziua de azi."
  });
  dom.customChallengeForm.reset();
});

dom.openStreakButton?.addEventListener("click", () => {
  renderStreakDialog();
  openDialog(dom.streakDialog);
});
dom.manualCheckinButton?.addEventListener("click", () => {
  recordTodayActivity();
  refreshAllViews();
  showToast("Check-in salvat! Seria ta continuă.");
});

dom.accountButton?.addEventListener("click", openAccountDialog);
dom.accountForm?.addEventListener("submit", saveAccount);
dom.avatarColorSwatches?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-avatar-color]");
  if (!btn) return;
  dom.avatarColorSwatches.querySelectorAll(".color-swatch").forEach((s) => s.classList.remove("active"));
  btn.classList.add("active");
});

dom.settingsButton?.addEventListener("click", openSettingsDialog);
dom.settingShowCompleted?.addEventListener("change", () => {
  settings.showCompleted = dom.settingShowCompleted.checked;
  writeStorage(STORAGE_KEYS.settings, settings);
  renderSchedule();
});
dom.settingDefaultTime?.addEventListener("change", () => {
  settings.defaultTime = dom.settingDefaultTime.value || "09:00";
  writeStorage(STORAGE_KEYS.settings, settings);
});
dom.accentThemeSwatches?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-accent]");
  if (!btn) return;
  settings.accent = btn.dataset.accent;
  writeStorage(STORAGE_KEYS.settings, settings);
  applySettings();
  dom.accentThemeSwatches.querySelectorAll(".color-swatch").forEach((s) => s.classList.remove("active"));
  btn.classList.add("active");
  showToast("Tema de accent a fost schimbată.");
});
dom.exportDataButton?.addEventListener("click", exportDashboardData);
dom.resetDataButton?.addEventListener("click", resetAllData);

document.querySelectorAll("[data-close-dialog]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = document.getElementById(btn.dataset.closeDialog);
    closeDialog(target);
  });
});

document.querySelectorAll("dialog").forEach((dlg) => {
  dlg.addEventListener("click", (e) => {
    if (e.target === dlg) closeDialog(dlg);
  });
});

// ==========================================
// INITIALIZATION
// ==========================================

applySettings();
refreshAllViews();
