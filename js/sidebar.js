// Sidebar med oversikt over hele nettsiden. Brukes på forsiden, flashcards og prosjektkort.
import { getJSON, esc, store, pct, EXAM_DATE } from "./common.js";

const side = document.getElementById("site-side");
const onHome = document.body.dataset.page === "home";
const page = document.body.dataset.page || "";

const SECTIONS = [
  ["prove-sec", "Prøveeksamener"],
  ["tidligere-sec", "Tidligere eksamener"],
  ["temasett-sec", "Temasett"],
  ["runs-sec", "Mine forsøk"],
  ["radar-sec", "Studieradar"],
  ["om", "Om eksamen"],
];

const TOOLS = [
  ["manual.html", "manual", "Manual", "Hele pensum"],
  ["flashcards.html", "flashcards", "Flashcards", "Begreper og definisjoner"],
  ["prosjekt.html", "prosjekt", "Prosjektkort", "Til de åpne oppgavene"],
];

if (side) init().catch(() => {});

async function init() {
  const index = await getJSON("data/exams/index.json").catch(() => []);
  const runs = store.runs();
  const href = (id) => (onHome ? `#${id}` : `./#${id}`);

  const bestOf = (id) => {
    const rs = runs.filter((r) => r.examId === id);
    if (!rs.length) return "";
    const b = Math.max(
      ...rs.map((r) => {
        const t = Object.values(r.tasks);
        return pct(t.reduce((s, x) => s + x.score, 0), t.reduce((s, x) => s + x.max, 0));
      })
    );
    return `<span class="ss-score" title="Beste resultat">${Math.round(b)} %</span>`;
  };

  const group = (kind, title, open) => {
    const items = index.filter((e) => e.kind === kind);
    if (!items.length) return "";
    return `<details class="ss-group" ${open ? "open" : ""}>
      <summary>${esc(title)} <span class="ss-count">${items.length}</span></summary>
      <ul>${items
        .map((e) => `<li><a href="eksamen.html?id=${e.id}&modus=ovelse"><span>${esc(e.short || e.title)}</span>${bestOf(e.id)}</a></li>`)
        .join("")}</ul>
    </details>`;
  };

  side.innerHTML = `
    <div class="ss-inner">
      <p class="ss-count-down" id="ss-countdown"></p>

      <p class="ss-label">Forsiden</p>
      <ul class="ss-links ss-sections">
        ${SECTIONS.map(([id, t]) => `<li><a href="${href(id)}" data-sec="${id}">${t}</a></li>`).join("")}
      </ul>

      <p class="ss-label">Verktøy</p>
      <ul class="ss-links">
        ${TOOLS.map(
          ([url, key, t, sub]) =>
            `<li><a href="${url}" class="${page === key ? "cur" : ""}"><b>${t}</b><small>${sub}</small></a></li>`
        ).join("")}
      </ul>

      <p class="ss-label">Øv direkte</p>
      ${group("prove", "Prøveeksamener", true)}
      ${group("tidligere", "Tidligere eksamener", false)}
      ${group("temasett", "Temasett", false)}
    </div>`;

  countdown();
  if (onHome) scrollSpy();
}

function countdown() {
  const el = document.getElementById("ss-countdown");
  if (!el) return;
  const ms = EXAM_DATE - Date.now();
  if (ms <= 0) {
    el.textContent = "Lykke til på eksamen!";
    return;
  }
  const d = Math.floor(ms / 86400000);
  el.innerHTML = `Eksamen 16.12 kl. 15 · <b>${d} ${d === 1 ? "dag" : "dager"}</b> igjen`;
}

// Marker seksjonen du leser på forsiden
function scrollSpy() {
  const links = [...side.querySelectorAll("[data-sec]")];
  const secs = links.map((a) => document.getElementById(a.dataset.sec)).filter(Boolean);
  if (!secs.length || !("IntersectionObserver" in window)) return;
  const visible = new Map();
  const obs = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => visible.set(e.target.id, e.isIntersecting));
      const cur = secs.find((s) => visible.get(s.id));
      links.forEach((a) => a.classList.toggle("cur", !!cur && a.dataset.sec === cur.id));
    },
    { rootMargin: "-80px 0px -55% 0px" }
  );
  secs.forEach((s) => obs.observe(s));
}
