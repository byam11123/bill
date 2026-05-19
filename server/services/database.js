const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

// Ensure data directory exists
const dataDir = path.join(__dirname, '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, 'measurement_book.db'));

// Enable WAL mode for better concurrent read performance
db.pragma('journal_mode = WAL');

// ─── SCHEMA ──────────────────────────────────────────────────────────────────

db.exec(`
  CREATE TABLE IF NOT EXISTS mb_entries (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    boq_no      TEXT    NOT NULL,
    entry_type  TEXT    NOT NULL DEFAULT 'LBD',   -- LBD | ROAD | STEEL | NOS
    description TEXT,
    -- LBD fields
    no          REAL,
    length      REAL,
    width       REAL,
    depth       REAL,
    -- ROAD fields
    side        TEXT,
    from_ch     REAL,
    to_ch       REAL,
    thickness   REAL,
    -- STEEL fields
    bar_dia     REAL,
    spacing     REAL,
    num_bars    REAL,
    cutting_len REAL,
    unit_wt     REAL,
    -- NOS fields
    date_loc    TEXT,
    unit        TEXT,
    rate        REAL,
    -- Computed / override
    is_manual   INTEGER NOT NULL DEFAULT 0,
    quantity    REAL    NOT NULL DEFAULT 0,
    ipc_no      TEXT,               -- IPC billing assignment (e.g., IPC-22, IPC-23)
    remarks     TEXT,
    -- Workflow
    status      TEXT    NOT NULL DEFAULT 'DRAFT', -- DRAFT | SUBMITTED | APPROVED
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_mb_boq_no ON mb_entries(boq_no);
  CREATE INDEX IF NOT EXISTS idx_mb_status  ON mb_entries(status);

  -- Category mapping: BOQ No → measurement category template
  CREATE TABLE IF NOT EXISTS boq_categories (
    boq_no         TEXT PRIMARY KEY,
    category       TEXT NOT NULL DEFAULT 'GENERIC',
    data_start_row INTEGER NOT NULL DEFAULT 11,
    updated_at     TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS activity_log (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    boq_no     TEXT,
    entry_id   INTEGER,
    action     TEXT    NOT NULL,   -- CREATED | UPDATED | SUBMITTED | APPROVED | DELETED
    field      TEXT,               -- which field changed (for UPDATED)
    old_value  TEXT,
    new_value  TEXT,
    note       TEXT,
    created_at TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_log_boq_no   ON activity_log(boq_no);
  CREATE INDEX IF NOT EXISTS idx_log_entry_id ON activity_log(entry_id);

  -- BOQ Master Info imported from Google Sheets
  CREATE TABLE IF NOT EXISTS boq_items (
    id TEXT PRIMARY KEY,
    serial_no TEXT,
    boq_no TEXT NOT NULL,
    particulars TEXT,
    unit TEXT,
    boq_qty REAL DEFAULT 0,
    rate REAL DEFAULT 0,
    boq_amt REAL DEFAULT 0,
    up_to_date_qty REAL DEFAULT 0,
    this_bill_qty REAL DEFAULT 0,
    this_bill_amt REAL DEFAULT 0,
    updated_at TEXT DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_boq_items_boq_no ON boq_items(boq_no);
`);

// ─── IPC PERIOD DEFINITIONS ───────────────────────────────────────────────────

// Predefined IPC periods (update these based on your project timeline)
const IPC_PERIODS = [
  { ipc_no: 'IPC-1', from_date: '2024-01-01', to_date: '2024-01-31' },
  { ipc_no: 'IPC-2', from_date: '2024-02-01', to_date: '2024-02-29' },
  { ipc_no: 'IPC-3', from_date: '2024-03-01', to_date: '2024-03-31' },
  { ipc_no: 'IPC-4', from_date: '2024-04-01', to_date: '2024-04-30' },
  { ipc_no: 'IPC-5', from_date: '2024-05-01', to_date: '2024-05-31' },
  { ipc_no: 'IPC-6', from_date: '2024-06-01', to_date: '2024-06-30' },
  { ipc_no: 'IPC-7', from_date: '2024-07-01', to_date: '2024-07-31' },
  { ipc_no: 'IPC-8', from_date: '2024-08-01', to_date: '2024-08-31' },
  { ipc_no: 'IPC-9', from_date: '2024-09-01', to_date: '2024-09-30' },
  { ipc_no: 'IPC-10', from_date: '2024-10-01', to_date: '2024-10-31' },
  { ipc_no: 'IPC-11', from_date: '2024-11-01', to_date: '2024-11-30' },
  { ipc_no: 'IPC-12', from_date: '2024-12-01', to_date: '2024-12-31' },
  { ipc_no: 'IPC-13', from_date: '2025-01-01', to_date: '2025-01-31' },
  { ipc_no: 'IPC-14', from_date: '2025-02-01', to_date: '2025-02-28' },
  { ipc_no: 'IPC-15', from_date: '2025-03-01', to_date: '2025-03-31' },
  { ipc_no: 'IPC-16', from_date: '2025-04-01', to_date: '2025-04-30' },
  { ipc_no: 'IPC-17', from_date: '2025-05-01', to_date: '2025-05-31' },
  { ipc_no: 'IPC-18', from_date: '2025-06-01', to_date: '2025-06-30' },
  { ipc_no: 'IPC-19', from_date: '2025-07-01', to_date: '2025-07-31' },
  { ipc_no: 'IPC-20', from_date: '2025-08-01', to_date: '2025-08-31' },
  { ipc_no: 'IPC-21', from_date: '2025-09-01', to_date: '2025-09-30' },
  { ipc_no: 'IPC-22', from_date: '2025-10-01', to_date: '2025-10-31' },
  { ipc_no: 'IPC-23', from_date: '2025-11-01', to_date: '2025-11-30' },
  { ipc_no: 'IPC-24', from_date: '2025-12-01', to_date: '2025-12-31' },
  { ipc_no: 'IPC-25', from_date: '2026-01-01', to_date: '2026-01-31' },
  { ipc_no: 'IPC-26', from_date: '2026-02-01', to_date: '2026-02-28' },
  { ipc_no: 'IPC-27', from_date: '2026-03-01', to_date: '2026-03-31' },
  { ipc_no: 'IPC-28', from_date: '2026-04-01', to_date: '2026-04-30' },
  { ipc_no: 'IPC-29', from_date: '2026-05-01', to_date: '2026-05-31' },
  { ipc_no: 'IPC-30', from_date: '2026-06-01', to_date: '2026-06-30' },
];

function getIpcPeriods() {
  return IPC_PERIODS;
}

function getIpcBillingSummary(boqNo) {
  // Get all APPROVED entries for this BOQ
  const approvedEntries = db.prepare(
    `SELECT * FROM mb_entries WHERE boq_no = ? AND status = 'APPROVED' AND quantity > 0 ORDER BY id ASC`
  ).all(boqNo);

  // Group by IPC No. and sum quantities
  const ipcSummary = {};

  approvedEntries.forEach(entry => {
    const ipc = entry.ipc_no || 'Unassigned';
    if (!ipcSummary[ipc]) {
      ipcSummary[ipc] = { ipc_no: ipc, from_date: null, to_date: null, quantity: 0, entry_count: 0 };
    }
    ipcSummary[ipc].quantity += entry.quantity;
    ipcSummary[ipc].entry_count += 1;
  });

  // Enrich with IPC period dates
  const enrichedSummary = Object.values(ipcSummary).map(s => {
    const period = IPC_PERIODS.find(p => p.ipc_no === s.ipc_no);
    return {
      ...s,
      from_date: period ? period.from_date : '—',
      to_date: period ? period.to_date : '—',
    };
  });

  // Sort by IPC number
  enrichedSummary.sort((a, b) => {
    const numA = parseInt(a.ipc_no.replace('IPC-', '')) || 0;
    const numB = parseInt(b.ipc_no.replace('IPC-', '')) || 0;
    return numA - numB;
  });

  const totalQty = enrichedSummary.reduce((sum, s) => sum + s.quantity, 0);

  return { summary: enrichedSummary, total_quantity: totalQty };
}

// ─── HELPERS ─────────────────────────────────────────────────────────────────

function log(boqNo, entryId, action, field, oldValue, newValue, note) {
  db.prepare(`
    INSERT INTO activity_log (boq_no, entry_id, action, field, old_value, new_value, note)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    boqNo || null,
    entryId || null,
    action,
    field || null,
    oldValue != null ? String(oldValue) : null,
    newValue != null ? String(newValue) : null,
    note || null
  );
}

function calcQuantity(entry) {
  if (entry.is_manual) return entry.quantity;

  switch (entry.entry_type) {
    case 'LBD':
      return (entry.no || 0) * (entry.length || 0) * (entry.width || 0) * (entry.depth || 0);
    case 'ROAD':
      return (entry.to_ch - entry.from_ch) * (entry.width || 0) * (entry.thickness || 0);
    case 'STEEL': {
      const totalLen = (entry.num_bars || 0) * (entry.cutting_len || 0);
      return totalLen * (entry.unit_wt || 0);
    }
    case 'NOS':
      return entry.quantity;
    default:
      return entry.quantity;
  }
}

// ─── CHAINAGE OVERLAP CHECK ───────────────────────────────────────────────────

function checkChainageOverlap(boqNo, fromCh, toCh, side, excludeId) {
  let query = `SELECT * FROM mb_entries WHERE boq_no = ? AND entry_type = 'ROAD' AND status != 'DELETED'`;
  const params = [boqNo];

  if (excludeId) {
    query += ` AND id != ?`;
    params.push(excludeId);
  }
  if (side) {
    query += ` AND side = ?`;
    params.push(side);
  }

  const existing = db.prepare(query).all(...params);
  const overlaps = existing.filter(r =>
    r.from_ch < toCh && r.to_ch > fromCh
  );
  return overlaps;
}

// ─── MB ENTRIES API ───────────────────────────────────────────────────────────

function getMbEntries(boqNo, includeDeleted = false) {
  let q = `SELECT * FROM mb_entries WHERE boq_no = ?`;
  if (!includeDeleted) q += ` AND status != 'DELETED'`;
  q += ` ORDER BY id ASC`;
  return db.prepare(q).all(boqNo);
}

function getMbSummary(boqNo) {
  const entries = getMbEntries(boqNo);
  const approved = entries.filter(e => e.status === 'APPROVED').reduce((s, e) => s + e.quantity, 0);
  const submitted = entries.filter(e => e.status === 'SUBMITTED').reduce((s, e) => s + e.quantity, 0);
  const draft = entries.filter(e => e.status === 'DRAFT').reduce((s, e) => s + e.quantity, 0);
  return { approved, submitted, draft, total: approved + submitted + draft };
}

function createMbEntry(boqNo, data) {
  // Validation
  if (!boqNo) throw new Error('boq_no is required');
  if (data.entry_type === 'ROAD') {
    const from = parseFloat(data.from_ch);
    const to = parseFloat(data.to_ch);
    if (isNaN(from) || isNaN(to) || to <= from) {
      throw new Error(`Chainage validation failed: "To" (${to}) must be greater than "From" (${from})`);
    }
    const overlaps = checkChainageOverlap(boqNo, from, to, data.side);
    if (overlaps.length > 0) {
      const o = overlaps[0];
      throw new Error(
        `Chainage overlap detected! Entry #${o.id} already covers ${o.from_ch}–${o.to_ch} (${o.side || 'B/S'}). ` +
        `Your entry ${from}–${to} conflicts with it.`
      );
    }
  }

  // Compute quantity
  const tempEntry = { ...data, is_manual: data.is_manual ? 1 : 0 };
  const qty = calcQuantity(tempEntry);

  const stmt = db.prepare(`
    INSERT INTO mb_entries (
      boq_no, entry_type, description,
      no, length, width, depth,
      side, from_ch, to_ch, thickness,
      bar_dia, spacing, num_bars, cutting_len, unit_wt,
      date_loc, unit, rate,
      is_manual, quantity, ipc_no, remarks, status
    ) VALUES (
      @boq_no, @entry_type, @description,
      @no, @length, @width, @depth,
      @side, @from_ch, @to_ch, @thickness,
      @bar_dia, @spacing, @num_bars, @cutting_len, @unit_wt,
      @date_loc, @unit, @rate,
      @is_manual, @quantity, @ipc_no, @remarks, 'DRAFT'
    )
  `);

  const result = stmt.run({
    boq_no: boqNo,
    entry_type: data.entry_type || 'LBD',
    description: data.description || null,
    no: parseFloat(data.no) || null,
    length: parseFloat(data.length) || null,
    width: parseFloat(data.width) || null,
    depth: parseFloat(data.depth) || null,
    side: data.side || null,
    from_ch: parseFloat(data.from_ch) || null,
    to_ch: parseFloat(data.to_ch) || null,
    thickness: parseFloat(data.thickness) || null,
    bar_dia: parseFloat(data.bar_dia) || null,
    spacing: parseFloat(data.spacing) || null,
    num_bars: parseFloat(data.num_bars) || null,
    cutting_len: parseFloat(data.cutting_len) || null,
    unit_wt: parseFloat(data.unit_wt) || null,
    date_loc: data.date_loc || null,
    unit: data.unit || null,
    rate: parseFloat(data.rate) || null,
    is_manual: data.is_manual ? 1 : 0,
    quantity: qty,
    ipc_no: data.ipc_no || null,
    remarks: data.remarks || null,
  });

  log(boqNo, result.lastInsertRowid, 'CREATED', null, null, qty,
    `New ${data.entry_type || 'LBD'} entry: "${data.description || ''}"`);

  return db.prepare('SELECT * FROM mb_entries WHERE id = ?').get(result.lastInsertRowid);
}

