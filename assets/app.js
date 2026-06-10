/* ============================================================
 * MonadicSharp Lab — UI
 * Railway visualizer + lesson runner. No frameworks, no build
 * step: open index.html and it works. Deployable as-is on
 * GitHub Pages.
 * ============================================================ */

"use strict";

/* ============ RAILWAY VISUALIZER ============ */

const PIPELINE = [
  { id: "validate",  name: "ValidateInput",    ico: "🧪", cost: "pure · ~0 cost",  err: "Email format is invalid" },
  { id: "parse",     name: "ParseOrder",       ico: "📦", cost: "pure · ~0 cost",  err: "Order payload malformed" },
  { id: "inventory", name: "CheckInventory",   ico: "💾", cost: "DB query",        err: "SKU-42 out of stock" },
  { id: "payment",   name: "ChargePayment",    ico: "💳", cost: "external API",    err: "Card declined" },
  { id: "notify",    name: "SendConfirmation", ico: "✉️", cost: "email service",   err: "SMTP unreachable" }
];

const failFlags = new Set(); // step ids the user marked as failing
let running = false;

const $ = sel => document.querySelector(sel);
const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html !== undefined) n.innerHTML = html;
  return n;
};

function buildRailway() {
  const track = $("#track");
  track.innerHTML = "";
  PIPELINE.forEach(step => {
    const s = el("div", "step");
    s.dataset.id = step.id;
    if (failFlags.has(step.id)) s.classList.add("will-fail");
    s.innerHTML = `
      <div class="rail"><span class="fill"></span></div>
      <div class="node" title="Click to toggle success / failure">
        <span class="ico">${step.ico}</span>
        <span class="mode">${failFlags.has(step.id) ? "FAILS" : "OK"}</span>
      </div>
      <div class="name">${step.name}</div>
      <div class="cost">${step.cost}</div>`;
    s.querySelector(".node").addEventListener("click", () => {
      if (running) return;
      failFlags.has(step.id) ? failFlags.delete(step.id) : failFlags.add(step.id);
      buildRailway();
      renderCode(-1, null);
      $("#vizResult").innerHTML = `<span class="dim">// click ▶ Run pipeline</span>`;
      $("#vizStats").innerHTML = "";
    });
    track.appendChild(s);
  });
}

function renderCode(activeIdx, failed) {
  const lines = [
    `<span class="kw">var</span> result = <span class="me">ValidateInput</span>(request)`,
    `    .<span class="me">Bind</span>(<span class="me">ParseOrder</span>)`,
    `    .<span class="me">Bind</span>(<span class="me">CheckInventory</span>)   <span class="cm">// DB</span>`,
    `    .<span class="me">Bind</span>(<span class="me">ChargePayment</span>)    <span class="cm">// API</span>`,
    `    .<span class="me">Bind</span>(<span class="me">SendConfirmation</span>); <span class="cm">// email</span>`
  ];
  const matchLines = [
    ``,
    `result.<span class="me">Match</span>(`,
    `    onSuccess: order => <span class="ty">Ok</span>(order),`,
    `    onFailure: error => <span class="ty">Problem</span>(error.Message));`
  ];
  const failIdx = failed === null ? -1 : failed;
  $("#vizCode").innerHTML =
    lines.map((l, i) => {
      let cls = "cl";
      if (failIdx >= 0 && i > failIdx) cls += " dimmed";
      if (i === activeIdx) cls += failIdx === i ? " active-bad" : " active-ok";
      return `<span class="${cls}">${l}</span>`;
    }).join("") +
    matchLines.map(l => `<span class="cl">${l}</span>`).join("");
}

