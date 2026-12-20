const required = (name: string) => {
  const value = process.env[name]
  if (!value) {
    throw new Error(
      `Missing ${name}. Set it in backend/.env.local or backend/.env and restart the backend.`
    )
  }
  return value
}

const optional = (name: string, fallback: string) =>
  process.env[name] || fallback

const numeric = (name: string, fallback: number) => {
  const raw = process.env[name]
  if (!raw) return fallback
  const parsed = Number(raw)
  if (!Number.isFinite(parsed)) {
    throw new Error(`${name} must be a number, received "${raw}"`)
  }
  return parsed
}

export const env = {
  elevenLabsApiKey: () => required("ELEVENLABS_API_KEY"),
  elevenLabsVoiceId: () => required("ELEVENLABS_VOICE_ID"),
  elevenLabsSttModelId: () => optional("ELEVENLABS_STT_MODEL_ID", "scribe_v2"),
  elevenLabsTtsModelId: () => optional("ELEVENLABS_TTS_MODEL_ID", "eleven_v3"),
  sarvamApiKey: () => required("SARVAM_API_KEY"),
  sarvamSttModelId: () => optional("SARVAM_STT_MODEL_ID", "saaras:v4"),
  sarvamTtsModelId: () => optional("SARVAM_TTS_MODEL_ID", "bulbul:v3"),
  sarvamSpeaker: () => optional("SARVAM_TTS_SPEAKER", "priya"),
  groqApiKey: () => required("GROQ_API_KEY"),
  groqModelId: () => optional("GROQ_MODEL_ID", "openai/gpt-oss-120b"),
  groqTranslationModelId: () => optional("GROQ_TRANSLATION_MODEL_ID", "qwen/qwen3.8-27b"),
  groqVisionModelId: () => optional("GROQ_VISION_MODEL", "qwen/qwen3.8-27b"),
  groqSearchModelId: () => optional("GROQ_SEARCH_MODEL_ID", "openai/gpt-oss-20b"),
  mongoUri: () => optional("MONGODB_URI", ""),
  mongoDb: () => optional("MONGODB_DB", "family-recipe-book"),
  sqlitePath: () => optional("SQLITE_PATH", "./data/family-recipe-book.db"),
  uploadDir: () => optional("UPLOAD_DIR", "./uploads"),
  ttsCacheDir: () => optional("TTS_CACHE_DIR", "./cache/tts"),
  maxUploadBytes: () => numeric("MAX_UPLOAD_BYTES", 25 * 1024 * 1024),
  awsRegion: () => optional("AWS_REGION", "ap-south-1"),
  awsS3Bucket: () => optional("AWS_S3_BUCKET", ""),
  awsDynamoMemosTable: () => optional("AWS_DYNAMODB_MEMOS_TABLE", ""),
  awsDynamoRecipesTable: () => optional("AWS_DYNAMODB_RECIPES_TABLE", ""),
}

export const GROQ_BASE_URL = "https://api.groq.com/openai/v1"
