const STORAGE_KEY = "game-dev-log-v2";
const priorityRank = { critical: 4, high: 3, medium: 2, low: 1 };

const state = load();

const taskForm = byId("task-form");
const bugForm = byId("bug-form");
const blockerForm = byId("blocker-form");
const sessionForm = byId("session-form");
const changelogForm = byId("changelog-form");
const taskList = byId("task-list");
const bugList = byId("bug-list");
const blockerList = byId("blocker-list");
const sessionList = byId("session-list");
const changelogList = byId("changelog-list");
const stats = byId("stats");

taskForm.addEventListener("submit", addTask);
bugForm.addEventListener("submit", addBug);
blockerForm.addEventListener("submit", addBlocker);
sessionForm.addEventListener("submit", addSession);
changelogForm.addEventListener("submit", addChangelog);
byId("search-input").addEventListener("input", render);
byId("filter-status").addEventListener("change", render);
byId("sort-items").addEventListener("change", render);
byId("export-btn").addEventListener("click", exportJson);
byId("import-input").addEventListener("change", importJson);
byId("clear-btn").addEventListener("click", clearAll);

render();

function addTask(e) {
  e.preventDefault();
  const task = {
    id: crypto.randomUUID(),
    title: byId("task-title").value.trim(),
    area: byId("task-area").value.trim(),
    tags: byId("task-tags").value.trim().split(",").map((x) => x.trim()).filter(Boolean),
    status: byId("task-status").value,
    priority: byId("task-priority").value,
    estimate: Number(byId("task-estimate").value) || 0,
    dueDate: byId("task-due").value,
    notes: byId("task-notes").value.trim(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  if (!task.title) return;
  state.tasks.unshift(task);
  taskForm.reset();
  persistRender();
}
function addBug(e) {
  e.preventDefault();
  const title = byId("bug-title").value.trim();
  if (!title) return;
  state.bugs.unshift({ id: crypto.randomUUID(), title, severity: byId("bug-severity").value, open: true, createdAt: new Date().toISOString() });
  bugForm.reset();
  persistRender();
}
function addBlocker(e) {
  e.preventDefault();
  const text = byId("blocker-input").value.trim();
  if (!text) return;
  state.blockers.unshift({ id: crypto.randomUUID(), text, createdAt: new Date().toISOString() });
  blockerForm.reset();
  persistRender();
}
function addSession(e) {
  e.preventDefault();
  const focus = byId("session-focus").value.trim();
  if (!focus) return;
  state.sessions.unshift({ id: crypto.randomUUID(), focus, hours: Number(byId("session-hours").value) || 0, output: byId("session-output").value.trim(), date: new Date().toISOString() });
  sessionForm.reset();
  persistRender();
}
function addChangelog(e) {
  e.preventDefault();
  const entry = byId("changelog-entry").value.trim();
  if (!entry) return;
  state.changelog.unshift({ id: crypto.randomUUID(), version: byId("changelog-version").value.trim() || "Unversioned", entry, date: new Date().toISOString() });
  changelogForm.reset();
  persistRender();
}
function persistRender() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); render(); }

function render() {
  renderStats();
  renderTasks();
  bugList.innerHTML = state.bugs.map((b) => `<li><span class="badge ${b.severity}">${b.severity}</span> ${esc(b.title)} (${b.open ? "Open" : "Closed"}) <button onclick="toggleBug('${b.id}')">toggle</button> <button onclick="removeById('bugs','${b.id}')">remove</button></li>`).join("");
  blockerList.innerHTML = state.blockers.map((b) => `<li>${esc(b.text)} <button onclick="removeById('blockers','${b.id}')">remove</button></li>`).join("");
  sessionList.innerHTML = state.sessions.map((s) => `<li><b>${esc(s.focus)}</b> - ${s.hours}h - ${shortDate(s.date)}<br>${esc(s.output || "No output notes")}</li>`).join("");
  changelogList.innerHTML = state.changelog.map((c) => `<li><b>${esc(c.version)}</b> - ${shortDate(c.date)}<br>${esc(c.entry)}</li>`).join("");
}

function renderStats() {
  const done = state.tasks.filter((t) => t.status === "done").length;
  const inProgress = state.tasks.filter((t) => t.status === "in-progress").length;
  const blocked = state.tasks.filter((t) => t.status === "blocked").length;
  const openBugs = state.bugs.filter((b) => b.open).length;
  const totalHours = state.sessions.reduce((sum, s) => sum + (s.hours || 0), 0);
  stats.innerHTML = [
    stat("Tasks", state.tasks.length),
    stat("Done", done),
    stat("In Progress", inProgress),
    stat("Blocked", blocked),
    stat("Open Bugs", openBugs),
    stat("Blockers", state.blockers.length),
    stat("Sessions", state.sessions.length),
    stat("Hours Logged", totalHours.toFixed(2)),
  ].join("");
}

