# Daadi Ka Jadu cookbook features

## Guided cooking and family memories

Saved family recipes include a recording timeline with linked ingredient and step timestamps. **Find possible gestures** checks up to six frames near timed vague phrases with Groq. Review a matching frame and confirm any estimate before saving it. A visible scale is needed for a weight estimate.

Cook Mode includes visual onion checks, texture checkpoints and reminders carried into later steps. Scaling supports an optional gentler starting amount for salt and ground spices. Substitution ideas include notes about changes in flavour, texture and allergens.

Recipe pages let you compare saved family versions, print a recipe card and keep a cooking journal. Journals are stored in the app’s local SQLite database. **Winter Kitchen** links to seasonal cookbook searches and the authored halwa walkthrough.

## Recipe review

Open **The Family Recipe Book** and select a saved recipe. The original recording and transcript appear alongside the structured recipe. Ingredients show their source phrase, timestamp when available, and whether the quantity is exact or estimated.

Choose **Review** to play the source phrase and correct a quantity. Confirming saves the previous value in the quantity history. For video memos, seek to a frame and choose **Estimate from this frame**. Groq receives that frame and the ingredient name. The estimate requires cook confirmation.

## Cook Mode

Choose English, Hindi, Kannada, Telugu, Tamil, Malayalam, Marathi, Odia, Bengali, Gujarati or Urdu. The title, ingredients, instructions and sensory cues are translated on demand. Read a step, the ingredients or the full recipe aloud. Auto-read follows the current step. These controls also work in Daadi's Old Cookbook.

ElevenLabs handles speech first with Scribe v2 and Eleven v3. Sarvam falls back to Saaras v4 and Bulbul v3. Bulbul has no Urdu voice, so Urdu fallback transliterates to a Hindi pronunciation approximation using Groq. The player labels the approximation. Original recordings remain available when timestamps exist.

## Family collections

Use **Edit details** on a recipe to save its family member, region, occasion and diet. In **Family collections & pantry**, filter by those details or enter comma-separated ingredients to rank recipes by pantry matches. Matching uses ingredient names and common Hindi aliases. It does not check pantry quantities.

## Setup

Use Node 22.5 or newer for SQLite. Install dependencies in both `backend` and `frontend`. Set `GROQ_API_KEY`, `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID` and `SARVAM_API_KEY` in `backend/.env` or `backend/.env.local`. Local values take precedence. Leave `MONGODB_URI` empty for SQLite or set it to use MongoDB.

Groq provides recipe extraction, translation, video-frame estimates and search expansion. Audio uses the configured ElevenLabs and Sarvam models. The default upload limit is 25 MB.

After installing dependencies in both folders, run `npm run dev` from the project root. The backend starts first, followed by the frontend. The default ports are 4000 and 5173. You can also run `npm run dev` separately in each folder.

Run `npm run test` and `npm run typecheck` in the backend and `npm run build` in the frontend to verify local code. Live provider calls require valid credentials.

The backend saves transcripts and extracted drafts between stages. Retry a failed memo from the upload screen to reuse completed work. On startup, interrupted jobs are marked for retry. This recovery assumes one backend process handles the same database.
