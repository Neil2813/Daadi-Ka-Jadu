import { spawn } from "node:child_process"
import { mkdtemp, rm } from "node:fs/promises"
import { createServer } from "node:net"
import { tmpdir } from "node:os"
import path from "node:path"

const dir = await mkdtemp(path.join(tmpdir(), "daadi-smoke-"))
const port = await new Promise((resolve, reject) => {
  const listener = createServer()
  listener.once("error", reject)
  listener.listen(0, "127.0.0.1", () => {
    const address = listener.address()
    const selected = typeof address === "object" && address ? address.port : 0
    listener.close(() => resolve(selected))
  })
})
const env = { ...process.env, PORT: String(port), SQLITE_PATH: path.join(dir, "smoke.db"),
  MONGODB_URI: "", AWS_DYNAMODB_MEMOS_TABLE: "", AWS_DYNAMODB_RECIPES_TABLE: "", AWS_S3_BUCKET: "",
  SMOKE_WRITE_TESTS: "1",
  UPLOAD_DIR: path.join(dir, "uploads"), TTS_CACHE_DIR: path.join(dir, "tts"),
  SMOKE_BASE_URL: `http://127.0.0.1:${port}` }
const cli = path.resolve("node_modules/tsx/dist/cli.mjs")
const server = spawn(process.execPath, ["--import", "tsx", "src/index.ts"], { env, stdio: ["ignore", "pipe", "pipe"] })
const exited = new Promise((resolve) => server.once("exit", resolve))
try {
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Smoke server did not start")), 30000)
    server.stdout.on("data", (chunk) => {
      if (chunk.toString().includes("Backend listening on")) { clearTimeout(timeout); resolve() }
    })
    server.stderr.on("data", (chunk) => process.stderr.write(chunk))
    server.once("exit", (code) => { clearTimeout(timeout); reject(new Error(`Smoke server exited (${code})`)) })
    server.once("error", (error) => { clearTimeout(timeout); reject(error) })
  })
  const check = spawn(process.execPath, [cli, "tests/smoke/run.ts"], { env, stdio: "inherit" })
  const code = await new Promise((resolve, reject) => { check.once("exit", resolve); check.once("error", reject) })
  process.exitCode = typeof code === "number" ? code : 1
} finally {
  server.kill()
  await exited
  await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
}
