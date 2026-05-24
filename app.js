const STORAGE_KEY = "dev-log-state-v1";

const checklistForm = document.querySelector("#checklist-form");
const checklistNode = document.querySelector("#checklist");
const bugForm = document.querySelector("#bug-form");
const bugList = document.querySelector("#bug-list");
const workForm = document.querySelector("#work-form");
const workList = document.querySelector("#work-list");

const initialState = {
  checklist: [],
  bugs: [],
  needsWork: [],
};

let state = loadState();
render();

checklistForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const title = document.querySelector("#item-title").value.trim();
  const notes = document.querySelector("#item-notes").value.trim();
  const status = document.querySelector("#item-status").value;

  if (!title) return;

  state.checklist.push({
    id: crypto.randomUUID(),
    title,
    notes,
    status,
    createdAt: new Date().toISOString(),
  });

  checklistForm.reset();
  saveAndRender();
});

bugForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector("#bug-input");
  const text = input.value.trim();
  if (!text) return;

  state.bugs.push({ id: crypto.randomUUID(), text });
  input.value = "";
  saveAndRender();
});

workForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const input = document.querySelector("#work-input");
  const text = input.value.trim();
  if (!text) return;

  state.needsWork.push({ id: crypto.randomUUID(), text });
  input.value = "";
  saveAndRender();
});

function saveAndRender() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  render();
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return structuredClone(initialState);

  try {
    const parsed = JSON.parse(raw);
    return {
      checklist: parsed.checklist ?? [],
      bugs: parsed.bugs ?? [],
      needsWork: parsed.needsWork ?? [],
    };
  } catch {
    return structuredClone(initialState);
  }
}

function cycleStatus(id) {
  const order = ["todo", "in-progress", "done"];
  const task = state.checklist.find((item) => item.id === id);
  if (!task) return;

  const nextIndex = (order.indexOf(task.status) + 1) % order.length;
  task.status = order[nextIndex];
  saveAndRender();
}

function removeItem(id, collection) {
  state[collection] = state[collection].filter((item) => item.id !== id);
  saveAndRender();
}

function render() {
  checklistNode.innerHTML = "";
  bugList.innerHTML = "";
  workList.innerHTML = "";

  state.checklist.forEach((item) => {
    const wrapper = document.createElement("article");
    wrapper.className = "item";

    wrapper.innerHTML = `
      <div class="item-head">
        <strong>${escapeHtml(item.title)}</strong>
        <span class="badge ${item.status}">${formatStatus(item.status)}</span>
      </div>
      ${item.notes ? `<small>${escapeHtml(item.notes)}</small>` : ""}
      <div class="item-actions">
        <button data-action="cycle">Change Status</button>
        <button data-action="remove">Delete</button>
      </div>
    `;

    wrapper.querySelector('[data-action="cycle"]').addEventListener("click", () => cycleStatus(item.id));
    wrapper.querySelector('[data-action="remove"]').addEventListener("click", () => removeItem(item.id, "checklist"));

    checklistNode.appendChild(wrapper);
  });

  state.bugs.forEach((bug) => {
    const li = document.createElement("li");
    li.innerHTML = `${escapeHtml(bug.text)} <button data-id="${bug.id}">remove</button>`;
    li.querySelector("button").addEventListener("click", () => removeItem(bug.id, "bugs"));
    bugList.appendChild(li);
  });

  state.needsWork.forEach((entry) => {
    const li = document.createElement("li");
    li.innerHTML = `${escapeHtml(entry.text)} <button data-id="${entry.id}">remove</button>`;
    li.querySelector("button").addEventListener("click", () => removeItem(entry.id, "needsWork"));
    workList.appendChild(li);
  });
}

function formatStatus(status) {
  if (status === "in-progress") return "In Progress";
  if (status === "done") return "Done";
  return "To Do";
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}
