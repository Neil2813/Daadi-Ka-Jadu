import { spawn } from "node:child_process"
import { existsSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const backend = path.join(root, "backend")
const frontend = path.join(root, "frontend")
const tsx = path.join(backend, "node_modules/tsx/dist/cli.mjs")
const vite = path.join(frontend, "node_modules/vite/bin/vite.js")
if (!existsSync(tsx) || !existsSync(vite)) {
  console.error("Install dependencies in both folders with npm install, then run npm run dev again.")
  process.exit(1)
}

let web
let stopping = false
const api = spawn(process.execPath, ["--env-file-if-exists=.env", "--env-file-if-exists=.env.local", tsx, "watch", "src/index.ts"], {
  cwd: backend, stdio: ["inherit", "pipe", "pipe"],
})
const startupWarning = setTimeout(() => {
  console.error("Backend is still starting. Check the backend output above for errors.")
}, 30000)
let output = ""
api.stdout.on("data", (chunk) => {
  process.stdout.write(chunk)
  output = (output + chunk.toString()).slice(-4096)
  if (!web && output.includes("Backend listening on")) {
    clearTimeout(startupWarning)
    web = spawn(process.execPath, [vite], { cwd: frontend, stdio: "inherit" })
    web.on("error", (error) => { console.error(error.message); stop(1) })
    web.on("exit", (code) => { if (!stopping) stop(code ?? 1) })
  }
})
api.stderr.on("data", (chunk) => process.stderr.write(chunk))
api.on("error", (error) => { console.error(error.message); stop(1) })
api.on("exit", (code) => { if (!stopping) stop(code ?? 1) })

function stop(code) {
  if (stopping) return
  stopping = true
  clearTimeout(startupWarning)
  api.kill()
  web?.kill()
  process.exitCode = code
}
process.on("SIGINT", () => stop(0))
process.on("SIGTERM", () => stop(0))
