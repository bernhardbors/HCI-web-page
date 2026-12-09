"""Bygger data/exams/*.json, data/exams/index.json, data/manual.json og data/flashcards.json
fra content/ og validerer innholdet.

Kjør: python3 tools/build.py
"""
import json
import random
import re
import sys
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "content"
OUT = ROOT / "data" / "exams"
OUT.mkdir(parents=True, exist_ok=True)

TOPIC_LIST = json.loads((ROOT / "data" / "topics.json").read_text())
TOPICS = {t["id"] for t in TOPIC_LIST}
KIND_LABEL = {"tidligere": "Tidligere eksamen", "prove": "Prøveeksamen", "temasett": "Temasett"}
KIND_ORDER = {"prove": 0, "tidligere": 1, "temasett": 2}

errors = []
warnings = []


def err(where, msg):
    errors.append(f"{where}: {msg}")


def check_text(where, s):
    if s is None:
        return
    for m in re.finditer(r"!\[[^\]]*\]\(([^)]+)\)", s):
        if not (ROOT / m.group(1)).exists():
            err(where, f"bildet finnes ikke: {m.group(1)}")
    if s.count("\n:::") and s.count(":::") % 2:
        err(where, "uavsluttet callout (:::)")


def load_sets():
    files = [f for f in sorted(SRC.glob("*.yaml")) if f.name != "flashcards.yaml"] + sorted((SRC / "tema").glob("*.yaml"))
    return [(f, yaml.safe_load(f.read_text())) for f in files]


index = []
exam_tasks = {}
built = {}
for path, d in load_sets():
    eid = d["id"]
    where = str(path.relative_to(SRC))
    if path.stem != eid:
        err(where, f"id ({eid}) skal være lik filnavnet")
    kind = d.get("kind")
    if kind not in KIND_LABEL:
        err(where, f"ukjent kind {kind}")
    if kind == "temasett" and d.get("topic") and d["topic"] not in TOPICS:
        err(where, f"ukjent topic {d['topic']}")
    d["kindLabel"] = KIND_LABEL.get(kind, "")
    d.setdefault("duration_min", 180)
    check_text(where + " note", d.get("note"))
    ids = set()
    n_auto = 0
    for s in d["sections"]:
        check_text(f"{where} {s['title']} intro", s.get("intro"))
        for t in s["tasks"]:
            n_auto += 1
            # Standardverdier for prøveeksamener og temasett
            t.setdefault("type", "flervalg")
            t.setdefault("points", 1 if t["type"] == "flervalg" else 3)
            if not t.get("topics") and d.get("topic"):
                t["topics"] = [d["topic"]]
            t.setdefault("id", str(n_auto))
            tid = str(t["id"])
            t["id"] = tid
            w = f"{where} oppg {tid}"
            if tid in ids:
                err(w, "duplikat id")
            ids.add(tid)
            if t.get("type") not in ("langsvar", "flervalg"):
                err(w, "type må være langsvar eller flervalg")
            if not isinstance(t.get("points"), (int, float)) or t["points"] <= 0:
                err(w, "mangler poeng")
            for tp in t.get("topics", []):
                if tp not in TOPICS:
                    err(w, f"ukjent tema {tp}")
            if not t.get("topics"):
                err(w, "mangler topics")
            check_text(w + " prompt", t.get("prompt"))
            check_text(w + " solution", t.get("solution"))
            if t["type"] == "flervalg":
                opts = t.get("options") or []
                if len(opts) < 2:
                    err(w, "flervalg trenger minst 2 alternativ")
                n_ok = sum(1 for o in opts if o.get("correct"))
                if not n_ok:
                    err(w, "ingen riktige alternativ")
                if "single" not in t:
                    t["single"] = n_ok == 1
                if t["single"] and n_ok != 1:
                    err(w, "enkeltvalg må ha nøyaktig ett riktig alternativ")
                # Stokk alternativene deterministisk i egne sett, så riktig svar ikke alltid står på samme plass
                if kind in ("prove", "temasett") and not t.get("fixed"):
                    random.Random(f"{eid}:{tid}").shuffle(opts)
                for k, o in enumerate(opts):
                    o["correct"] = bool(o.get("correct"))
                    for f in ("text", "why"):
                        if o.get(f) is not None and not isinstance(o[f], str):
                            o[f] = str(o[f])
                    if not o.get("why"):
                        warnings.append(f"{w} alt {k + 1}: mangler forklaring (why)")
                    check_text(f"{w} alt {k + 1}", o.get("text"))
                    check_text(f"{w} alt {k + 1} why", o.get("why"))
            else:
                if not t.get("solution"):
                    err(w, "åpen oppgave mangler eksempelsvar (solution)")
                rub = t.get("rubric") or []
                rs = sum(r[0] for r in rub)
                if rub and abs(rs - t["points"]) > 1e-9:
                    err(w, f"poengmalen summerer til {rs}, ikke {t['points']}")
                for k, r in enumerate(rub):
                    check_text(f"{w} rubric {k + 1}", r[1])
            t.setdefault("label", tid)
    built[eid] = d
    exam_tasks[eid] = {
        "short": d.get("short", eid.upper()),
        "tasks": {str(t["id"]): t.get("label", t["id"]) for sec in d["sections"] for t in sec["tasks"]},
    }

