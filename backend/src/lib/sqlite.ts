import { mkdirSync } from "node:fs"
import path from "node:path"
// @ts-expect-error node:sqlite is built-in on Node 22.5+ (current @types/node is v20)
import { DatabaseSync } from "node:sqlite"

import { env } from "@/lib/env"

let db: DatabaseSync | null = null

export function getSqliteDb(): DatabaseSync {
  if (db) return db

  const dbPath = path.resolve(env.sqlitePath())
  mkdirSync(path.dirname(dbPath), { recursive: true })

  db = new DatabaseSync(dbPath)
  db.exec(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS memos (
      _id TEXT PRIMARY KEY,
      storedPath TEXT NOT NULL,
      originalName TEXT NOT NULL,
      mimeType TEXT NOT NULL,
      byteSize INTEGER NOT NULL,
      keyterms TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'uploaded',
      detectedLang TEXT,
      transcript TEXT,
      recipeId TEXT,
      error TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS recipes (
      _id TEXT PRIMARY KEY,
      memoId TEXT NOT NULL,
      title TEXT NOT NULL,
      summary TEXT,
      story TEXT,
      servings TEXT,
      prepMin INTEGER,
      cookMin INTEGER,
      tags TEXT NOT NULL DEFAULT '[]',
      ingredients TEXT NOT NULL DEFAULT '[]',
      steps TEXT NOT NULL DEFAULT '[]',
      tips TEXT NOT NULL DEFAULT '[]',
      taughtBy TEXT,
      embedding TEXT NOT NULL DEFAULT '[]',
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cookbook_views (
      slug TEXT PRIMARY KEY,
      views INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS aws_outbox (
      sequence INTEGER PRIMARY KEY AUTOINCREMENT,
      entity TEXT NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS cooking_journal (
      id TEXT PRIMARY KEY,
      recipeKey TEXT NOT NULL,
      outcome TEXT NOT NULL,
      notes TEXT NOT NULL,
      servings INTEGER,
      createdAt TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS journal_recipe ON cooking_journal (recipeKey, createdAt);
  `)

  // Existing local cookbooks keep their recipes when new fields are introduced.
  for (const [table, columns] of Object.entries({
    memos: { words: "TEXT", failedStage: "TEXT", draft: "TEXT", draftModel: "TEXT", transcriptionProvider: "TEXT" },
    recipes: { region: "TEXT", occasion: "TEXT", diet: "TEXT", extractedBy: "TEXT", localizations: "TEXT" },
    cooking_journal: { adjustments: "TEXT" },
  })) {
    const existing = new Set((db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((column) => column.name))
    for (const [name, type] of Object.entries(columns)) {
      if (!existing.has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`)
    }
  }

  return db
}

