# Daadi Ka Jadu — Frontend

React + Vite + TypeScript + Tailwind CSS v4 frontend for **Daadi Ka Jadu**.

## Pages

- `/` — Landing page
- `/upload` — Live `MediaRecorder` + real-time `SpeechRecognition` studio and audio/video file upload
- `/recipes` — Family Recipe Book gallery & search
- `/recipes/:id` — Structured recipe view, ingredients, steps, story, and original voice memo player
- `/cook/:id` — Step-by-step Cook Mode with multilingual translation and voice narration
- `/old-cookbook` — Daadi Ki Rasoi (Decent Cookbooks Indian Cooking archive with dynamic search)

## Setup

```bash
npm install
cp .env.example .env
npm run dev
```

Runs on `http://localhost:5173` and proxies `/api/*` to `http://localhost:4000`.

