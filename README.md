# CineRef Hub

Dashboard statica, veloce e mobile-first pensata per consultare sul set riferimenti visivi di fotografia, inquadrature cinematografiche e movimenti di camera da **ShotCafe**, **FilmGrab**, **Eyecandy**, **Vimeo Staff Picks**, **NOWNESS** e **Behance**.

## Funzionalità principali

- **100% statica per GitHub Pages**: zero backend, HTML5 + CSS3 + JavaScript vanilla con percorsi relativi (`./`).
- **Ricerca universale & Quick Launch istantaneo**: digitando una keyword o selezionando un chip, la barra **Cerca subito su tutte le fonti** aggiorna 6 link one-tap verso la ricerca pre-filtrata di ShotCafe, FilmGrab, Eyecandy, Vimeo, NOWNESS e Behance.
- **Menu rapido sul set**: chip cliccabili con un dito divisi per *Tipo di Inquadratura*, *Movimento Camera*, *Luce & Atmosfera* e *Ottiche iPhone 16 Pro (Normal SDR) & DJI Mini 5 Pro* (`0.5x 13mm`, `1x 24–35mm`, `2x 48mm`, `5x 120mm`).
- **Moodboard locale (`I miei preferiti`)**: salvataggio persistente in `localStorage` con note sul set per ogni frame e funzioni **Esporta JSON** / **Importa JSON** per sincronizzare tra smartphone e PC.
- **Aggiornamento automatico settimanale**: GitHub Action (`.github/workflows/update-refs.yml`) che esegue `scripts/fetch_refs.py` ogni lunedì alle 06:00 UTC (e manualmente via `workflow_dispatch`).

---

## Test in locale

Avvia un server statico locale (necessario affinché `fetch('./data/references.json')` funzioni senza errori CORS su `file://`):

```bash
python -m http.server 8080
```

Apri poi `http://localhost:8080/` nel browser.

Per aggiornare manualmente i riferimenti in `data/references.json`:

```bash
python scripts/fetch_refs.py
```

---

## Pubblicazione su GitHub e GitHub Pages

### 1. Push su un nuovo repository GitHub

Crea un repository vuoto su GitHub (es. `cineref-hub`), poi esegui dalla cartella del progetto:

```bash
git init
git branch -M main
git add .
git commit -m "Initial commit: CineRef Hub"
git remote add origin https://github.com/TUO-USERNAME/cineref-hub.git
git push -u origin main
```

### 2. Attiva GitHub Pages in 3 click

1. Apri **Settings** del repository su GitHub e seleziona **Pages** nella barra laterale sinistra.
2. Sotto **Build and deployment** → **Branch**, scegli **`main`** e la cartella **`/ (root)`**.
3. Clicca **Save** — in circa 60 secondi l'app sarà online su `https://TUO-USERNAME.github.io/cineref-hub/`.

### 3. Aggiornamento manuale dalla tab Actions

Per rigenerare `data/references.json` in qualsiasi momento direttamente da GitHub:
vai su **Actions** → **Update CineRef References** → **Run workflow**.
