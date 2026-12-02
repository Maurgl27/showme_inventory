import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { INITIAL_ITEMS } from './seedData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(ROOT_DIR, 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'inventario.db');

fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS items (
    id TEXT PRIMARY KEY,
    category_id TEXT NOT NULL,
    category_name TEXT NOT NULL,
    subcategory TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL,
    brand_model TEXT NOT NULL DEFAULT 'S/D',
    quantity INTEGER NOT NULL DEFAULT 1,
    unit TEXT NOT NULL DEFAULT 'Unid.',
    original_currency TEXT NOT NULL DEFAULT 'PYG',
    unit_cost_pyg INTEGER NOT NULL DEFAULT 0,
    total_cost_pyg INTEGER NOT NULL DEFAULT 0,
    supplier_invoice TEXT NOT NULL DEFAULT '',
    purchase_date TEXT NOT NULL DEFAULT '',
    location_status TEXT NOT NULL DEFAULT 'Operativo - Campo',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
  );

  CREATE TABLE IF NOT EXISTS item_movements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id TEXT NOT NULL,
    status_type TEXT NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    responsible TEXT NOT NULL DEFAULT '',
    location TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    movement_date TEXT NOT NULL,
    is_resolved INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS item_attachments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id TEXT NOT NULL,
    file_name TEXT NOT NULL,
    stored_name TEXT NOT NULL,
    mime_type TEXT NOT NULL,
    file_size INTEGER NOT NULL DEFAULT 0,
    attachment_type TEXT NOT NULL DEFAULT 'foto',
    created_at TEXT NOT NULL DEFAULT (datetime('now', 'localtime')),
    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
  );
`);

export function seedIfEmpty() {
  const row = db.prepare('SELECT COUNT(*) AS count FROM items').get();
  if (row.count > 0) return;

  const insert = db.prepare(`
    INSERT INTO items (
      id, category_id, category_name, subcategory, description, brand_model,
      quantity, unit, original_currency, unit_cost_pyg, total_cost_pyg,
      supplier_invoice, purchase_date, location_status, notes
    ) VALUES (
      @id, @category_id, @category_name, @subcategory, @description, @brand_model,
      @quantity, @unit, @original_currency, @unit_cost_pyg, @total_cost_pyg,
      @supplier_invoice, @purchase_date, @location_status, @notes
    )
  `);

  db.exec('BEGIN');
  try {
    for (const item of INITIAL_ITEMS) {
      insert.run(item);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function generateNextId(categoryId = '01') {
  const cat = String(categoryId).padStart(2, '0');
  const rows = db.prepare('SELECT id FROM items').all();
  let maxSeq = 0;
  for (const r of rows) {
    const match = String(r.id).match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxSeq) maxSeq = n;
    }
  }
  return `SW-${cat}-${String(maxSeq + 1).padStart(4, '0')}`;
}