function updateMbEntry(id, data) {
  const existing = db.prepare('SELECT * FROM mb_entries WHERE id = ?').get(id);
  if (!existing) throw new Error('Entry not found');
  if (existing.status !== 'DRAFT') throw new Error('Only DRAFT entries can be edited');

  const merged = { ...existing, ...data, is_manual: data.is_manual ? 1 : 0 };
  const qty = calcQuantity(merged);

  if (merged.entry_type === 'ROAD') {
    const from = parseFloat(merged.from_ch);
    const to = parseFloat(merged.to_ch);
    if (to <= from) throw new Error(`To Chainage must be greater than From Chainage`);
    const overlaps = checkChainageOverlap(existing.boq_no, from, to, merged.side, id);
    if (overlaps.length > 0) {
      const o = overlaps[0];
      throw new Error(`Chainage overlap with entry #${o.id} (${o.from_ch}–${o.to_ch})`);
    }
  }

  // Log individual field changes
  ['description', 'no', 'length', 'width', 'depth', 'from_ch', 'to_ch', 'quantity'].forEach(f => {
    if (data[f] !== undefined && data[f] != existing[f]) {
      log(existing.boq_no, id, 'UPDATED', f, existing[f], data[f]);
    }
  });

  db.prepare(`
    UPDATE mb_entries SET
      description = @description,
      no = @no, length = @length, width = @width, depth = @depth,
      side = @side, from_ch = @from_ch, to_ch = @to_ch, thickness = @thickness,
      bar_dia = @bar_dia, spacing = @spacing, num_bars = @num_bars,
      cutting_len = @cutting_len, unit_wt = @unit_wt,
      date_loc = @date_loc, unit = @unit, rate = @rate,
      is_manual = @is_manual, quantity = @quantity, ipc_no = @ipc_no, remarks = @remarks,
      updated_at = datetime('now')
    WHERE id = @id
  `).run({ ...merged, quantity: qty, id });

  return db.prepare('SELECT * FROM mb_entries WHERE id = ?').get(id);
}

