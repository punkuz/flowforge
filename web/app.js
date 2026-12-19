const select = document.getElementById("workflow");
const startBtn = document.getElementById("start");
const currentEl = document.getElementById("current");
const runsEl = document.getElementById("runs");

function badge(status) {
  return `<span class="badge ${status}">${status}</span>`;
}

function renderRun(run) {
  const steps = run.steps
    .map(
      (s) => `
      <div class="step">
        ${badge(s.status)} <strong>${s.name}</strong>
        ${s.output !== undefined ? `<span class="output">=> ${JSON.stringify(s.output)}</span>` : ""}
        ${s.error ? `<span class="output">!! ${s.error}</span>` : ""}
      </div>`
    )
    .join("");
  return `
    <h2>${run.name} ${badge(run.status)} <span class="output">${run.id}</span></h2>
    ${steps}`;
}

async function loadWorkflows() {
  const res = await fetch("/api/workflows");
  const data = await res.json();
  select.innerHTML = data.workflows.map((w) => `<option>${w}</option>`).join("");
}

async function loadRuns() {
  const res = await fetch("/api/runs");
  const data = await res.json();
  runsEl.innerHTML =
    `<h2>Runs</h2>` +
    data.runs
      .map(
        (r) =>
          `<div class="run-row" data-id="${r.id}">${badge(r.status)} ${r.name} <span class="output">${r.id}</span></div>`
      )
      .join("");
  for (const row of runsEl.querySelectorAll(".run-row")) {
    row.addEventListener("click", async () => {
      const res2 = await fetch(`/api/runs/${row.dataset.id}`);
      currentEl.innerHTML = renderRun(await res2.json());
    });
  }
}

startBtn.addEventListener("click", async () => {
  const name = select.value;
  startBtn.disabled = true;
  try {
    const res = await fetch(`/api/runs?name=${encodeURIComponent(name)}`, {
      method: "POST",
    });
    const run = await res.json();
    currentEl.innerHTML = renderRun(run);
    await loadRuns();
  } finally {
    startBtn.disabled = false;
  }
});

await loadWorkflows();
await loadRuns();
