-- Database D1 di MyLife: un archivio di documenti JSON divisi per raccolta.
-- Raccolte usate dall'app: giorni, diario, studio, traguardi, fatture, scadenze, revisioni, impostazioni.
CREATE TABLE IF NOT EXISTS docs (
  col TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY (col, id)
);
CREATE INDEX IF NOT EXISTS docs_updated ON docs (col, updated);
