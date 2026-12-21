-- Run once on the buyorsalehouse-leads D1 database (already applied).
CREATE TABLE IF NOT EXISTS leads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  source TEXT NOT NULL,
  name TEXT NOT NULL,
  contact TEXT NOT NULL,
  topic TEXT,
  property_address TEXT,
  price_range TEXT,
  message TEXT,
  user_agent TEXT,
  status TEXT NOT NULL DEFAULT 'new'
);
CREATE INDEX IF NOT EXISTS idx_leads_created ON leads(created_at DESC);