function submitMbEntry(id) {
  const entry = db.prepare('SELECT * FROM mb_entries WHERE id = ?').get(id);
  if (!entry) throw new Error('Entry not found');
  if (entry.status !== 'DRAFT') throw new Error('Only DRAFT entries can be submitted');

  db.prepare(`UPDATE mb_entries SET status = 'SUBMITTED', updated_at = datetime('now') WHERE id = ?`).run(id);
  log(entry.boq_no, id, 'SUBMITTED', 'status', 'DRAFT', 'SUBMITTED');
  return db.prepare('SELECT * FROM mb_entries WHERE id = ?').get(id);
}

function approveMbEntry(id) {
  const entry = db.prepare('SELECT * FROM mb_entries WHERE id = ?').get(id);
  if (!entry) throw new Error('Entry not found');
  if (entry.status !== 'SUBMITTED') throw new Error('Only SUBMITTED entries can be approved');

  db.prepare(`UPDATE mb_entries SET status = 'APPROVED', updated_at = datetime('now') WHERE id = ?`).run(id);
  log(entry.boq_no, id, 'APPROVED', 'status', 'SUBMITTED', 'APPROVED');
  return db.prepare('SELECT * FROM mb_entries WHERE id = ?').get(id);
}

function deleteMbEntry(id) {
  const entry = db.prepare('SELECT * FROM mb_entries WHERE id = ?').get(id);
  if (!entry) throw new Error('Entry not found');
  if (entry.status !== 'DRAFT') throw new Error('Only DRAFT entries can be deleted');

  db.prepare(`UPDATE mb_entries SET status = 'DELETED', updated_at = datetime('now') WHERE id = ?`).run(id);
  log(entry.boq_no, id, 'DELETED', null, entry.status, 'DELETED');
  return { success: true };
}

