import { getJSON, md, esc, flashStore } from "./common.js";

const root = document.getElementById("flash");
const params = new URLSearchParams(location.search);
let data, queue, pos, flipped, onlyUnknown;
let chosen = new Set();

init().catch((e) => {
  root.innerHTML = `<div class="card error">Kunne ikke laste kortene: ${esc(e.message)}</div>`;
});

async function init() {
  data = await getJSON("data/flashcards.json");
  const want = params.get("deck");
  chosen = new Set(want ? want.split(",") : data.decks.map((d) => d.topic));
  onlyUnknown = params.get("kun") === "ukjente";
  showPicker();
}

function stats(deck) {
  const st = flashStore.all();
  const known = deck.cards.filter((c) => st[c.id] === "kan").length;
  const practice = deck.cards.filter((c) => st[c.id] === "ovmer").length;
  return { known, practice, n: deck.cards.length };
}

function showPicker() {
  const total = data.decks.reduce((s, d) => s + d.cards.length, 0);
  const st = flashStore.all();
  const knownAll = Object.values(st).filter((v) => v === "kan").length;
  root.innerHTML = `
    <section class="hero">
      <h1>Flashcards</h1>
      <p class="lead">${total} kort med definisjoner og begreper fra forelesningene. Velg forelesninger, snu kortet, og merk om du kan det. Kortene du ikke kan, kommer igjen til slutt.</p>
      <p class="countdown">Du kan <b>${knownAll}</b> av ${total} kort</p>
    </section>
    <div class="card deck-picker">
      <div class="deck-head"><h3>Velg kortstokker</h3>
        <span class="btns"><button class="link-btn" id="all">Alle</button><button class="link-btn" id="none">Ingen</button></span></div>
      <div class="decks">${data.decks
        .map((d) => {
          const s = stats(d);
          return `<label class="deck ${chosen.has(d.topic) ? "on" : ""}"><input type="checkbox" value="${esc(d.topic)}" ${chosen.has(d.topic) ? "checked" : ""}>
            <span class="deck-name">${esc(d.name)}</span>
            <span class="deck-bar"><span style="width:${(100 * s.known) / s.n}%"></span></span>
            <span class="muted small">${s.known}/${s.n} kan${s.practice ? ` · ${s.practice} øv mer` : ""}</span></label>`;
        })
        .join("")}</div>
      <label class="only"><input type="checkbox" id="only" ${onlyUnknown ? "checked" : ""}> Bare kort jeg ikke har merket som «kan»</label>
      <div class="btns"><button class="btn primary" id="start">Start</button><button class="btn small" id="reset">Nullstill status</button></div>
    </div>`;
  root.querySelectorAll(".deck input").forEach(
    (cb) =>
      (cb.onchange = () => {
        cb.checked ? chosen.add(cb.value) : chosen.delete(cb.value);
        cb.closest(".deck").classList.toggle("on", cb.checked);
      })
  );
  root.querySelector("#all").onclick = () => {
    chosen = new Set(data.decks.map((d) => d.topic));
    showPicker();
  };
  root.querySelector("#none").onclick = () => {
    chosen = new Set();
    showPicker();
  };
  root.querySelector("#only").onchange = (e) => (onlyUnknown = e.target.checked);
  root.querySelector("#reset").onclick = () => {
    if (confirm("Nullstille status for alle kort?")) {
      flashStore.clear();
      showPicker();
    }
  };
  root.querySelector("#start").onclick = start;
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function start() {
  const st = flashStore.all();
  const cards = data.decks
    .filter((d) => chosen.has(d.topic))
    .flatMap((d) => d.cards.map((c) => ({ ...c, deck: d.name })))
    .filter((c) => !onlyUnknown || st[c.id] !== "kan");
  if (!cards.length) {
    alert(onlyUnknown ? "Du kan alle kortene i de valgte stokkene. Fjern haken for «bare kort jeg ikke kan» for å repetere." : "Velg minst én kortstokk.");
    return;
  }
  queue = shuffle(cards);
  pos = 0;
  flipped = false;
  showCard();
}

function showCard() {
  if (pos >= queue.length) return done();
  const c = queue[pos];
  const left = queue.length - pos;
  root.innerHTML = `
    <div class="flash-top"><button class="link-btn" id="back">← Kortstokker</button><span class="muted small">${left} kort igjen</span></div>
    <div class="flash-progress"><span style="width:${(100 * pos) / queue.length}%"></span></div>
    <div class="flashcard ${flipped ? "flipped" : ""}" id="card" tabindex="0" role="button" aria-label="Snu kortet">
      <p class="eyebrow">${esc(c.deck)}</p>
      <div class="fc-front prose">${md(c.front)}</div>
      ${flipped ? `<div class="fc-back prose">${md(c.back)}</div>` : `<p class="muted small fc-tap">Tenk gjennom svaret, og trykk for å snu</p>`}
    </div>
    <div class="btns center flash-btns">
      ${
        flipped
          ? `<button class="btn" id="no">Øv mer <kbd>2</kbd></button><button class="btn primary" id="yes">Kan ✓ <kbd>1</kbd></button>`
          : `<button class="btn primary" id="flip">Snu kortet <kbd>␣</kbd></button>`
      }
    </div>`;
  root.querySelector("#back").onclick = showPicker;
  root.querySelector("#card").onclick = flip;
  root.querySelector("#flip")?.addEventListener("click", flip);
  root.querySelector("#yes")?.addEventListener("click", () => mark("kan"));
  root.querySelector("#no")?.addEventListener("click", () => mark("ovmer"));
}

function flip() {
  flipped = !flipped;
  showCard();
}

function mark(v) {
  const c = queue[pos];
  flashStore.set(c.id, v);
  if (v === "ovmer") queue.push(c); // kommer igjen til slutt
  pos++;
  flipped = false;
  showCard();
}

function done() {
  root.innerHTML = `<div class="card start"><h2>Ferdig med runden!</h2>
    <p>Kortene du merket «øv mer», kom igjen til du kunne dem. Status er lagret.</p>
    <div class="btns"><button class="btn primary" id="again">Ny runde</button><a class="btn" href="./#radar-sec">Til studieradaren</a></div></div>`;
  root.querySelector("#again").onclick = showPicker;
}

document.addEventListener("keydown", (e) => {
  if (!queue || pos >= queue.length || !document.getElementById("card")) return;
  if (e.target.closest("input, textarea")) return;
  if (e.key === " " || e.key === "Enter") {
    e.preventDefault();
    flip();
  } else if (flipped && (e.key === "1" || e.key === "ArrowRight")) mark("kan");
  else if (flipped && (e.key === "2" || e.key === "ArrowLeft")) mark("ovmer");
});
