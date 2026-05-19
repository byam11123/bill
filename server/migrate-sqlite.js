const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, 'erp_billing.db'));
db.pragma('journal_mode = WAL');

console.log('Running SQLite Migrations...');

// 001 - Projects
db.exec(`
  CREATE TABLE IF NOT EXISTS projects (
    project_id        TEXT PRIMARY KEY,
    name              TEXT NOT NULL,
    client            TEXT NOT NULL,
    contractor        TEXT NOT NULL,
    agreement_no      TEXT NOT NULL UNIQUE,
    system_tender_no  TEXT,
    nit_no            TEXT,
    pac_amount        REAL NOT NULL,
    contract_amount   REAL NOT NULL,
    contract_rate_pct REAL,
    tender_type       TEXT DEFAULT 'item_rate' CHECK (tender_type IN ('item_rate', 'lump_sum')),
    start_date        TEXT NOT NULL,
    completion_date   TEXT NOT NULL,
    time_allowed_months INTEGER,
    funding_type      TEXT DEFAULT 'state' CHECK (funding_type IN ('state', 'adb', 'central', 'other')),
    consultant_name   TEXT,
    consultant_agreement_no TEXT,
    status            TEXT DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'completed', 'terminated')),
    created_at        TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at        TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);
console.log('✅ Created projects table');

// 002 - BOQ Items
db.exec(`
  CREATE TABLE IF NOT EXISTS boq_items (
    boq_id          TEXT PRIMARY KEY,
    project_id      TEXT NOT NULL REFERENCES projects(project_id) ON DELETE RESTRICT,
    bill_no         INTEGER NOT NULL,
    bill_name       TEXT NOT NULL,
    serial_no       INTEGER NOT NULL,
    item_code       TEXT,
    description     TEXT NOT NULL,
    unit            TEXT NOT NULL,
    boq_quantity    REAL NOT NULL,
    sor_rate        REAL NOT NULL,
    contract_rate   REAL, -- Will be computed by application
    boq_amount      REAL,
    is_variation    INTEGER DEFAULT 0,
    variation_ref   TEXT,
    created_at      TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);
console.log('✅ Created boq_items table');

// 003 - Price Index Base
db.exec(`
  CREATE TABLE IF NOT EXISTS price_index_base (
    base_id           TEXT PRIMARY KEY,
    project_id        TEXT NOT NULL UNIQUE REFERENCES projects(project_id) ON DELETE RESTRICT,
    base_date         TEXT NOT NULL,
    pl_labour_pct     REAL NOT NULL DEFAULT 25.00,
    pc_cement_pct     REAL NOT NULL DEFAULT 5.00,
    ps_steel_pct      REAL NOT NULL DEFAULT 5.00,
    pb_bitumen_pct    REAL NOT NULL DEFAULT 10.00,
    pf_pol_pct        REAL NOT NULL DEFAULT 10.00,
    pm_materials_pct  REAL NOT NULL DEFAULT 45.00,
    labour_lo         REAL NOT NULL,
    cement_co         REAL NOT NULL,
    steel_so          REAL NOT NULL,
    bitumen_bo        REAL NOT NULL,
    pol_fo            REAL NOT NULL,
    materials_mo      REAL NOT NULL,
    created_at        TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);
console.log('✅ Created price_index_base table');

// 004 - IPC Bills
db.exec(`
  CREATE TABLE IF NOT EXISTS ipc_bills (
    ipc_id                TEXT PRIMARY KEY,
    project_id            TEXT NOT NULL REFERENCES projects(project_id) ON DELETE RESTRICT,
    ipc_number            INTEGER NOT NULL,
    period_from           TEXT NOT NULL,
    period_to             TEXT NOT NULL,
    work_done_upto_date   REAL DEFAULT 0,
    work_done_prev_bill   REAL DEFAULT 0,
    work_done_this_bill   REAL DEFAULT 0,
    escalation_upto_date  REAL DEFAULT 0,
    escalation_prev_bill  REAL DEFAULT 0,
    escalation_this_bill  REAL DEFAULT 0,
    variation_upto_date   REAL DEFAULT 0,
    variation_prev_bill   REAL DEFAULT 0,
    variation_this_bill   REAL DEFAULT 0,
    gst_diff_upto_date    REAL DEFAULT 0,
    mobilization_advance  REAL DEFAULT 0,
    machinery_advance     REAL DEFAULT 0,
    advance_recovery      REAL DEFAULT 0,
    withheld_this_ipc     REAL DEFAULT 0,
    released_from_prev    REAL DEFAULT 0,
    gross_upto_date       REAL DEFAULT 0,
    gross_prev_bill       REAL DEFAULT 0,
    net_this_bill         REAL DEFAULT 0,
    total_deductions      REAL DEFAULT 0,
    cheque_amount         REAL DEFAULT 0,
    cheque_amount_words   TEXT,
    status                TEXT DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'under_review', 'approved', 'paid', 'returned')),
    bill_form_no          TEXT,
    created_by            TEXT,
    created_at            TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at            TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(project_id, ipc_number)
  );
