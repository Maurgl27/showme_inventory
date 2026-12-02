import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { db, seedIfEmpty, generateNextId, UPLOADS_DIR } from './db.js';
import { CATEGORIES } from './seedData.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

seedIfEmpty();

const app = express();
const PORT = Number(process.env.PORT || 3001);

app.use(cors());
app.use(express.json({ limit: '15mb' }));
app.use('/uploads', express.static(UPLOADS_DIR));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safeBase = path
      .basename(file.originalname || 'archivo', ext)
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    cb(null, `${Date.now()}-${Math.round(Math.random() * 1e6)}-${safeBase}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 }
});

function getLocalLanUrl(port) {
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        return `http://${net.address}:${port}`;
      }
    }
  }
  return `http://localhost:${port}`;
}

// Health & metadata
app.get('/api/meta', (_req, res) => {
  res.json({
    company: 'SHOWMEWHERE E.A.S.',
    ruc: '80174669-8',
    subtitle: 'Gestión de Proyectos de Carbono, Monitoreo Ambiental, Fotogrametría e Infraestructura Operativa',
    lanUrl: getLocalLanUrl(PORT),
    categories: CATEGORIES
  });
});

// Next auto-generated ID
app.get('/api/items/next-id', (req, res) => {
  const categoryId = String(req.query.category_id || '01');
  res.json({ id: generateNextId(categoryId) });
});

// List all items with attachment counts & active movement summary
app.get('/api/items', (_req, res) => {
  const items = db
    .prepare(`
      SELECT
        i.*,
        (SELECT COUNT(*) FROM item_attachments a WHERE a.item_id = i.id) AS attachment_count,
        (SELECT COUNT(*) FROM item_movements m WHERE m.item_id = i.id AND m.is_resolved = 0) AS open_movements
      FROM items i
      ORDER BY i.id ASC
    `)
    .all();
  res.json(items);
});

// Get single item with attachments and movements
app.get('/api/items/:id', (req, res) => {
  const item = db.prepare('SELECT * FROM items WHERE id = ?').get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Activo no encontrado' });

  const attachments = db
    .prepare('SELECT * FROM item_attachments WHERE item_id = ? ORDER BY created_at DESC')
    .all(item.id);
  const movements = db
    .prepare('SELECT * FROM item_movements WHERE item_id = ? ORDER BY movement_date DESC, id DESC')
    .all(item.id);

  res.json({ ...item, attachments, movements });
});