function getActivityLog(boqNo, limit = 50) {
  if (boqNo) {
    return db.prepare(
      'SELECT * FROM activity_log WHERE boq_no = ? ORDER BY id DESC LIMIT ?'
    ).all(boqNo, limit);
  }
  return db.prepare('SELECT * FROM activity_log ORDER BY id DESC LIMIT ?').all(limit);
}

// ─── BOQ MASTER FUNCTIONS ─────────────────────────────────────────────────────

function importBoqItems(items) {
  const insert = db.prepare(`
    INSERT INTO boq_items (
      id, serial_no, boq_no, particulars, unit,
      boq_qty, rate, boq_amt, up_to_date_qty, this_bill_qty, this_bill_amt, updated_at
    ) VALUES (
      @id, @serialNo, @boqNo, @particulars, @unit,
      @boqQty, @rate, @boqAmt, @upToDateQty, @thisBillQty, @thisBillAmt, datetime('now')
    )
    ON CONFLICT(id) DO UPDATE SET
      serial_no = excluded.serial_no,
      boq_no = excluded.boq_no,
      particulars = excluded.particulars,
      unit = excluded.unit,
      boq_qty = excluded.boq_qty,
      rate = excluded.rate,
      boq_amt = excluded.boq_amt,
      up_to_date_qty = excluded.up_to_date_qty,
      this_bill_qty = excluded.this_bill_qty,
      this_bill_amt = excluded.this_bill_amt,
      updated_at = datetime('now')
  `);

  const importMany = db.transaction((itemArray) => {
    for (const item of itemArray) insert.run(item);
  });
  importMany(items);
  return { success: true, count: items.length };
}