`);
console.log('✅ Created ipc_bills table');

// 005 - IPC Line Items
db.exec(`
  CREATE TABLE IF NOT EXISTS ipc_line_items (
    line_id             TEXT PRIMARY KEY,
    ipc_id              TEXT NOT NULL REFERENCES ipc_bills(ipc_id) ON DELETE CASCADE,
    boq_id              TEXT NOT NULL REFERENCES boq_items(boq_id) ON DELETE RESTRICT,
    qty_upto_date       REAL NOT NULL DEFAULT 0,
    qty_prev_bill       REAL NOT NULL DEFAULT 0,
    qty_this_bill       REAL, -- Computed locally
    rate_applied        REAL NOT NULL,
    amount_upto_date    REAL,
    amount_prev_bill    REAL,
    amount_this_bill    REAL,
    rate_type           TEXT DEFAULT 'contract' CHECK (rate_type IN ('contract', 'provisional', 'variation')),
    mb_references       TEXT, -- JSON strings
    created_at          TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(ipc_id, boq_id)
  );
`);
console.log('✅ Created ipc_line_items table');

// 006 - Escalation Entries
db.exec(`
  CREATE TABLE IF NOT EXISTS escalation_entries (
    esc_id              TEXT PRIMARY KEY,
    ipc_id              TEXT NOT NULL REFERENCES ipc_bills(ipc_id) ON DELETE CASCADE,
    month_date          TEXT NOT NULL,
    r_value             REAL NOT NULL DEFAULT 0,
    secured_advance     REAL DEFAULT 0,
    secured_advance_rec REAL DEFAULT 0,
    labour_li           REAL,
    cement_ci           REAL,
    steel_si            REAL,
    bitumen_bi          REAL,
    pol_fi              REAL,
    materials_mi        REAL,
    index_status        TEXT DEFAULT 'provisional' CHECK (index_status IN ('provisional', 'final')),
    vl_labour           REAL,
    vc_cement           REAL,
    vs_steel            REAL,
    vb_bitumen          REAL,
    vf_pol              REAL,
    vm_materials        REAL,
    total_escalation    REAL,
    created_at          TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at          TEXT DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(ipc_id, month_date)
  );
`);
console.log('✅ Created escalation_entries table');

// 007 - Deductions
db.exec(`
  CREATE TABLE IF NOT EXISTS deductions (
    ded_id                TEXT PRIMARY KEY,
    ipc_id                TEXT NOT NULL UNIQUE REFERENCES ipc_bills(ipc_id) ON DELETE CASCADE,
    retention_money       REAL DEFAULT 0,
    royalty               REAL DEFAULT 0,
    income_tax            REAL DEFAULT 0,
    karmkar_tax           REAL DEFAULT 0,
    cost_of_bill_form     REAL  DEFAULT 0,
    key_person_penalty    REAL DEFAULT 0,
    sgst                  REAL DEFAULT 0,
    cgst                  REAL DEFAULT 0,
    withheld_dbm_bc       REAL DEFAULT 0,
    withheld_pqc          REAL DEFAULT 0,
    other_deductions      REAL DEFAULT 0,
    other_description     TEXT,
    total_deductions      REAL DEFAULT 0,
    created_at            TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at            TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);
console.log('✅ Created deductions table');

// 008 - Approval Log
db.exec(`
  CREATE TABLE IF NOT EXISTS approval_log (
    log_id            TEXT PRIMARY KEY,
    ipc_id            TEXT NOT NULL REFERENCES ipc_bills(ipc_id) ON DELETE CASCADE,
    approver_role     TEXT NOT NULL CHECK (approver_role IN ('SE', 'SDO', 'DAO', 'EE', 'PD')),
    approver_name     TEXT NOT NULL,
    approver_division TEXT,
    action            TEXT NOT NULL CHECK (action IN ('submitted', 'approved', 'returned', 'withheld', 'passed')),
    amount_passed     REAL,
    remarks           TEXT,
    digital_signature TEXT,
    action_at         TEXT DEFAULT CURRENT_TIMESTAMP,
    created_at        TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);
console.log('✅ Created approval_log table');

// 009 - Measurement Books
db.exec(`
  CREATE TABLE IF NOT EXISTS measurement_books (
    mb_id             TEXT PRIMARY KEY,
    project_id        TEXT NOT NULL REFERENCES projects(project_id) ON DELETE RESTRICT,
    boq_id            TEXT NOT NULL REFERENCES boq_items(boq_id) ON DELETE RESTRICT,
    ipc_id            TEXT REFERENCES ipc_bills(ipc_id),
    mb_number         TEXT NOT NULL,
    page_from         INTEGER,
    page_to           INTEGER,
    measurement_date  TEXT NOT NULL,
    location_desc     TEXT,
    quantity          REAL NOT NULL,
    unit              TEXT,
    verified_by_are   INTEGER DEFAULT 0,
    verified_by_re    INTEGER DEFAULT 0,
    are_name          TEXT,
    re_name           TEXT,
    notes             TEXT,
    created_at        TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);
console.log('✅ Created measurement_books table');

// 010 - Users
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    user_id       TEXT PRIMARY KEY,
    name          TEXT NOT NULL,
    email         TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role          TEXT NOT NULL CHECK (role IN ('SE', 'SDO', 'DAO', 'EE', 'PD', 'admin', 'viewer')),
    division      TEXT,
    project_ids   TEXT, -- JSON array of project UUID strings
    is_active     INTEGER DEFAULT 1,
    created_at    TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);
console.log('✅ Created users table');

console.log('✅ All migrations completed successfully.');
