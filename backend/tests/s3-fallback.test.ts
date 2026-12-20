import test from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { S3Client } from "@aws-sdk/client-s3"

test("S3 outage keeps the recording available on disk", async (context) => {
  const dir = mkdtempSync(path.join(tmpdir(), "daadi-s3-"))
  process.env.UPLOAD_DIR = dir
  process.env.AWS_S3_BUCKET = "test-bucket"
  context.mock.method(S3Client.prototype, "send", async () => { throw new Error("Simulated offline state") })
  const storage = await import("../src/lib/storage")
  try {
    const bytes = new Uint8Array([1, 2, 3])
    const saved = await storage.saveUpload({ memoId: "memo", mimeType: "audio/wav", bytes })
    assert.ok(!saved.startsWith("s3://"))
    assert.deepEqual(new Uint8Array(await storage.readMemoAudio(saved)), bytes)
    assert.deepEqual(new Uint8Array(await storage.readMemoAudio("s3://test-bucket/uploads/memo.wav")), bytes)
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  }
})
