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
    shownBadges = null;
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

async function logAction(action, day = null) {
  const result = document.getElementById("log-result");
  const km = MODES[action].trip ? Number(document.getElementById("km").value) : 0;
  try {
    const data = await api("/api/log", {
      method: "POST",
      body: JSON.stringify({ user_id: userId, action, km, day }),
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

// ----- webcam scan -----

let scanned = null; // parsed receipt waiting for the user to confirm

function setupScan() {
  const video = document.getElementById("scan-video");
  const capture = document.getElementById("scan-capture");
  const confirmBox = document.getElementById("scan-confirm");
  const result = document.getElementById("log-result");

  function stopCamera() {
    if (video.srcObject) video.srcObject.getTracks().forEach((t) => t.stop());
    video.srcObject = null;
    video.hidden = capture.hidden = true;
  }

  async function sendPhoto(blob) {
    const form = new FormData();
    form.append("image", blob, "scan.jpg");
    result.className = "result";
    result.textContent = "Reading…";
    const res = await fetch("/api/scan", { method: "POST", body: form });
    const data = await res.json();
    if (!res.ok) {
      result.className = "result error";
      result.textContent = data.error;
      return;
    }
    scanned = data;
    const today = new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD
    if (!scanned.date || scanned.date > today) scanned.date = today;
    const m = MODES[data.action];
    const km = m.trip ? `, ${document.getElementById("km").value} km (distance above)` : "";
    const amount = data.amount ? `, $${data.amount.toFixed(2)}` : "";
    document.getElementById("scan-found").textContent =
      `Found: ${m.emoji} ${m.label} on ${scanned.date}${amount}${km}. Is that right?`;
    result.textContent = "";
    confirmBox.hidden = false;
  }

  document.getElementById("scan-start").onclick = async () => {
    try {
      video.srcObject = await navigator.mediaDevices.getUserMedia({ video: true });
      video.hidden = capture.hidden = false;
    } catch (err) {
      result.className = "result error";
      result.textContent = "Camera not available: upload a photo instead.";
    }
  };

  capture.onclick = () => {
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext("2d").drawImage(video, 0, 0);
    stopCamera();
    canvas.toBlob(sendPhoto, "image/jpeg", 0.95);
  };

  document.getElementById("scan-file").onchange = (e) => {
    if (e.target.files[0]) sendPhoto(e.target.files[0]);
    e.target.value = "";
  };

  document.getElementById("scan-ok").onclick = () => {
    logAction(scanned.action, scanned.date);
    confirmBox.hidden = true;
  };
  document.getElementById("scan-cancel").onclick = () => (confirmBox.hidden = true);
}

// ----- dashboard -----

let shownBadges = null; // badge ids already unlocked, so we only celebrate new ones

function showToast(text) {
  const toast = document.getElementById("toast");
  toast.textContent = text;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 3500);
}

function showBadges(badges) {
  document.getElementById("badges").innerHTML = badges
    .map((b) => `<span class="badge ${b.unlocked ? "unlocked" : ""}" title="${b.how}">
        ${b.unlocked ? "🏅" : "🔒"} ${b.name}</span>`)
    .join("");
  const unlocked = badges.filter((b) => b.unlocked);
  if (shownBadges) {
    const fresh = unlocked.filter((b) => !shownBadges.has(b.id));
    if (fresh.length) showToast(`Badge unlocked: ${fresh.map((b) => b.name).join(", ")}!`);
  }
  shownBadges = new Set(unlocked.map((b) => b.id));
}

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

  showBadges(s.badges);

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

// ----- zone map -----

let map, zoneLayer, zoneShapes;
let myZone = null;
let selectedZone = null; // zone shown in the zone card (defaults to your zone)
let zoneStats = {};

function bigNumber(n) {
  return n >= 1e6 ? `${(n / 1e6).toFixed(0)} million` : n.toLocaleString();
}

function showZoneCard() {
  const z = zoneStats[selectedZone || myZone];
  if (!z) return;
  document.getElementById("zone-card").innerHTML = `
    <h3>${z.zone}${z.zone === myZone ? " (your zone)" : ""}</h3>
    <p><b>Green Index ${z.green_index}</b><br>${z.kg_week.toFixed(2)} kg CO2e avoided this week</p>
    <p>🌳 Tree canopy: <b>${z.canopy_pct}%</b></p>
    <p>🌡️ About <b>${z.cooling_c.toFixed(1)} °C</b> cooler air thanks to its trees</p>
    <p>💧 About <b>${bigNumber(z.stormwater_l)} litres</b> of rain caught by the canopy per rainy season</p>
    <p class="hint">All estimated. Canopy % is a team estimate from Oakville's 2006 urban forest study. Cooling: 0.3 °C per 10% canopy (WRI). Rain: 66 L per m² of canopy (USGS).</p>`;
}

// Pale green at 0, deep green at 100.
function indexColour(index) {
  const steps = ["#edf5e9", "#c7e3bd", "#98cc8b", "#5fae5c", "#2f8a3f", "#16632a"];
  return steps[Math.min(steps.length - 1, Math.floor(index / 20))];
}

async function setupMap() {
  map = L.map("map").setView([43.46, -79.70], 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(map);
  zoneShapes = await (await fetch("/data/zones.geojson")).json();
  map.fitBounds(L.geoJSON(zoneShapes).getBounds());

  const legend = L.control({ position: "bottomright" });
  legend.onAdd = () => {
    const div = L.DomUtil.create("div", "legend");
    div.innerHTML = "<b>Green Index</b><br>" +
      [0, 20, 40, 60, 80].map((n) =>
        `<i style="background:${indexColour(n)}"></i>${n}${n === 80 ? "+" : "–" + (n + 19)}`
      ).join("<br>");
    return div;
  };
  legend.addTo(map);
}

async function loadZones() {
  if (!map) return;
  const stats = await api("/api/zones");
  const byName = Object.fromEntries(stats.map((z) => [z.zone, z]));
  zoneStats = byName;
  showZoneCard();
  if (zoneLayer) zoneLayer.remove();
  zoneLayer = L.geoJSON(zoneShapes, {
    style: (f) => {
      const mine = f.properties.name === myZone;
      return {
        fillColor: indexColour(byName[f.properties.name].green_index),
        fillOpacity: 0.7,
        color: mine ? "#0b3d17" : "#ffffff",
        weight: mine ? 4 : 1.5,
      };
    },
    onEachFeature: (f, layer) => {
      const z = byName[f.properties.name];
      layer.bindTooltip(
        `<b>${z.zone}</b>${z.zone === myZone ? " (your zone)" : ""}<br>` +
        `Green Index: ${z.green_index}<br>${z.kg_week.toFixed(2)} kg CO2e avoided this week`,
        { sticky: true }
      );
      layer.on("click", () => {
        selectedZone = f.properties.name;
        showZoneCard();
      });
    },
  }).addTo(map);
}

// ----- weekly zone challenge -----

async function loadChallenge() {
  const c = await api(`/api/challenge/${userId}`);
  const pct = Math.min(100, (c.done / c.goal) * 100);
  document.getElementById("challenge-fill").style.width = `${pct}%`;
  document.getElementById("challenge-text").innerHTML =
    `<b>${c.zone}</b>: ${c.done} of ${c.goal} car-free actions in the last 7 days` +
    (c.done >= c.goal ? " 🎉 Challenge complete!" : "");
  document.getElementById("challenge-race").textContent =
    c.kg_behind_leader > 0
      ? `Your zone is ${c.kg_behind_leader.toFixed(1)} kg CO2e behind ${c.leader} this week.`
      : `Your zone leads Oakville this week with ${c.kg_week.toFixed(1)} kg CO2e avoided!`;
}

// ----- what-if slider -----

async function loadWhatIf() {
  const pct = document.getElementById("whatif-pct").value;
  document.getElementById("whatif-label").textContent = pct;
  const w = await api(`/api/whatif?pct=${pct}`);
  const max = Math.max(w.after_kg, 0.1);
  document.getElementById("whatif-before").style.width = `${(w.before_kg / max) * 100}%`;
  document.getElementById("whatif-after").style.width = `${(w.after_kg / max) * 100}%`;
  document.getElementById("whatif-before-kg").textContent = `${w.before_kg.toFixed(1)} kg`;
  document.getElementById("whatif-after-kg").textContent =
    `${w.after_kg.toFixed(1)} kg (+${w.extra_kg.toFixed(1)})`;
}

// Called on start and after every log.
async function refresh() {
  const users = await api("/api/users");
  myZone = (users.find((u) => u.id === userId) || users[0]).zone;
  loadDashboard();
  loadChallenge();
  loadWhatIf();
  loadZones();
  if (window.update3d) window.update3d(myZone);
}

async function start() {
  await loadUsers();
  setupLogging();
  setupScan();
  document.getElementById("whatif-pct").oninput = loadWhatIf;
  try {
    await setupMap();
  } catch (err) {
    document.getElementById("map").textContent = "Map could not load (no internet?): " + err.message;
  }
  refresh();
}

start();
