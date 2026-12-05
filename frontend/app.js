// CanopyQuest frontend: talks to the Flask API on the same server.

const MODES = {
  bus:      { label: "Bus",        emoji: "🚌", trip: true },
  go_train: { label: "GO Train",   emoji: "🚆", trip: true },
  bike:     { label: "Bike",       emoji: "🚲", trip: true },
  walk:     { label: "Walk",       emoji: "🚶", trip: true },
  car:      { label: "Car",        emoji: "🚗", trip: true },
  refill:   { label: "Refill",     emoji: "🫙", trip: false },
  errand:   { label: "Car-free errand", emoji: "🛍️", trip: false },
};

let userId = Number(localStorage.getItem("userId")) || 1;

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

// ----- user picker -----

async function loadUsers() {
  const users = await api("/api/users");
  const select = document.getElementById("user-select");
  select.innerHTML = users
    .map((u) => `<option value="${u.id}">${u.name} (${u.zone})</option>`)
    .join("");
  if (!users.some((u) => u.id === userId)) userId = users[0].id;
  select.value = userId;
  select.onchange = () => {
    userId = Number(select.value);
    localStorage.setItem("userId", userId);
    refresh();
  };
}

// ----- logging screen -----

function setupLogging() {
  const kmInput = document.getElementById("km");
  document.querySelectorAll("[data-km]").forEach((btn) => {
    btn.onclick = () => (kmInput.value = btn.dataset.km);
  });

  const modes = document.getElementById("modes");
  for (const [action, m] of Object.entries(MODES)) {
    const btn = document.createElement("button");
    btn.innerHTML = `<span class="emoji">${m.emoji}</span>${m.label}`;
    btn.onclick = () => logAction(action);
    modes.appendChild(btn);
  }
}

async function logAction(action) {
  const result = document.getElementById("log-result");
  const km = MODES[action].trip ? Number(document.getElementById("km").value) : 0;
  try {
    const data = await api("/api/log", {
      method: "POST",
      body: JSON.stringify({ user_id: userId, action, km }),
    });
    const what = MODES[action].trip ? `${MODES[action].label}, ${km} km` : MODES[action].label;
    result.className = "result";
    result.textContent =
      data.kg_avoided > 0
        ? `Logged ${what}: ${data.kg_avoided.toFixed(2)} kg CO2e avoided vs driving (estimated).`
        : `Logged ${what}. No CO2e avoided this time.`;
    refresh();
  } catch (err) {
    result.className = "result error";
    result.textContent = err.message;
  }
}

// ----- dashboard -----

async function loadDashboard() {
  const s = await api(`/api/stats/${userId}`);
  document.getElementById("stat-kg").textContent = s.kg_avoided.toFixed(2);
  document.getElementById("stat-streak").textContent = s.streak;
  document.getElementById("stat-level").textContent = s.level;

  const levelStart = s.next_level_kg - 5; // one level per 5 kg (LEVEL_KG in app.py)
  const progress = ((s.kg_avoided - levelStart) / 5) * 100;
  document.getElementById("level-fill").style.width = `${progress}%`;
  document.getElementById("level-text").textContent =
    `${(s.next_level_kg - s.kg_avoided).toFixed(2)} kg to level ${s.level + 1}`;

  const max = Math.max(...s.week.map((d) => d.kg), 0.1);
  document.getElementById("week-chart").innerHTML = s.week
    .map((d) => {
      const name = new Date(d.day + "T12:00").toLocaleDateString("en-CA", { weekday: "short" });
      return `<div class="col">
        <span class="kg">${d.kg ? d.kg.toFixed(1) : ""}</span>
        <div class="bar" style="height:${(d.kg / max) * 100}%"></div>
        <span class="day">${name}</span>
      </div>`;
    })
    .join("");
}

// Called on start and after every log.
function refresh() {
  loadDashboard();
}

async function start() {
  await loadUsers();
  setupLogging();
  refresh();
}

start();
