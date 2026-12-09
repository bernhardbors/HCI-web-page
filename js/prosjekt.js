import { projectCard, esc, wordCount } from "./common.js";

const FIELDS = [
  {
    id: "project",
    label: "Prosjekt og domene",
    hint: "Domenet, målapplikasjonen dere evaluerte, og hva dere designet.",
    ph: "e.g. Domain: amateur running clubs. Target app: Strava. We redesigned the club event sign-up flow.",
  },
  {
    id: "users",
    label: "Brukere / målgruppe",
    hint: "Hvem designet dere for? Personas?",
    ph: "e.g. Club members aged 20–45 who run 2–3 times a week; persona 'Ingrid, 34, busy nurse'.",
  },
  {
    id: "requirements",
    label: "Kravinnsamling",
    hint: "Desk research, konkurrentanalyse, intervjuer, spørreskjema, observasjon … Hva fant dere?",
    ph: "e.g. Competitive analysis of 3 apps; 5 semi-structured interviews; found that users miss…",
  },
  {
    id: "design",
    label: "Designmetoder: hva, hvordan, hvorfor",
    hint: "User-centred design, iterativ design, double diamond, conceptual model, personas, scenarios, user stories, brainstorming, skisser …",
    ph: "e.g. User-centred, iterative design (double diamond). We created two personas and user stories, sketched 3 alternatives, chose one in a design workshop… Why: …",
  },
  {
    id: "prototypes",
    label: "Prototyper",
    hint: "Low-fidelity (papir, skisser, wireframes) og high-fidelity (klikkbar Figma). Hvorfor den rekkefølgen?",
    ph: "e.g. Paper sketches → grey-box wireframes → clickable Figma prototype. Why: …",
  },
  {
    id: "evaluation",
    label: "Evalueringsmetoder: hva, hvordan, hvorfor",
    hint: "Heuristic evaluation, cognitive walkthrough, usability testing med think-aloud, SUS, NASA-TLX, intervju, A/B …",
    ph: "e.g. Heuristic evaluation (3 group members, Nielsen's 10 heuristics) of the existing app; then 5 think-aloud usability tests of our Figma prototype with 3 tasks… Why: …",
  },
  {
    id: "findings",
    label: "Funn og endringer",
    hint: "De viktigste problemene dere fant, og hva dere endret i neste iterasjon.",
    ph: "e.g. Users could not find the cancel button (visibility); we moved it and added confirmation feedback.",
  },
];

const WHY = [
  ["Designmetoder", [
    ["User-centred design (UCD)", "keeps real users and their goals, tasks and context in focus in every phase, and involves them early and repeatedly, so we design the right thing instead of building on our own assumptions."],
    ["Iterative design", "each design–prototype–evaluate cycle reveals problems while they are still cheap to fix; requirements and solutions mature together."],
    ["Double Diamond", "separates 'designing the right thing' (discover and define the problem space) from 'designing the thing right' (develop and deliver), with divergent and convergent thinking in each."],
    ["Personas", "a fictional but data-based user profile builds empathy and lets the team check design decisions against a concrete user's goals, skills and pain points."],
    ["Scenarios / user stories", "describe how a user reaches a goal ('As a …, I want …, so that …'), linking requirements to concrete tasks we can later test."],
    ["Conceptual model", "a high-level plan of concepts, their relationships and metaphors, decided before the interface, so the design is coherent and matches users' mental models."],
    ["Competitive analysis / desk research", "a low-cost first step that shows what similar products do well and badly, so we can build on existing conventions."],
  ]],
  ["Prototyper", [
    ["Low-fidelity (paper, sketches)", "fast and cheap, easy to change and throw away; users comment on structure and concepts instead of colours, so it suits early exploration of many alternatives."],
    ["High-fidelity (clickable Figma)", "looks and behaves close to the final product, so it supports realistic usability tests of the flow, wording and visual details before any code is written."],
  ]],
  ["Evalueringsmetoder", [
    ["Heuristic evaluation", "an inspection method without users: 3–5 evaluators check the UI against Nielsen's 10 heuristics; cheap and fast, and 5–6 experts can find up to ~80 % of problems. Limitation: experts are not real users."],
    ["Cognitive walkthrough", "an expert walks through each action of a task and asks the four questions, which shows how easy the system is to learn by exploration for first-time users."],
    ["Usability testing with think-aloud", "real users do realistic tasks while saying what they think, which reveals why they struggle; 5 users find most problems. Limitation: thinking aloud can change behaviour."],
    ["SUS questionnaire", "a standardised 10-item scale that gives a comparable usability score quickly after a test; good for comparing the old and new design."],
    ["NASA-TLX", "measures perceived workload on six dimensions (mental, physical, temporal demand, performance, effort, frustration)."],
    ["Interviews after testing", "explain the numbers: users tell why they preferred a design or what confused them."],
    ["Triangulation", "combining methods (e.g. heuristic evaluation + user tests + SUS) gives a more reliable picture than any single method."],
  ]],
];

const form = document.getElementById("form");
const data = projectCard.get();

form.innerHTML =
  FIELDS.map(
    (f) => `<label class="pfield"><span class="plabel">${esc(f.label)}</span><span class="phint muted small">${esc(f.hint)}</span>
      <textarea name="${f.id}" rows="4" lang="en" placeholder="${esc(f.ph)}">${esc(data[f.id] || "")}</textarea>
      <span class="word-count small" data-for="${f.id}"></span></label>`
  ).join("") +
  `<div class="btns"><span class="saved muted small" id="saved"></span><button type="button" class="btn small" id="clear">Tøm kortet</button></div>`;

const saved = document.getElementById("saved");
let h;
const count = (ta) => {
  form.querySelector(`[data-for="${ta.name}"]`).textContent = ta.value.trim() ? `${wordCount(ta.value)} ord` : "";
};
form.querySelectorAll("textarea").forEach((ta) => {
  count(ta);
  ta.addEventListener("input", () => {
    count(ta);
    clearTimeout(h);
    h = setTimeout(() => {
      const v = {};
      form.querySelectorAll("textarea").forEach((x) => (v[x.name] = x.value));
      projectCard.set(v);
      saved.textContent = "Lagret ✓";
      setTimeout(() => (saved.textContent = ""), 1500);
    }, 300);
  });
});
document.getElementById("clear").onclick = () => {
  if (!confirm("Tømme hele prosjektkortet?")) return;
  projectCard.set({});
  form.querySelectorAll("textarea").forEach((x) => {
    x.value = "";
    count(x);
  });
};

document.getElementById("why").innerHTML = WHY.map(
  ([title, rows]) => `<div class="card why-card"><h3>${esc(title)}</h3><dl>${rows
    .map(([m, w]) => `<dt>${esc(m)}</dt><dd lang="en">${esc(w)}</dd>`)
    .join("")}</dl></div>`
).join("");
