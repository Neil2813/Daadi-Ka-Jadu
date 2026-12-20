import cors from "cors"
import express from "express"

import { memosRouter } from "@/routes/memos"
import { cookbookRouter } from "@/routes/cookbook"
import { recipesRouter } from "@/routes/recipes"
import { searchRouter } from "@/routes/search"
import { journalRouter } from "@/routes/journal"
import { markInterruptedMemos } from "@/lib/db"
import { connectToMongo } from "@/lib/mongo"
import { syncDynamoReplica } from "@/lib/dynamo-replica"

const app = express()
const port = Number(process.env.PORT) || 4000

app.use(
  cors({
    origin: process.env.FRONTEND_ORIGIN || "http://localhost:5173",
    credentials: true,
  })
)
app.use(express.json({ limit: "2mb" }))

app.get("/api/health", (_req, res) => {
  res.json({ ok: true })
})

app.use("/api/memos", memosRouter)
app.use("/api/cookbook", cookbookRouter)
app.use("/api/recipes", recipesRouter)
app.use("/api/search", searchRouter)
app.use("/api/journal", journalRouter)

async function startServer() {
  await connectToMongo()
  await syncDynamoReplica()
  await markInterruptedMemos()
  app.listen(port, () => {
    console.log(`Backend listening on http://localhost:${port}`)
  })
}

void startServer().catch((error) => {
  console.error("Backend startup failed", error)
  process.exitCode = 1
})