# ---------- Temasett: legg til oppgaver fra tidligere eksamener om samme tema ----------
past = sorted([e for e in built.values() if e["kind"] == "tidligere"], key=lambda e: e.get("order", 0))
for d in built.values():
    if d["kind"] != "temasett" or not d.get("topic") or d.get("no_past"):
        continue
    picked = []
    for ex in past:
        for sec in ex["sections"]:
            for t in sec["tasks"]:
                if d["topic"] in t.get("topics", []):
                    c = dict(t)
                    c["id"] = f"{ex['id']}-{t['id']}"
                    c["label"] = f"{ex.get('short', ex['id'])} {t.get('label', t['id'])}"
                    c["source"] = ex.get("short", ex["id"])
                    picked.append(c)
    if picked:
        d["sections"].append(
            {
                "title": "Fra tidligere eksamener",
                "intro": "Ekte eksamensoppgaver om samme tema. Poengene er som på den eksamenen oppgaven er hentet fra.",
                "tasks": picked,
            }
        )

for eid, d in built.items():
    tasks = [t for s in d["sections"] for t in s["tasks"]]
    total = sum(t["points"] for t in tasks)
    topics_used = [tp for t in tasks for tp in t.get("topics", [])]
    d["totalPoints"] = round(total, 2)
    (OUT / f"{eid}.json").write_text(json.dumps(d, ensure_ascii=False, separators=(",", ":")))
    entry = {
        "id": eid,
        "title": d["title"],
        "short": d.get("short", eid.upper()),
        "kind": d["kind"],
        "order": d.get("order", 0),
        "blurb": d.get("blurb", ""),
        "featured": d.get("featured", ""),
        "totalPoints": d["totalPoints"],
        "duration_min": d["duration_min"],
        "nTasks": len(tasks),
        "topics": sorted(set(topics_used), key=topics_used.index),
    }
    if d.get("topic"):
        entry["topic"] = d["topic"]
    index.append(entry)

# ---------- Manual ----------
man_path = SRC / "manual" / "manual.yaml"
seen = set()
if man_path.exists():
    man = yaml.safe_load(man_path.read_text())
    man.setdefault("parts", [])
    for part_file in sorted((SRC / "manual").glob("[0-9]*.yaml")):
        pdata = yaml.safe_load(part_file.read_text())
        man["parts"].extend(pdata["parts"])
    check_text("manual intro", man.get("intro"))
    n_sec = 0
    for part in man["parts"]:
        check_text(f"manual del {part['title']}", part.get("intro"))
        for sec in part["sections"]:
            n_sec += 1
            w = f"manual {sec.get('id')}"
            if not sec.get("id") or sec["id"] in seen:
                err(w, "mangler eller duplikat id")
            seen.add(sec["id"])
            for tp in sec.get("topics", []):
                if tp not in TOPICS:
                    err(w, f"ukjent tema {tp}")
            check_text(w, sec.get("body"))
            resolved = []
            for ref in sec.get("practice", []):
                ex, _, tid = str(ref).partition(":")
                if ex in exam_tasks and tid in exam_tasks[ex]["tasks"]:
                    resolved.append({"exam": ex, "task": tid, "label": f"{exam_tasks[ex]['short']} {exam_tasks[ex]['tasks'][tid]}"})
                else:
                    warnings.append(f"{w}: oppgavereferanse {ref} finnes ikke (ennå), hoppes over")
            sec["practice"] = resolved
    (ROOT / "data" / "manual.json").write_text(json.dumps(man, ensure_ascii=False, separators=(",", ":")))
    print(f"Manual: {len(man['parts'])} deler, {n_sec} seksjoner")
for t in TOPIC_LIST:
    if t.get("manual") and t["manual"] not in seen:
        err("topics.json", f"tema {t['id']} peker til ukjent manualseksjon {t['manual']}")

# ---------- Flashcards ----------
fc_path = SRC / "flashcards.yaml"
if fc_path.exists():
    fc = yaml.safe_load(fc_path.read_text())
    n_cards = 0
    for deck in fc["decks"]:
        if deck["topic"] not in TOPICS:
            err("flashcards", f"ukjent tema {deck['topic']}")
        deck.setdefault("name", next((t["name"] for t in TOPIC_LIST if t["id"] == deck["topic"]), deck["topic"]))
        used = set()
        for k, c in enumerate(deck["cards"]):
            if not c.get("front") or not c.get("back"):
                err(f"flashcards {deck['topic']} kort {k + 1}", "mangler front eller back")
            base = re.sub(r"[^a-z0-9]+", "-", c["front"].lower()).strip("-")[:40]
            cid = f"{deck['topic']}:{base}"
            while cid in used:
                cid += "-2"
            used.add(cid)
            c["id"] = c.get("id") or cid
            n_cards += 1
    (ROOT / "data" / "flashcards.json").write_text(json.dumps(fc, ensure_ascii=False, separators=(",", ":")))
    print(f"Flashcards: {len(fc['decks'])} stokker, {n_cards} kort")

index.sort(key=lambda e: (KIND_ORDER.get(e["kind"], 9), e["order"], e["id"]))
(OUT / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=1))

# Fjern JSON for sett som ikke lenger har kilde
for f in OUT.glob("*.json"):
    if f.name != "index.json" and f.stem not in built:
        f.unlink()

for w_ in warnings:
    print("Advarsel:", w_)
if errors:
    print("FEIL:")
    for e in errors:
        print("  -", e)
    sys.exit(1)
print(f"OK: {len(index)} sett bygget")
for e in index:
    print(f"  {e['id']:<16} {e['kind']:<10} {e['totalPoints']:>5} p  {e['nTasks']:>2} oppg")