// Create item
app.post('/api/items', (req, res) => {
  try {
    const b = req.body || {};
    const categoryId = String(b.category_id || '01').padStart(2, '0');
    const catObj = CATEGORIES.find((c) => c.id === categoryId);
    const categoryName = b.category_name || (catObj ? catObj.name : `${categoryId}. Otros`);
    const id = (b.id && String(b.id).trim()) || generateNextId(categoryId);
    const quantity = Math.max(0, Number(b.quantity ?? 1) || 0);
    const unitCost = Math.max(0, Math.round(Number(b.unit_cost_pyg ?? 0) || 0));
    const totalCost = b.total_cost_pyg !== undefined ? Math.max(0, Math.round(Number(b.total_cost_pyg) || 0)) : quantity * unitCost;

    if (!b.description || !String(b.description).trim()) {
      return res.status(400).json({ error: 'La descripción del artículo es obligatoria.' });
    }

    const exists = db.prepare('SELECT id FROM items WHERE id = ?').get(id);
    if (exists) {
      return res.status(409).json({ error: `Ya existe un activo con el código ${id}.` });
    }

    db.prepare(`
      INSERT INTO items (
        id, category_id, category_name, subcategory, description, brand_model,
        quantity, unit, original_currency, unit_cost_pyg, total_cost_pyg,
        supplier_invoice, purchase_date, location_status, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      categoryId,
      categoryName,
      String(b.subcategory || '').trim(),
      String(b.description).trim(),
      String(b.brand_model || 'S/D').trim(),
      quantity,
      String(b.unit || 'Unid.').trim(),
      String(b.original_currency || 'PYG').trim(),
      unitCost,
      totalCost,
      String(b.supplier_invoice || '').trim(),
      String(b.purchase_date || '').trim(),
      String(b.location_status || 'Operativo - Campo').trim(),
      String(b.notes || '').trim()
    );

    const created = db.prepare('SELECT * FROM items WHERE id = ?').get(id);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update item
app.put('/api/items/:id', (req, res) => {
  try {
    const existing = db.prepare('SELECT * FROM items WHERE id = ?').get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'Activo no encontrado' });

    const b = req.body || {};
    const categoryId = String(b.category_id ?? existing.category_id).padStart(2, '0');
    const catObj = CATEGORIES.find((c) => c.id === categoryId);
    const categoryName = b.category_name ?? (catObj ? catObj.name : existing.category_name);
    const quantity = Math.max(0, Number(b.quantity ?? existing.quantity) || 0);
    const unitCost = Math.max(0, Math.round(Number(b.unit_cost_pyg ?? existing.unit_cost_pyg) || 0));
    const totalCost =
      b.total_cost_pyg !== undefined
        ? Math.max(0, Math.round(Number(b.total_cost_pyg) || 0))
        : quantity * unitCost;

    db.prepare(`
      UPDATE items SET
        category_id = ?,
        category_name = ?,
        subcategory = ?,
        description = ?,
        brand_model = ?,
        quantity = ?,
        unit = ?,
        original_currency = ?,
        unit_cost_pyg = ?,
        total_cost_pyg = ?,
        supplier_invoice = ?,
        purchase_date = ?,
        location_status = ?,
        notes = ?,
        updated_at = datetime('now', 'localtime')
      WHERE id = ?
    `).run(
      categoryId,
      categoryName,
      String(b.subcategory ?? existing.subcategory).trim(),
      String(b.description ?? existing.description).trim(),
      String(b.brand_model ?? existing.brand_model).trim(),
      quantity,
      String(b.unit ?? existing.unit).trim(),
      String(b.original_currency ?? existing.original_currency).trim(),
      unitCost,
      totalCost,
      String(b.supplier_invoice ?? existing.supplier_invoice).trim(),
      String(b.purchase_date ?? existing.purchase_date).trim(),
      String(b.location_status ?? existing.location_status).trim(),
      String(b.notes ?? existing.notes).trim(),
      req.params.id
    );

    const updated = db.prepare('SELECT * FROM items WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete item
app.delete('/api/items/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM items WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Activo no encontrado' });

  const attachments = db
    .prepare('SELECT stored_name FROM item_attachments WHERE item_id = ?')
    .all(req.params.id);

  for (const att of attachments) {
    const filePath = path.join(UPLOADS_DIR, att.stored_name);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  }

  db.prepare('DELETE FROM items WHERE id = ?').run(req.params.id);
  res.json({ ok: true, deleted: req.params.id });
});

// Bulk import (upsert) from Excel/CSV
app.post('/api/items/import', (req, res) => {
  try {
    const rows = Array.isArray(req.body?.items) ? req.body.items : [];
    if (rows.length === 0) {
      return res.status(400).json({ error: 'No se recibieron filas para importar.' });
    }

    const upsert = db.prepare(`
      INSERT INTO items (
        id, category_id, category_name, subcategory, description, brand_model,
        quantity, unit, original_currency, unit_cost_pyg, total_cost_pyg,
        supplier_invoice, purchase_date, location_status, notes
      ) VALUES (
        @id, @category_id, @category_name, @subcategory, @description, @brand_model,
        @quantity, @unit, @original_currency, @unit_cost_pyg, @total_cost_pyg,
        @supplier_invoice, @purchase_date, @location_status, @notes
      )
      ON CONFLICT(id) DO UPDATE SET
        category_id = excluded.category_id,
        category_name = excluded.category_name,
        subcategory = excluded.subcategory,
        description = excluded.description,
        brand_model = excluded.brand_model,
        quantity = excluded.quantity,
        unit = excluded.unit,
        original_currency = excluded.original_currency,
        unit_cost_pyg = excluded.unit_cost_pyg,
        total_cost_pyg = excluded.total_cost_pyg,
        supplier_invoice = excluded.supplier_invoice,
        purchase_date = excluded.purchase_date,
        location_status = excluded.location_status,
        notes = excluded.notes,
        updated_at = datetime('now', 'localtime')
    `);

    let inserted = 0;
    let updated = 0;

    db.exec('BEGIN');
    try {
      for (const r of rows) {
        if (!r.description || !String(r.description).trim()) continue;
        const catId = String(r.category_id || '01').padStart(2, '0');
        const catObj = CATEGORIES.find((c) => c.id === catId);
        const id = (r.id && String(r.id).trim()) || generateNextId(catId);
        const existed = Boolean(db.prepare('SELECT 1 FROM items WHERE id = ?').get(id));
        const quantity = Math.max(0, Number(r.quantity ?? 1) || 0);
        const unitCost = Math.max(0, Math.round(Number(r.unit_cost_pyg ?? 0) || 0));
        const totalCost =
          r.total_cost_pyg !== undefined && r.total_cost_pyg !== ''
            ? Math.max(0, Math.round(Number(r.total_cost_pyg) || 0))
            : quantity * unitCost;

        upsert.run({
          id,
          category_id: catId,
          category_name: String(r.category_name || (catObj ? catObj.name : `${catId}. Otros`)).trim(),
          subcategory: String(r.subcategory || '').trim(),
          description: String(r.description).trim(),
          brand_model: String(r.brand_model || 'S/D').trim(),
          quantity,
          unit: String(r.unit || 'Unid.').trim(),
          original_currency: String(r.original_currency || 'PYG').trim(),
          unit_cost_pyg: unitCost,
          total_cost_pyg: totalCost,
          supplier_invoice: String(r.supplier_invoice || '').trim(),
          purchase_date: String(r.purchase_date || '').trim(),
          location_status: String(r.location_status || 'Operativo - Campo').trim(),
          notes: String(r.notes || '').trim()
        });

        if (existed) updated++;
        else inserted++;
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }

    res.json({ ok: true, inserted, updated, total: inserted + updated });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Movements list
app.get('/api/movements', (_req, res) => {
  const movements = db
    .prepare(`
      SELECT
        m.*,
        i.description AS item_description,
        i.category_name AS item_category,
        i.unit AS item_unit,
        i.brand_model AS item_brand_model
      FROM item_movements m
      JOIN items i ON i.id = m.item_id
      ORDER BY m.is_resolved ASC, m.movement_date DESC, m.id DESC
    `)
    .all();
  res.json(movements);
});

// Create movement / status change
app.post('/api/movements', (req, res) => {
  try {
    const b = req.body || {};
    const item = db.prepare('SELECT * FROM items WHERE id = ?').get(b.item_id);
    if (!item) return res.status(404).json({ error: 'Activo no encontrado' });

    const statusType = String(b.status_type || '').trim();
    if (!statusType) return res.status(400).json({ error: 'El tipo de estado es obligatorio.' });

    const qty = Math.max(1, Math.min(Number(b.quantity || 1), Math.max(1, item.quantity)));
    const movementDate = String(b.movement_date || new Date().toISOString().slice(0, 10));
    const location = String(b.location || '').trim();
    const responsible = String(b.responsible || '').trim();
    const notes = String(b.notes || '').trim();
    const updateItemStatus = b.update_item_status !== false;

    const info = db
      .prepare(`
        INSERT INTO item_movements (
          item_id, status_type, quantity, responsible, location, notes, movement_date, is_resolved
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        item.id,
        statusType,
        qty,
        responsible,
        location,
        notes,
        movementDate,
        statusType === 'Devuelto' ? 1 : 0
      );

    if (updateItemStatus) {
      const nextLocationStatus = location ? `${statusType} - ${location}` : statusType;
      db.prepare(`
        UPDATE items SET location_status = ?, updated_at = datetime('now', 'localtime') WHERE id = ?
      `).run(nextLocationStatus, item.id);
    }

    const created = db
      .prepare(`
        SELECT m.*, i.description AS item_description, i.category_name AS item_category, i.unit AS item_unit
        FROM item_movements m
        JOIN items i ON i.id = m.item_id
        WHERE m.id = ?
      `)
      .get(info.lastInsertRowid);

    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Resolve / mark movement as returned
app.patch('/api/movements/:id/resolve', (req, res) => {
  const movement = db.prepare('SELECT * FROM item_movements WHERE id = ?').get(req.params.id);
  if (!movement) return res.status(404).json({ error: 'Movimiento no encontrado' });

  db.prepare('UPDATE item_movements SET is_resolved = 1 WHERE id = ?').run(req.params.id);

  const restoreStatus = req.body?.restore_status;
  if (restoreStatus) {
    db.prepare(`
      UPDATE items SET location_status = ?, updated_at = datetime('now', 'localtime') WHERE id = ?
    `).run(String(restoreStatus), movement.item_id);
  }

  res.json({ ok: true });
});

app.delete('/api/movements/:id', (req, res) => {
  db.prepare('DELETE FROM item_movements WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Attachments upload & delete
app.post('/api/items/:id/attachments', upload.single('file'), (req, res) => {
  const item = db.prepare('SELECT id FROM items WHERE id = ?').get(req.params.id);
  if (!item) {
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    return res.status(404).json({ error: 'Activo no encontrado' });
  }
  if (!req.file) {
    return res.status(400).json({ error: 'No se adjuntó ningún archivo.' });
  }

  const attachmentType = req.body?.attachment_type === 'factura' ? 'factura' : 'foto';
  const info = db
    .prepare(`
      INSERT INTO item_attachments (item_id, file_name, stored_name, mime_type, file_size, attachment_type)
      VALUES (?, ?, ?, ?, ?, ?)
    `)
    .run(
      item.id,
      req.file.originalname,
      req.file.filename,
      req.file.mimetype,
      req.file.size,
      attachmentType
    );

  const created = db
    .prepare('SELECT * FROM item_attachments WHERE id = ?')
    .get(info.lastInsertRowid);
  res.status(201).json(created);
});

app.delete('/api/attachments/:id', (req, res) => {
  const att = db.prepare('SELECT * FROM item_attachments WHERE id = ?').get(req.params.id);
  if (!att) return res.status(404).json({ error: 'Adjunto no encontrado' });

  const filePath = path.join(UPLOADS_DIR, att.stored_name);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);

  db.prepare('DELETE FROM item_attachments WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

// Summary & statistics
app.get('/api/stats', (_req, res) => {
  const items = db.prepare('SELECT * FROM items').all();
  const openMovements = db.prepare('SELECT * FROM item_movements WHERE is_resolved = 0').all();

  const totalItems = items.length;
  const totalUnits = items.reduce((acc, i) => acc + Number(i.quantity || 0), 0);
  const totalValuePyg = items.reduce((acc, i) => acc + Number(i.total_cost_pyg || 0), 0);

  const byCategoryMap = new Map();
  for (const cat of CATEGORIES) {
    byCategoryMap.set(cat.id, {
      category_id: cat.id,
      category_name: cat.name,
      item_types: 0,
      total_units: 0,
      total_value_pyg: 0,
      percentage: 0
    });
  }

  for (const item of items) {
    const key = item.category_id || '99';
    if (!byCategoryMap.has(key)) {
      byCategoryMap.set(key, {
        category_id: key,
        category_name: item.category_name || `${key}. Otros`,
        item_types: 0,
        total_units: 0,
        total_value_pyg: 0,
        percentage: 0
      });
    }
    const entry = byCategoryMap.get(key);
    entry.item_types += 1;
    entry.total_units += Number(item.quantity || 0);
    entry.total_value_pyg += Number(item.total_cost_pyg || 0);
  }

  const byCategory = Array.from(byCategoryMap.values()).map((c) => ({
    ...c,
    percentage: totalValuePyg > 0 ? c.total_value_pyg / totalValuePyg : 0
  }));

  const statusBreakdownMap = new Map();
  for (const item of items) {
    const s = item.location_status || 'Sin estado';
    statusBreakdownMap.set(s, (statusBreakdownMap.get(s) || 0) + 1);
  }

  const topAssets = [...items]
    .sort((a, b) => Number(b.total_cost_pyg) - Number(a.total_cost_pyg))
    .slice(0, 8);

  const inUseCount = openMovements.filter((m) =>
    ['En uso / Campo', 'En mantenimiento'].includes(m.status_type)
  ).length;
  const issueCount = openMovements.filter((m) =>
    ['Dañado / Roto', 'Perdido', 'Dado de baja'].includes(m.status_type)
  ).length;

  res.json({
    totalItems,
    totalUnits,
    totalValuePyg,
    inUseCount,
    issueCount,
    openMovementsCount: openMovements.length,
    byCategory,
    statusBreakdown: Array.from(statusBreakdownMap.entries()).map(([status, count]) => ({
      status,
      count
    })),
    topAssets
  });
});

// Serve built frontend in production
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`SHOWMEWHERE Inventario corriendo en http://localhost:${PORT}`);
  console.log(`Acceso red Wi-Fi local: ${getLocalLanUrl(PORT)}`);
});
