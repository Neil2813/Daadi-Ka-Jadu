# Daadi Ka Jadu

Record your dadi cooking while she talks. Get back a structured recipe anyone can follow, with real quantities in place of *"thoda sa"* and *"jitna chahiye"*, alongside her original story and voice.

## Architecture

- **Frontend** (`frontend/`): React 19, Vite, TypeScript, Tailwind CSS v4, React Router
- **Backend** (`backend/`): Express, TypeScript, Zod
- **AWS Cloud**:
  - **Amazon S3**: Primary object storage for uploaded cooking audio/video
  - **Amazon DynamoDB**: Primary NoSQL database for `memos` and `recipes`
- **AI & Data**:
  - **ElevenLabs**: Speech-to-text (`scribe_v2`) and Cook Mode voice narration (`eleven_flash_v2`)
  - **Groq**: Structured recipe extraction & vague-quantity conversion (`openai/gpt-oss-120b`) and multilingual Cook Mode translation
  - **Decent Cookbooks API**: Indian cooking archive (`/old-cookbook`)

## Running Locally

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env.local
# Configure AWS S3, DynamoDB, GROQ_API_KEY, and ELEVENLABS_API_KEY in .env.local
npm run dev
```

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`.