function renderTasks() {
  const q = byId("search-input").value.trim().toLowerCase();
  const statusFilter = byId("filter-status").value;
  const sortMode = byId("sort-items").value;

  let tasks = state.tasks.filter((t) => {
    const searchable = [t.title, t.area, t.tags.join(" "), t.notes].join(" ").toLowerCase();
    const matchesQ = !q || searchable.includes(q);
    const matchesStatus = statusFilter === "all" || t.status === statusFilter;
    return matchesQ && matchesStatus;
  });

  tasks.sort((a, b) => {
    if (sortMode === "oldest") return new Date(a.createdAt) - new Date(b.createdAt);
    if (sortMode === "priority") return priorityRank[b.priority] - priorityRank[a.priority];
    if (sortMode === "due") return (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31");
    return new Date(b.createdAt) - new Date(a.createdAt);
  });

  taskList.innerHTML = tasks.map((t) => `
    <article class="item">
      <div class="row">
        <strong>${esc(t.title)}</strong>
        <span>
          <span class="badge ${t.status}">${labelStatus(t.status)}</span>
          <span class="badge ${t.priority}">${t.priority}</span>
        </span>
      </div>
      <div class="meta">Area: ${esc(t.area || "General")} • Est: ${t.estimate || 0}h • Due: ${t.dueDate || "N/A"}</div>
      <div class="meta">Tags: ${t.tags.length ? esc(t.tags.join(", ")) : "None"}</div>
      ${t.notes ? `<p>${esc(t.notes)}</p>` : ""}
      <div class="item-actions">
        <button onclick="cycleTaskStatus('${t.id}')">Cycle Status</button>
        <button onclick="removeById('tasks','${t.id}')">Delete</button>
      </div>
    </article>
  `).join("");
}

function cycleTaskStatus(id) {
  const order = ["todo", "in-progress", "blocked", "done"];
  const task = state.tasks.find((t) => t.id === id);
  if (!task) return;
  task.status = order[(order.indexOf(task.status) + 1) % order.length];
  task.updatedAt = new Date().toISOString();
  persistRender();
}
function toggleBug(id) {
  const bug = state.bugs.find((b) => b.id === id);
  if (!bug) return;
  bug.open = !bug.open;
  persistRender();
}
function removeById(key, id) { state[key] = state[key].filter((x) => x.id !== id); persistRender(); }

function exportJson() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `game-dev-log-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function importJson(event) {
  const [file] = event.target.files;
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(String(reader.result));
      state.tasks = Array.isArray(data.tasks) ? data.tasks : [];
      state.bugs = Array.isArray(data.bugs) ? data.bugs : [];
      state.blockers = Array.isArray(data.blockers) ? data.blockers : [];
      state.sessions = Array.isArray(data.sessions) ? data.sessions : [];
      state.changelog = Array.isArray(data.changelog) ? data.changelog : [];
      persistRender();
    } catch { alert("Invalid JSON file."); }
  };
  reader.readAsText(file);
}

function clearAll() {
  if (!confirm("Clear all dev log data? This cannot be undone.")) return;
  state.tasks = []; state.bugs = []; state.blockers = []; state.sessions = []; state.changelog = [];
  persistRender();
}

function load() {
  const fallback = { tasks: [], bugs: [], blockers: [], sessions: [], changelog: [] };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const data = JSON.parse(raw);
    return {
      tasks: Array.isArray(data.tasks) ? data.tasks : [],
      bugs: Array.isArray(data.bugs) ? data.bugs : [],
      blockers: Array.isArray(data.blockers) ? data.blockers : [],
      sessions: Array.isArray(data.sessions) ? data.sessions : [],
      changelog: Array.isArray(data.changelog) ? data.changelog : [],
    };
  } catch { return fallback; }
}

function byId(id) { return document.getElementById(id); }
function esc(v) { return String(v).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;"); }
function shortDate(date) { return new Date(date).toLocaleString(); }
function labelStatus(s) { return s === "in-progress" ? "In Progress" : s[0].toUpperCase() + s.slice(1); }
function stat(label, value) { return `<div class="stat"><span>${label}</span><b>${value}</b></div>`; }

window.cycleTaskStatus = cycleTaskStatus;
window.removeById = removeById;
window.toggleBug = toggleBug;
