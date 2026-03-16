import * as SQLite from 'expo-sqlite'
import type { ReelRecord } from './api'

let _db: SQLite.SQLiteDatabase | null = null

async function getDB(): Promise<SQLite.SQLiteDatabase> {
  if (_db) return _db
  _db = await SQLite.openDatabaseAsync('reelcheck.db')
  await _db.execAsync(`
    CREATE TABLE IF NOT EXISTS reels (
      id          TEXT PRIMARY KEY,
      url         TEXT NOT NULL,
      status      TEXT NOT NULL DEFAULT 'pending',
      tier        TEXT,
      verdict     TEXT,
      confidence  TEXT,
      summary     TEXT,
      claims      TEXT,
      sources     TEXT,
      error       TEXT,
      created_at  INTEGER NOT NULL,
      updated_at  INTEGER NOT NULL
    )
  `)
  return _db
}

function serialize(r: ReelRecord) {
  return {
    ...r,
    claims: r.claims ? JSON.stringify(r.claims) : null,
    sources: r.sources ? JSON.stringify(r.sources) : null,
  }
}

function deserialize(row: Record<string, unknown>): ReelRecord {
  return {
    ...(row as ReelRecord),
    claims: row.claims ? JSON.parse(row.claims as string) : null,
    sources: row.sources ? JSON.parse(row.sources as string) : null,
  }
}

export async function upsertReel(reel: ReelRecord): Promise<void> {
  const db = await getDB()
  const s = serialize(reel)
  await db.runAsync(
    `INSERT INTO reels (id, url, status, tier, verdict, confidence, summary, claims, sources, error, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       status = excluded.status, tier = excluded.tier, verdict = excluded.verdict,
       confidence = excluded.confidence, summary = excluded.summary,
       claims = excluded.claims, sources = excluded.sources,
       error = excluded.error, updated_at = excluded.updated_at`,
    [s.id, s.url, s.status, s.tier, s.verdict, s.confidence, s.summary,
     s.claims, s.sources, s.error, s.created_at, s.updated_at]
  )
}

export async function getAllReels(): Promise<ReelRecord[]> {
  const db = await getDB()
  const rows = await db.getAllAsync<Record<string, unknown>>(
    'SELECT * FROM reels ORDER BY created_at DESC'
  )
  return rows.map(deserialize)
}

export async function getReelById(id: string): Promise<ReelRecord | null> {
  const db = await getDB()
  const row = await db.getFirstAsync<Record<string, unknown>>(
    'SELECT * FROM reels WHERE id = ?', [id]
  )
  return row ? deserialize(row) : null
}

export async function deleteReel(id: string): Promise<void> {
  const db = await getDB()
  await db.runAsync('DELETE FROM reels WHERE id = ?', [id])
}
