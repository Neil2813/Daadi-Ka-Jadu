# Daadi Ka Jadu — Backend

Express + TypeScript API powering **Daadi Ka Jadu**.

## Stack

- **Storage**: Amazon S3 (`@aws-sdk/client-s3`) for uploaded cooking audio/video and media
- **Database**: Amazon DynamoDB (`@aws-sdk/client-dynamodb`, `@aws-sdk/lib-dynamodb`) for `memos` and `recipes` tables
- **Speech-to-Text & Narration**: ElevenLabs (`scribe_v2` STT, `eleven_flash_v2` TTS)
- **Recipe Extraction & Localization**: Groq (`openai/gpt-oss-120b` for structured extraction & vague-quantity conversion, `qwen` for multilingual Cook Mode translation)
- **Archive**: Decent Cookbooks Indian Cooking API (`/api/recipes/old-cookbook`)

## Setup

```bash
npm install
cp .env.example .env.local
# Fill in AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_S3_BUCKET,
# AWS_DYNAMODB_MEMOS_TABLE, AWS_DYNAMODB_RECIPES_TABLE, GROQ_API_KEY, ELEVENLABS_API_KEY
npm run dev
```

Runs on `http://localhost:4000`.

