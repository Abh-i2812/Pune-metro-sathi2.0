# Pune Metro Saathi

Mobile-first Pune Metro navigation guide with step-by-step directions, District Court / Civil Court interchange guidance, arrive-by time planner, interactive all-lines map, ticket & gate help, emergency numbers, and English / Marathi / Hindi voice support.

## Features

- **Core Route & Step-by-Step Planner**: Pink (Line 3), Purple (Line 1), and Aqua (Line 2) lines with verified station data in `data/`.
- **Two-Name Interchange Clarity**: Clearly links **District Court (Line 3 / Pink)** and **Civil Court Interchange (Purple & Aqua)** across the ~150 m Foot Overbridge.
- **Arrive-By Calculator**: Enter your target arrival time to calculate a recommended departure time with a 10-minute buffer.
- **Works Offline & Without an API Key**: Route engine, interactive schematic map, station directory, emergency guide, local voice query resolver, and browser Speech Synthesis work 100% locally and on static GitHub Pages.
- **Optional Gemini AI Features**: Add a `GEMINI_API_KEY` in `.env.local` (or in the in-app Settings modal on static hosting) for AI station-board photo reading, Gemini route summaries, and Gemini Live two-way voice.

---

## Run Locally (Windows, macOS, Linux)

**Prerequisites:** Node.js 22+

1. **Install dependencies:**
   ```bash
   npm install
   ```
   *(On Windows PowerShell if `npm` script execution is restricted, use `npm.cmd install`.)*

2. **Optional — Configure Gemini AI key:**
   Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY`:
   ```bash
   cp .env.example .env.local
   ```
   *(The app runs fully without an API key using built-in deterministic routing, local emergency/voice resolvers, and browser speech synthesis.)*

3. **Start the local development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

4. **Run checks & production build:**
   ```bash
   npm run lint      # TypeScript check
   npm test          # Route engine & fallback unit tests
   npm run build     # Build client bundle to dist/
   npm start         # Run production server (Express + dist/)
   ```

---

## Deploy on GitHub & GitHub Pages

This repository includes a ready-to-use GitHub Actions workflow at `.github/workflows/deploy.yml` that builds the static bundle (`npm run build:gh-pages`) and publishes it to GitHub Pages automatically.

1. **Initialize Git & push to GitHub:**
   ```bash
   git init
   git add .
   git commit -m "Initial commit: Pune Metro Saathi"
   git branch -M main
   git remote add origin https://github.com/<your-username>/pune-metro-saathi.git
   git push -u origin main
   ```

2. **Enable GitHub Pages:**
   - Open your repository on GitHub → **Settings** → **Pages**.
   - Under **Build and deployment → Source**, select **GitHub Actions**.
   - The workflow runs automatically on every push to `main` and publishes your live site at `https://<your-username>.github.io/<repo-name>/`.