function getLocalBoqItems() {
  const rows = db.prepare('SELECT * FROM boq_items ORDER BY rowid ASC').all();
  // Map back to camelCase to match what the frontend expects
  return rows.map(r => ({
    id: r.id,
    serialNo: r.serial_no,
    boqNo: r.boq_no,
    particulars: r.particulars,
    unit: r.unit,
    boqQty: r.boq_qty,
    rate: r.rate,
    boqAmt: r.boq_amt,
    upToDateQty: r.up_to_date_qty,
    thisBillQty: r.this_bill_qty,
    thisBillAmt: r.this_bill_amt,
  }));
}

// ─── CATEGORY FUNCTIONS ───────────────────────────────────────────────────────

function getBoqCategory(boqNo) {
  return db.prepare('SELECT * FROM boq_categories WHERE boq_no = ?').get(boqNo) || null;
}

function setBoqCategory(boqNo, category, dataStartRow) {
  db.prepare(`
    INSERT INTO boq_categories (boq_no, category, data_start_row, updated_at)
    VALUES (?, ?, ?, datetime('now'))
    ON CONFLICT(boq_no) DO UPDATE SET
      category = excluded.category,
      data_start_row = excluded.data_start_row,
      updated_at = datetime('now')
  `).run(boqNo, category, dataStartRow || 11);
  log(boqNo, null, 'UPDATED', 'category', null, category, `Category set to ${category}`);
  return db.prepare('SELECT * FROM boq_categories WHERE boq_no = ?').get(boqNo);
}

function getAllBoqCategories() {
  return db.prepare('SELECT * FROM boq_categories').all();
}

module.exports = {
  getMbEntries,
  getMbSummary,
  createMbEntry,
  updateMbEntry,
  submitMbEntry,
  approveMbEntry,
  deleteMbEntry,
  getActivityLog,
  getIpcPeriods,
  getIpcBillingSummary,
  getBoqCategory,
  setBoqCategory,
  getAllBoqCategories,
  importBoqItems,
  getLocalBoqItems,
};
