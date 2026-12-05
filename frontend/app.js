// CanopyQuest mobile app: talks to the Flask API on the same server.
// Pages: Home, Map, Team, Profile (bottom tabs), plus a top bar on every page.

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
let users = []; // public user list: id, name, zone, status, avatar

// Names and statuses are typed by users, so escape them before putting them in HTML.
function esc(text) {
  return String(text ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// A round avatar: the user's picture, or the first letter of their name.
function setAvatar(el, user) {
  el.style.backgroundImage = user.avatar ? `url("${user.avatar}")` : "";
  el.textContent = user.avatar ? "" : (user.name || "?")[0].toUpperCase();
}
function avatarHtml(user) {
  return user.avatar
    ? `<span class="avatar tiny" style="background-image:url('${esc(user.avatar)}')"></span>`
    : `<span class="avatar tiny">${esc((user.name || "?")[0].toUpperCase())}</span>`;
}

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
  users = await api("/api/users");
  const select = document.getElementById("user-select");
  select.innerHTML = users
    .map((u) => `<option value="${u.id}">${esc(u.name)} (${esc(u.zone)})</option>`)
    .join("");
  if (!users.some((u) => u.id === userId)) userId = users[0].id;
  select.value = userId;
  select.onchange = () => {
    userId = Number(select.value);
    shownBadges = null;
    localStorage.setItem("userId", userId);
    refresh();
  };
  const me = users.find((u) => u.id === userId);
  document.getElementById("top-name").textContent = me.name;
  setAvatar(document.getElementById("top-avatar"), me);
}

// ----- tabs -----

const TABS = ["home", "map", "team", "profile"];

function showTab() {
  const tab = TABS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "home";
  document.querySelectorAll(".page").forEach((p) => (p.hidden = p.dataset.page !== tab));
  document.querySelectorAll(".tabbar a").forEach((a) => a.classList.toggle("active", a.dataset.tab === tab));
  window.scrollTo(0, 0);
  if (tab === "map") {
    // The map and 3D view were sized while hidden: let them measure again now they show.
    setTimeout(() => {
      if (map) {
        map.invalidateSize();
        if (!mapFitted && zoneShapes) map.fitBounds(L.geoJSON(zoneShapes).getBounds()); // first look: frame the GTA
        mapFitted = true;
      }
      window.dispatchEvent(new Event("resize"));
    }, 0);
  }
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
  document.getElementById("top-streak").textContent = s.streak;
  document.getElementById("top-level").textContent = s.level;
  showSummary(s);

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
let mapFitted = false; // the map can only frame the GTA once its tab is visible
let myZone = null;
let selectedZone = null; // zone shown in the zone card (defaults to your zone)
let zoneStats = {};

function bigNumber(n) {
  return n >= 1e6 ? `${(n / 1e6).toFixed(0)} million` : n.toLocaleString();
}

let greenYear = null; // StatCan year shown on the map (defaults to the latest)

function showZoneCard() {
  const z = zoneStats[selectedZone || myZone];
  if (!z) return;
  const years = Object.keys(z.green_pct_by_year);
  document.getElementById("zone-card").innerHTML = `
    <h3>${esc(z.zone)}${z.zone === myZone ? " (your zone)" : ""}</h3>
    <p>🌳 <b>${z.green_pct_by_year[greenYear]}% green</b> land in ${greenYear}, average NDVI ${z.ndvi.toFixed(2)} (${z.greenness_year})</p>
    <p class="trend">${years.map((y) => `${y}: ${z.green_pct_by_year[y]}%`).join(" · ")}</p>
    <p><b>Green Index ${z.green_index}</b><br>${z.kg_week.toFixed(2)} kg CO2e avoided this week by CanopyQuest users</p>
    <p>🌡️ Up to about <b>${z.cooling_c.toFixed(1)} °C</b> cooler air from its green cover</p>
    <p>💧 Up to about <b>${bigNumber(z.stormwater_l)} litres</b> of rain caught per rainy season</p>
    <p class="hint">Greenness: Statistics Canada, Table 38-10-0149-01, for the ${esc(z.population_centre)} population centre
      (share of land with summer NDVI of 0.5 or more, from MODIS satellite images). Cities in the same population centre share one value.
      Cooling (0.3 °C per 10% canopy, WRI) and rain (66 L per m² of canopy, USGS) are tree-canopy factors applied to all green land, so they run high.</p>`;
}

// % of land classed green, in 10-point bands: pale under 40%, deep green at 80% and up.
function greenColour(pct) {
  const steps = ["#edf5e9", "#c7e3bd", "#98cc8b", "#5fae5c", "#2f8a3f", "#16632a"];
  return steps[Math.max(0, Math.min(steps.length - 1, Math.floor((pct - 30) / 10)))];
}
window.greenColour = greenColour; // used by zone3d.js

async function setupMap() {
  map = L.map("map").setView([43.65, -79.55], 9);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18,
    attribution: "&copy; OpenStreetMap contributors",
  }).addTo(map);
  zoneShapes = await (await fetch("/data/zones.geojson")).json();
  map.fitBounds(L.geoJSON(zoneShapes).getBounds());

  const legend = L.control({ position: "bottomright" });
  legend.onAdd = () => {
    const div = L.DomUtil.create("div", "legend");
    div.innerHTML = "<b>% green land</b><br>" +
      [30, 40, 50, 60, 70, 80].map((n) =>
        `<i style="background:${greenColour(n)}"></i>${n === 30 ? "under 40" : n === 80 ? "80+" : `${n}–${n + 9}`}`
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
  const yearSelect = document.getElementById("green-year");
  if (!greenYear) {
    const years = Object.keys(stats[0].green_pct_by_year);
    greenYear = years[years.length - 1];
    yearSelect.innerHTML = years.map((y) => `<option>${y}</option>`).join("");
    yearSelect.value = greenYear;
    yearSelect.onchange = () => { greenYear = yearSelect.value; loadZones(); };
  }
  showZoneCard();
  if (zoneLayer) zoneLayer.remove();
  zoneLayer = L.geoJSON(zoneShapes, {
    style: (f) => {
      const mine = f.properties.name === myZone;
      return {
        fillColor: greenColour(byName[f.properties.name].green_pct_by_year[greenYear]),
        fillOpacity: 0.7,
        color: mine ? "#0b3d17" : "#ffffff",
        weight: mine ? 4 : 1.5,
      };
    },
    onEachFeature: (f, layer) => {
      const z = byName[f.properties.name];
      layer.bindTooltip(
        `<b>${esc(z.zone)}</b>${z.zone === myZone ? " (your zone)" : ""}<br>` +
        `${z.green_pct_by_year[greenYear]}% green land (${greenYear})<br>Green Index ${z.green_index}: ${z.kg_week.toFixed(2)} kg CO2e this week`,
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
      : `Your zone leads the GTA this week with ${c.kg_week.toFixed(1)} kg CO2e avoided!`;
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

// ----- recent activity (Home) -----

async function loadRecent() {
  const rows = await api(`/api/actions/${userId}`);
  document.getElementById("recent").innerHTML = rows.length
    ? rows.map((r) => {
        const m = MODES[r.action];
        const what = m.trip ? `${m.label}, ${r.km} km` : m.label;
        return `<li><span class="emoji">${m.emoji}</span>
          <span class="grow">${what}<small>${r.day}</small></span>
          <span class="num">${r.kg_avoided.toFixed(2)} kg</span></li>`;
      }).join("")
    : `<li class="empty">Nothing logged yet. Tap a mode above.</li>`;
}

// ----- leaderboard (Team) -----

let board = "zones";

async function loadLeaderboard() {
  const data = await api("/api/leaderboard");
  const list = document.getElementById("leaderboard");
  if (board === "zones") {
    list.innerHTML = data.zones.map((z) => `
      <li class="${z.zone === myZone ? "me" : ""}">
        <span class="grow">${esc(z.zone)}<small>Green Index ${z.green_index}</small></span>
        <span class="num">${z.kg_week.toFixed(1)} kg</span></li>`).join("");
  } else {
    const byId = Object.fromEntries(users.map((u) => [u.id, u]));
    list.innerHTML = data.users.map((u) => `
      <li class="${u.id === userId ? "me" : ""}">${avatarHtml(byId[u.id] || u)}
        <span class="grow">${esc(u.name)}<small>${esc(u.zone)}</small></span>
        <span class="num">${u.kg_week.toFixed(1)} kg</span></li>`).join("");
  }
}

function setupLeaderboard() {
  document.querySelectorAll("[data-board]").forEach((btn) => {
    btn.onclick = () => {
      board = btn.dataset.board;
      document.querySelectorAll("[data-board]").forEach((b) => b.classList.toggle("active", b === btn));
      loadLeaderboard();
    };
  });
}

// ----- profile -----

function showSummary(s) {
  document.getElementById("profile-summary").innerHTML =
    `Level <b>${s.level}</b> · <b>${s.streak}</b>-day car-free streak · ` +
    `<b>${s.kg_avoided.toFixed(2)} kg</b> CO2e avoided (estimated) over <b>${s.actions}</b> actions.`;
}

async function loadProfile() {
  const p = await api(`/api/profile/${userId}`);
  setAvatar(document.getElementById("profile-avatar"), p);
  document.getElementById("profile-name").textContent = p.name;
  document.getElementById("profile-status").textContent = p.status;
  document.getElementById("profile-zone").textContent = p.zone;
  const form = document.getElementById("profile-form");
  for (const field of ["name", "zone", "status", "email", "phone"]) form.elements[field].value = p[field];
}

async function saveProfile(changes) {
  const result = document.getElementById("profile-result");
  try {
    await api(`/api/profile/${userId}`, { method: "PUT", body: JSON.stringify(changes) });
    result.className = "result";
    result.textContent = "Saved.";
    await loadUsers(); // name, zone or picture may have changed
    refresh();
  } catch (err) {
    result.className = "result error";
    result.textContent = err.message;
  }
}

// Shrink a photo to a 128 px square JPEG so it fits in the database.
function shrinkPhoto(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const size = 128;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const side = Math.min(img.width, img.height); // crop the centre square
      canvas.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(img.src);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => reject(new Error("Could not read that picture"));
    img.src = URL.createObjectURL(file);
  });
}

async function setupProfile() {
  const { zones } = await api("/api/meta");
  const form = document.getElementById("profile-form");
  form.elements.zone.innerHTML = zones.map((z) => `<option>${esc(z)}</option>`).join("");
  form.onsubmit = (e) => {
    e.preventDefault();
    const changes = {};
    for (const field of ["name", "zone", "status", "email", "phone"]) changes[field] = form.elements[field].value;
    saveProfile(changes);
  };
  document.getElementById("avatar-file").onchange = async (e) => {
    if (!e.target.files[0]) return;
    try {
      saveProfile({ avatar: await shrinkPhoto(e.target.files[0]) });
    } catch (err) {
      document.getElementById("profile-result").textContent = err.message;
    }
    e.target.value = "";
  };
  document.getElementById("friend-add").onclick = async () => {
    const friendId = Number(document.getElementById("friend-add-select").value);
    if (!friendId) return;
    await api(`/api/friends/${userId}`, { method: "POST", body: JSON.stringify({ friend_id: friendId }) });
    loadFriends();
  };
}

async function loadFriends() {
  const friends = await api(`/api/friends/${userId}`);
  const list = document.getElementById("friends");
  list.innerHTML = friends.length
    ? friends.map((f) => `<li>${avatarHtml(f)}
        <span class="grow">${esc(f.name)}<small>${esc(f.status || f.zone)}</small></span>
        <span class="num">🔥${f.streak} ⭐${f.level}</span>
        <button type="button" data-remove="${f.id}" aria-label="Remove ${esc(f.name)}">Remove</button></li>`).join("")
    : `<li class="empty">No friends yet. Add someone below.</li>`;
  list.querySelectorAll("[data-remove]").forEach((btn) => {
    btn.onclick = async () => {
      await api(`/api/friends/${userId}/${btn.dataset.remove}`, { method: "DELETE" });
      loadFriends();
    };
  });
  const friendIds = new Set(friends.map((f) => f.id));
  const others = users.filter((u) => u.id !== userId && !friendIds.has(u.id));
  document.getElementById("friend-add-select").innerHTML = others.length
    ? others.map((u) => `<option value="${u.id}">${esc(u.name)}</option>`).join("")
    : `<option value="">Everyone is already your friend</option>`;
}

// Called on start and after every log.
async function refresh() {
  myZone = (users.find((u) => u.id === userId) || users[0]).zone;
  document.getElementById("top-date").textContent =
    new Date().toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" }) + " · last 7 days";
  loadDashboard();
  loadRecent();
  loadLeaderboard();
  loadProfile();
  loadFriends();
  loadChallenge();
  loadWhatIf();
  loadZones();
  if (window.update3d) window.update3d(myZone);
}

async function start() {
  await loadUsers();
  window.addEventListener("hashchange", showTab);
  showTab();
  setupLogging();
  setupScan();
  setupLeaderboard();
  await setupProfile();
  document.getElementById("whatif-pct").oninput = loadWhatIf;
  try {
    await setupMap();
  } catch (err) {
    document.getElementById("map").textContent = "Map could not load (no internet?): " + err.message;
  }
  refresh();
}

start();
