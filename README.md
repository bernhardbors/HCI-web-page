# INFO162 · Eksamensøving

Øvingsside for INFO162 Innføring i HCI (UiB), skriftlig eksamen 16. desember 2026 kl. 15:00 (3 timer, Inspera, 30 oppgaver: 27 flervalg + 3 åpne).

Prøveeksamener, tidligere eksamener (H25, H23, H22) og temasett per forelesning med automatisk retting og forklaring på hvert alternativ, åpne oppgaver med ordteller, eksempelsvar og poengmal (selvretting eller gratis retting med Claude), en manual som dekker alle forelesningene, flashcards, et prosjektkort der man laster opp grupperapporten (PDF/Word, lest i nettleseren med pdf.js og mammoth fra jsDelivr) og får metodene oppsummert av Claude, og en studieradar som viser hva du bør øve mer på.

Statisk side uten byggesteg i nettleseren. Den publiseres med GitHub Pages fra `main`.

## Struktur

| Mappe/fil | Innhold |
|---|---|
| `index.html`, `eksamen.html`, `manual.html`, `flashcards.html`, `prosjekt.html` | Sidene |
| `js/` | `common.js` (markdown, lagring, poeng), `exam.js` (eksamensmotor), `ai.js` (AI-retting av åpne svar), `home.js`, `manual.js`, `flashcards.js`, `prosjekt.js` |
| `content/*.yaml` | Tidligere eksamener og prøveeksamener, ett sett per fil |
| `content/tema/*.yaml` | Temasett, ett per forelesning (`topic` peker til et tema i `data/topics.json`) |
| `content/manual/*.yaml` | Manualen: `manual.yaml` (tittel og intro) og én fil per forelesning |
| `content/flashcards.yaml` | Flashcards, én kortstokk per tema |
| `data/` | Generert fra `content/` av `tools/build.py` (ikke rediger for hånd), pluss `topics.json` |

## Legge til eller endre oppgaver

1. Rediger eller lag en YAML-fil i `content/` eller `content/tema/`. Se `content/h25.yaml` for formatet.
2. Kjør `python3 tools/build.py`. Skriptet validerer (poengmal, riktige alternativ, temaer, lenker) og skriver JSON.
3. Test lokalt med `python3 -m http.server` og åpne <http://localhost:8000>.

Oppgavetyper:

- `flervalg`: `prompt` og `options` (`text`, `correct`, `why`). Ett riktig alternativ gir enkeltvalg. Flere riktige gir flervalg der hvert feil kryss trekker (aldri under 0).
- `langsvar` (åpen oppgave): `prompt`, `solution` (eksempelsvar), `rubric` (liste med `[poeng, tekst]` som summerer til `points`), valgfritt `words` (ordgrense) og `project: true` (oppgaven handler om gruppeprosjektet).

I prøveeksamener og temasett er `type: flervalg`, `points: 1` og temaet fra settet standard, og alternativene stokkes automatisk (deterministisk). Temasett får oppgaver fra tidligere eksamener med samme tema lagt til automatisk.

## Kilder

Oppgavetekstene fra tidligere eksamener tilhører UiB. Løsningsforslag, eksempelsvar, prøveeksamener og manual er våre egne, basert på forelesningsnotatene fra høsten 2026. Dette er ikke en offisiell UiB-side.