async function runPipeline() {
  if (running) return;
  running = true;
  const { Result } = MS;
  const out = $("#vizResult");
  const steps = [...document.querySelectorAll(".step")];
  steps.forEach(s => s.classList.remove("passed", "failed", "skipped"));
  steps.forEach(s => { const f = s.querySelector(".fill"); f.style.width = "0"; f.classList.remove("bad"); });
  out.innerHTML = "";
  $("#vizStats").innerHTML = "";

  const wait = ms => new Promise(r => setTimeout(r, ms));
  let result = Result.success({ order: "request" });
  let failedAt = -1;
  let executed = 0;

  for (let i = 0; i < PIPELINE.length; i++) {
    const step = PIPELINE[i];
    renderCode(i, failedAt >= 0 ? failedAt : null);

    if (!result.ok) { // short-circuit: Bind skips the step entirely
      steps[i].classList.add("skipped");
      out.appendChild(el("span", "line dim", `⏭  ${step.name} — skipped (0 compute spent)`));
      await wait(260);
      continue;
    }

    executed++;
    await wait(620);
    result = result.bind(v =>
      failFlags.has(step.id) ? Result.failure(MS.Err(step.name, step.err)) : Result.success(v)
    );

    const fill = steps[i].querySelector(".fill");
    if (result.ok) {
      steps[i].classList.add("passed");
      fill.style.width = "100%";
      out.appendChild(el("span", "line ok", `✓  ${step.name} → Success`));
    } else {
      failedAt = i;
      steps[i].classList.add("failed");
      fill.classList.add("bad");
      fill.style.width = "100%";
      out.appendChild(el("span", "line bad", `✗  ${step.name} → Failure("${step.err}")`));
      renderCode(i, i);
    }
  }

  await wait(300);
  out.appendChild(el("span", "line", "&nbsp;"));
  out.appendChild(el("span", `line ${result.ok ? "ok" : "bad"}`,
    `result = ${result.toString().replace(/</g, "&lt;")}`));

  const skipped = PIPELINE.length - executed;
  $("#vizStats").innerHTML = `
    <span class="stat">steps executed <b>${executed}/${PIPELINE.length}</b></span>
    <span class="stat green">compute saved <b>${skipped} step${skipped === 1 ? "" : "s"}</b></span>
    <span class="stat">try/catch blocks needed <b>0</b></span>`;
  running = false;
}

/* ============ LESSONS ============ */

const progress = new Set(); // session-only progress (no storage APIs)

function buildLessonGrid() {
  const grid = $("#lessonGrid");
  grid.innerHTML = "";
  LESSONS.forEach(lesson => {
    const card = el("div", "lesson-card");
    card.innerHTML = `
      ${progress.has(lesson.id) ? '<span class="done-mark">✓</span>' : ""}
      <div class="level">${lesson.level}</div>
      <h3>${lesson.title}</h3>
      <div class="meta">⏱ ${lesson.minutes} min · interactive</div>`;
    card.addEventListener("click", () => openLesson(lesson));
    grid.appendChild(card);
  });
}

function openLesson(lesson) {
  const back = $("#modalBack");
  const correct = lesson.compute(MS); // computed live by the engine
  const shuffled = [...lesson.choices].sort(() => Math.random() - 0.5);
  const correctIdx = shuffled.findIndex(c => c === correct);

  back.innerHTML = "";
  const modal = el("div", "modal");
  modal.innerHTML = `
    <button class="close" aria-label="Close">×</button>
    <div class="level" style="color:var(--brand-2);font-size:.75rem;font-weight:700;text-transform:uppercase;letter-spacing:.08em">${lesson.level}</div>
    <h3>${lesson.title}</h3>
    <p class="intro">${lesson.intro}</p>
    <pre>${escapeHtml(lesson.code)}</pre>
    <p class="q">${lesson.question}</p>
    <div class="choices"></div>
    <div class="takeaway"><strong>Why:</strong> ${lesson.takeaway}</div>
    <p class="engine-note">⚙ The correct answer was computed just now by a JS port of MonadicSharp's
    Result/Option semantics — open <code>assets/engine.js</code> to see how.</p>`;

  const choicesBox = modal.querySelector(".choices");
  shuffled.forEach((choice, idx) => {
    const b = el("button", "choice", escapeHtml(choice));
    b.addEventListener("click", () => {
      [...choicesBox.children].forEach(c => (c.disabled = true));
      if (idx === correctIdx) {
        b.classList.add("correct");
        progress.add(lesson.id);
        buildLessonGrid();
      } else {
        b.classList.add("wrong");
        choicesBox.children[correctIdx]?.classList.add("correct");
      }
      modal.querySelector(".takeaway").classList.add("show");
    });
    choicesBox.appendChild(b);
  });

  modal.querySelector(".close").addEventListener("click", () => back.classList.remove("open"));
  back.addEventListener("click", e => { if (e.target === back) back.classList.remove("open"); });
  back.appendChild(modal);
  back.classList.add("open");
}

function escapeHtml(s) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/* ============ INIT ============ */
document.addEventListener("DOMContentLoaded", () => {
  failFlags.add("inventory"); // default demo: inventory fails → visible short-circuit
  buildRailway();
  renderCode(-1, null);
  buildLessonGrid();
  $("#runBtn").addEventListener("click", runPipeline);
  $("#resetBtn").addEventListener("click", () => {
    if (running) return;
    failFlags.clear();
    buildRailway();
    renderCode(-1, null);
    $("#vizResult").innerHTML = `<span class="dim">// click ▶ Run pipeline</span>`;
    $("#vizStats").innerHTML = "";
  });
  $("#vizResult").innerHTML = `<span class="dim">// click ▶ Run pipeline</span>`;
});
