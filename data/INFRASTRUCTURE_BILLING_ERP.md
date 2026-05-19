# Infrastructure Billing ERP — Full System Specification
> Built for M/s Barbrik Project Limited · CGPWD & ADB-funded road projects · Chhattisgarh

---

## 0. Context: What This Replaces

Two Excel billing sheets were analyzed as the source of truth for this spec:

| File | Project | IPC No. | Contract Value |
|------|---------|---------|---------------|
| `RA_12_RLD_Final_Escallation_Final.xlsx` | Ara-Kundi-Dakai + Raghunathpur-Lundra-Dhaurpur Road, Surguja | IPC-11 (Escalation) | ₹37.18 Cr |
| `Rajib_IPC-30__1___2_.xlsx` | Jaijaipur-Malkharoda-Gobrabhata Road, PKG-25 | IPC-30 | ₹84.82 Cr |

### Critical problems in the Excel sheets (build to solve ALL of these):

1. `#REF!` errors throughout Bill Summary, Price Adjustment, and Month-Wise Workdone sheets
2. Dates stored as Excel serial numbers (e.g., `44476`, `45200`) — not human-readable
3. Escalation formulas (Vl, Vc, Vs, Vb, Vf, Vm per Clause 11C) hardcoded with no auditability
4. IPC certificate and BOQ sheet don't cross-reconcile automatically
5. Provisional rates (`Provisional Rate` text inline) have no automated flag or reminder
6. Measurement Books tracked manually across physical books and page numbers
7. 9 deduction types (Retention, Royalty, IT 2%, Karmkar 1%, SGST, CGST, Withheld, etc.) computed manually
8. No version control — each IPC is a separate file with no carry-forward link
9. Approval chain (SE → SDO → DAO → EE → PD) is physical signatures with no digital audit trail
10. Materials consumption sheet disconnected from billing quantities

---

## 1. Technology Stack

```
Backend:    Node.js (Express) or Python (FastAPI) — choose based on team preference
Database:   PostgreSQL 15+ (with computed columns, triggers, and row-level security)
Frontend:   React 18 + TypeScript + Tailwind CSS
Auth:       JWT with role-based access (5 roles: SE, SDO, DAO, EE, PD)
PDF:        Puppeteer (Node) or WeasyPrint (Python) for IPC certificate generation
Hosting:    Any VPS (DigitalOcean / AWS EC2 / on-premise)
```

---

## 2. Database Schema

### 2.1 `projects` table

```sql
CREATE TABLE projects (
  project_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name              TEXT NOT NULL,
  client            TEXT NOT NULL,                          -- e.g. "Chhattisgarh Road & Infrastructure Development Corporation"
  contractor        TEXT NOT NULL,                          -- e.g. "M/s Barbrik Project Limited"
  agreement_no      VARCHAR(50) NOT NULL UNIQUE,            -- e.g. "156/2021-2022"
  system_tender_no  VARCHAR(50),
  nit_no            VARCHAR(100),
  pac_amount        NUMERIC(15,2) NOT NULL,                 -- Put to Tender value in Rs.
  contract_amount   NUMERIC(15,2) NOT NULL,                 -- Agreed contract value
  contract_rate_pct NUMERIC(8,4),                           -- e.g. -22.99 for 22.99% Below SOR
  tender_type       VARCHAR(30) DEFAULT 'item_rate',        -- 'item_rate' or 'lump_sum'
  start_date        DATE NOT NULL,                          -- Date of commencement (never serial numbers)
  completion_date   DATE NOT NULL,                          -- Contractual completion date
  time_allowed_months INT,
  funding_type      VARCHAR(20) DEFAULT 'state'             -- 'state', 'adb', 'central'
    CHECK (funding_type IN ('state', 'adb', 'central', 'other')),
  consultant_name   TEXT,
  consultant_agreement_no VARCHAR(100),
  status            VARCHAR(20) DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'completed', 'terminated')),
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);
```

### 2.2 `boq_items` table

```sql
CREATE TABLE boq_items (
  boq_id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id      UUID NOT NULL REFERENCES projects(project_id) ON DELETE RESTRICT,
  bill_no         SMALLINT NOT NULL,                        -- Bill group number (1=Site Clearance, 2=Earthwork, etc.)
  bill_name       TEXT NOT NULL,                            -- e.g. "Site Clearance and Dismantling"
  serial_no       SMALLINT NOT NULL,                        -- Sl. No. within the bill
  item_code       VARCHAR(30),                              -- SOR item code e.g. "2.3", "3.12"
  description     TEXT NOT NULL,                            -- Full item description
  unit            VARCHAR(30) NOT NULL,                     -- e.g. "cum", "sqm", "each", "km", "MT"
  boq_quantity    NUMERIC(14,3) NOT NULL,
  sor_rate        NUMERIC(14,4) NOT NULL,                   -- Schedule of Rates rate
  contract_rate   NUMERIC(14,4) GENERATED ALWAYS AS        -- Auto-computed from SOR and contract %
    (sor_rate * (1 + contract_rate_pct / 100.0)) STORED,   -- Requires join; use trigger instead
  boq_amount      NUMERIC(16,2),                            -- boq_quantity × contract_rate
  is_variation    BOOLEAN DEFAULT FALSE,                    -- TRUE for variation/extra items
  variation_ref   TEXT,                                     -- Reference order for variation items
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_boq_project ON boq_items(project_id);
CREATE INDEX idx_boq_bill_no ON boq_items(project_id, bill_no);
```

> **Note for Claude Code:** `contract_rate` cannot be a pure generated column because it needs `projects.contract_rate_pct`. Use a trigger that fires on INSERT/UPDATE of `boq_items` or compute it in application layer.

### 2.3 `price_index_base` table

```sql
-- Stores the BASE DATE indices for each project (Lo, Co, So, Bo, Fo, Mo in Clause 11C)
CREATE TABLE price_index_base (
  base_id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id        UUID NOT NULL REFERENCES projects(project_id) ON DELETE RESTRICT,
  base_date         DATE NOT NULL,                          -- NIT/tender base date
  -- Component weights (must sum to 100 across all Px values)
  pl_labour_pct     NUMERIC(5,2) NOT NULL DEFAULT 25.00,   -- Pl = 25%
  pc_cement_pct     NUMERIC(5,2) NOT NULL DEFAULT 5.00,    -- Pc = 5%
  ps_steel_pct      NUMERIC(5,2) NOT NULL DEFAULT 5.00,    -- Ps = 5%
  pb_bitumen_pct    NUMERIC(5,2) NOT NULL DEFAULT 10.00,   -- Pb = 10%
  pf_pol_pct        NUMERIC(5,2) NOT NULL DEFAULT 10.00,   -- Pf = 10%
  pm_materials_pct  NUMERIC(5,2) NOT NULL DEFAULT 45.00,   -- Pm = 45%
  -- Base indices (Lo, Co, So, Bo, Fo, Mo)
  labour_lo         NUMERIC(10,2) NOT NULL,
  cement_co         NUMERIC(10,2) NOT NULL,
  steel_so          NUMERIC(10,2) NOT NULL,
  bitumen_bo        NUMERIC(12,2) NOT NULL,                 -- Bitumen rate (higher magnitude)
  pol_fo            NUMERIC(10,2) NOT NULL,
  materials_mo      NUMERIC(10,2) NOT NULL,
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(project_id)                                        -- One base record per project
);
```

### 2.4 `ipc_bills` table

```sql
CREATE TABLE ipc_bills (
  ipc_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id            UUID NOT NULL REFERENCES projects(project_id) ON DELETE RESTRICT,
  ipc_number            SMALLINT NOT NULL,
  period_from           DATE NOT NULL,
  period_to             DATE NOT NULL,

  -- Work done amounts (all auto-computed from ipc_line_items via trigger/view)
  work_done_upto_date   NUMERIC(16,2) DEFAULT 0,
  work_done_prev_bill   NUMERIC(16,2) DEFAULT 0,
  work_done_this_bill   NUMERIC(16,2) DEFAULT 0,

  -- Escalation (from escalation_entries)
  escalation_upto_date  NUMERIC(16,2) DEFAULT 0,
  escalation_prev_bill  NUMERIC(16,2) DEFAULT 0,
  escalation_this_bill  NUMERIC(16,2) DEFAULT 0,

  -- Variation items
  variation_upto_date   NUMERIC(16,2) DEFAULT 0,
  variation_prev_bill   NUMERIC(16,2) DEFAULT 0,
  variation_this_bill   NUMERIC(16,2) DEFAULT 0,

  -- GST/legislation change (Clause 13.7)
  gst_diff_upto_date    NUMERIC(16,2) DEFAULT 0,

  -- Advances
  mobilization_advance  NUMERIC(16,2) DEFAULT 0,
  machinery_advance     NUMERIC(16,2) DEFAULT 0,
  advance_recovery      NUMERIC(16,2) DEFAULT 0,

  -- Withheld amounts
  withheld_this_ipc     NUMERIC(16,2) DEFAULT 0,
  released_from_prev    NUMERIC(16,2) DEFAULT 0,

  -- Computed: total_gross = work_done + escalation + variation + gst_diff
  --           + mobilization_advance + machinery_advance - advance_recovery
  gross_upto_date       NUMERIC(16,2) DEFAULT 0,           -- Updated by trigger
  gross_prev_bill       NUMERIC(16,2) DEFAULT 0,           -- Pulled from previous IPC automatically
  net_this_bill         NUMERIC(16,2) DEFAULT 0,           -- gross_upto_date - gross_prev_bill

  -- Deductions (aggregated from deductions table)
  total_deductions      NUMERIC(16,2) DEFAULT 0,

  -- Final cheque
  cheque_amount         NUMERIC(16,2) DEFAULT 0,           -- net_this_bill - total_deductions
  cheque_amount_words   TEXT,                              -- Auto-generated in application layer

  status                VARCHAR(20) DEFAULT 'draft'
    CHECK (status IN ('draft', 'submitted', 'under_review', 'approved', 'paid', 'returned')),

  bill_form_no          VARCHAR(50),
  created_by            UUID,                              -- References users table
  created_at            TIMESTAMPTZ DEFAULT NOW(),
  updated_at            TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(project_id, ipc_number)
);

CREATE INDEX idx_ipc_project ON ipc_bills(project_id);
CREATE INDEX idx_ipc_status  ON ipc_bills(project_id, status);
```

> **IMPORTANT for Claude Code:** When a new IPC is created, the application MUST:
> 1. Find the previous IPC (`ipc_number - 1`) for the same project
> 2. Set `work_done_prev_bill = previous_ipc.work_done_upto_date`
> 3. Set `escalation_prev_bill = previous_ipc.escalation_upto_date`
> 4. Set `gross_prev_bill = previous_ipc.gross_upto_date`
> This eliminates the manual carry-forward error from Excel.

### 2.5 `ipc_line_items` table

```sql
CREATE TABLE ipc_line_items (
  line_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ipc_id              UUID NOT NULL REFERENCES ipc_bills(ipc_id) ON DELETE CASCADE,
  boq_id              UUID NOT NULL REFERENCES boq_items(boq_id) ON DELETE RESTRICT,

  -- Quantities
  qty_upto_date       NUMERIC(14,3) NOT NULL DEFAULT 0,
  qty_prev_bill       NUMERIC(14,3) NOT NULL DEFAULT 0,    -- Auto-filled from previous IPC
  qty_this_bill       NUMERIC(14,3) GENERATED ALWAYS AS (qty_upto_date - qty_prev_bill) STORED,

  -- Amounts
  rate_applied        NUMERIC(14,4) NOT NULL,              -- contract_rate or provisional_rate
  amount_upto_date    NUMERIC(16,2) GENERATED ALWAYS AS (qty_upto_date * rate_applied) STORED,
  amount_prev_bill    NUMERIC(16,2) GENERATED ALWAYS AS (qty_prev_bill * rate_applied) STORED,
  amount_this_bill    NUMERIC(16,2) GENERATED ALWAYS AS (qty_this_bill * rate_applied) STORED,

  rate_type           VARCHAR(20) DEFAULT 'contract'
    CHECK (rate_type IN ('contract', 'provisional', 'variation')),

  -- Measurement book linkage
  mb_references       JSONB,                               -- Array of {mb_number, page_from, page_to}

  created_at          TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(ipc_id, boq_id)
);

CREATE INDEX idx_line_ipc ON ipc_line_items(ipc_id);
CREATE INDEX idx_line_boq ON ipc_line_items(boq_id);
```

### 2.6 `escalation_entries` table

```sql
-- One row per month per IPC (matches Month-Wise breakdown in Excel Price Adjustment sheets)
CREATE TABLE escalation_entries (
  esc_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ipc_id              UUID NOT NULL REFERENCES ipc_bills(ipc_id) ON DELETE CASCADE,
  month_date          DATE NOT NULL,                        -- First day of the month, always a DATE

  -- R = Value of work done in this month (from month-wise workdone)
  r_value             NUMERIC(16,2) NOT NULL DEFAULT 0,
  secured_advance     NUMERIC(16,2) DEFAULT 0,
  secured_advance_rec NUMERIC(16,2) DEFAULT 0,
  -- R used in formula = r_value - secured_advance + secured_advance_rec
  r_for_formula       NUMERIC(16,2) GENERATED ALWAYS AS
    (r_value - secured_advance + secured_advance_rec) STORED,

  -- Current month indices (Li, Ci, Si, Bi, Fi, Mi)
  labour_li           NUMERIC(10,2),
  cement_ci           NUMERIC(10,2),
  steel_si            NUMERIC(10,2),
  bitumen_bi          NUMERIC(12,2),
  pol_fi              NUMERIC(10,2),
  materials_mi        NUMERIC(10,2),

  -- Index status
  index_status        VARCHAR(20) DEFAULT 'provisional'
    CHECK (index_status IN ('provisional', 'final')),

  -- Escalation amounts — computed in application layer using Clause 11C formula:
  -- Vl = 0.85 × (Pl/100) × R × (Li - Lo) / Lo
  -- Vc = 0.85 × (Pc/100) × R × (Ci - Co) / Co
  -- Vs = 0.85 × (Ps/100) × R × (Si - So) / So
  -- Vb = 0.85 × (Pb/100) × R × (Bi - Bo) / Bo
  -- Vf = 0.85 × (Pf/100) × R × (Fi - Fo) / Fo
  -- Vm = 0.85 × (Pm/100) × R × (Mi - Mo) / Mo
  -- Total V = Vl + Vc + Vs + Vb + Vf + Vm
  vl_labour           NUMERIC(14,2),
  vc_cement           NUMERIC(14,2),
  vs_steel            NUMERIC(14,2),
  vb_bitumen          NUMERIC(14,2),
  vf_pol              NUMERIC(14,2),
  vm_materials        NUMERIC(14,2),
  total_escalation    NUMERIC(14,2),                       -- Sum of all V components

  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(ipc_id, month_date)
);

CREATE INDEX idx_esc_ipc   ON escalation_entries(ipc_id);
CREATE INDEX idx_esc_month ON escalation_entries(month_date);
```

### 2.7 `deductions` table

```sql
CREATE TABLE deductions (
  ded_id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ipc_id                UUID NOT NULL REFERENCES ipc_bills(ipc_id) ON DELETE CASCADE UNIQUE,

  -- All amounts stored as positive numbers (deductions from payment)
  retention_money       NUMERIC(14,2) DEFAULT 0,           -- Typically 5% of gross; cumulative
  royalty               NUMERIC(14,2) DEFAULT 0,
  income_tax            NUMERIC(14,2) DEFAULT 0,           -- 2% of net gross amount
  karmkar_tax           NUMERIC(14,2) DEFAULT 0,           -- 1% of subtotal
  cost_of_bill_form     NUMERIC(8,2)  DEFAULT 0,           -- Fixed per bill (e.g., Rs. 20)
  key_person_penalty    NUMERIC(14,2) DEFAULT 0,
  sgst                  NUMERIC(14,2) DEFAULT 0,           -- 1% of net gross amount
  cgst                  NUMERIC(14,2) DEFAULT 0,           -- 1% of net gross amount
  withheld_dbm_bc       NUMERIC(14,2) DEFAULT 0,           -- 3% held for BI test
  withheld_pqc          NUMERIC(14,2) DEFAULT 0,           -- 2% for PQC groove cutting
  other_deductions      NUMERIC(14,2) DEFAULT 0,
  other_description     TEXT,

  -- Total (computed in application, stored for quick access)
  total_deductions      NUMERIC(14,2) DEFAULT 0,

  created_at            TIMESTAMPTZ DEFAULT NOW(),
  updated_at            TIMESTAMPTZ DEFAULT NOW()
);
```

### 2.8 `approval_log` table

```sql
CREATE TABLE approval_log (
  log_id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ipc_id            UUID NOT NULL REFERENCES ipc_bills(ipc_id) ON DELETE CASCADE,
  approver_role     VARCHAR(10) NOT NULL
    CHECK (approver_role IN ('SE', 'SDO', 'DAO', 'EE', 'PD')),
  approver_name     TEXT NOT NULL,
  approver_division TEXT,                                   -- e.g. "P.W.D Sub Division Sitapur"
  action            VARCHAR(20) NOT NULL
    CHECK (action IN ('submitted', 'approved', 'returned', 'withheld', 'passed')),
  amount_passed     NUMERIC(16,2),                          -- PD fills this on final pass
  remarks           TEXT,
  digital_signature TEXT,                                   -- Base64 signature or hash
  action_at         TIMESTAMPTZ DEFAULT NOW(),
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_approval_ipc  ON approval_log(ipc_id);
CREATE INDEX idx_approval_role ON approval_log(ipc_id, approver_role);
```

### 2.9 `measurement_books` table

```sql
CREATE TABLE measurement_books (
  mb_id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id        UUID NOT NULL REFERENCES projects(project_id) ON DELETE RESTRICT,
  boq_id            UUID NOT NULL REFERENCES boq_items(boq_id) ON DELETE RESTRICT,
  ipc_id            UUID REFERENCES ipc_bills(ipc_id),     -- NULL = not yet billed
  mb_number         VARCHAR(20) NOT NULL,                  -- Physical MB book number
  page_from         INT,
  page_to           INT,
  measurement_date  DATE NOT NULL,
  location_desc     TEXT,                                  -- Chainage / location description
  quantity          NUMERIC(14,3) NOT NULL,
  unit              VARCHAR(30),
  verified_by_are   BOOLEAN DEFAULT FALSE,
  verified_by_re    BOOLEAN DEFAULT FALSE,
  are_name          TEXT,
  re_name           TEXT,
  notes             TEXT,
  created_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_mb_project ON measurement_books(project_id);
CREATE INDEX idx_mb_boq     ON measurement_books(boq_id);
CREATE INDEX idx_mb_ipc     ON measurement_books(ipc_id);
```

### 2.10 `materials_consumed` table

```sql
CREATE TABLE materials_consumed (
  mat_id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ipc_id              UUID NOT NULL REFERENCES ipc_bills(ipc_id) ON DELETE CASCADE,
  boq_id              UUID REFERENCES boq_items(boq_id),
  material_type       VARCHAR(30) NOT NULL
    CHECK (material_type IN ('cement', 'steel', 'bitumen', 'sand', 'chips_20mm',
                             'chips_10mm', 'metal', 'dust', 'boulder', 'earth', 'other')),
  other_material_name TEXT,                                -- Filled if material_type = 'other'
  unit                VARCHAR(20) NOT NULL,
  factor              NUMERIC(8,4),                        -- Consumption factor per unit of work
  qty_upto_date       NUMERIC(14,3) DEFAULT 0,
  qty_this_bill       NUMERIC(14,3) DEFAULT 0,
  rate                NUMERIC(12,2),
  amount_this_bill    NUMERIC(14,2) GENERATED ALWAYS AS (qty_this_bill * rate) STORED,
  advance_secured     NUMERIC(14,2) DEFAULT 0,
  advance_recovered   NUMERIC(14,2) DEFAULT 0,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);
```

### 2.11 `users` table

```sql
CREATE TABLE users (
  user_id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role          VARCHAR(10) NOT NULL
    CHECK (role IN ('SE', 'SDO', 'DAO', 'EE', 'PD', 'admin', 'viewer')),
  division      TEXT,
  project_ids   UUID[],                                    -- Projects this user can access
  is_active     BOOLEAN DEFAULT TRUE,
  created_at    TIMESTAMPTZ DEFAULT NOW()
);
```

---

## 3. API Endpoints

### 3.1 Projects

```
GET    /api/projects                    → List all projects (paginated)
POST   /api/projects                    → Create new project
GET    /api/projects/:id                → Get project details
PUT    /api/projects/:id                → Update project
GET    /api/projects/:id/summary        → Dashboard summary (% complete, total billed, etc.)
GET    /api/projects/:id/boq            → Full BOQ with upto-date quantities
POST   /api/projects/:id/boq/import     → Import BOQ from Excel file
```

### 3.2 IPC Bills

```
GET    /api/projects/:id/ipcs           → List all IPCs for a project
POST   /api/projects/:id/ipcs           → Create new IPC (auto-fills carry-forward from prev)
GET    /api/ipcs/:ipc_id                → Full IPC detail
PUT    /api/ipcs/:ipc_id                → Update IPC (only in draft status)
POST   /api/ipcs/:ipc_id/submit         → Submit for approval (SE action)
POST   /api/ipcs/:ipc_id/approve        → Approve IPC (role-specific)
POST   /api/ipcs/:ipc_id/return         → Return IPC with remarks
GET    /api/ipcs/:ipc_id/certificate    → Generate IPC certificate PDF
GET    /api/ipcs/:ipc_id/bill-summary   → Bill summary breakdown
```

### 3.3 Line Items

```
GET    /api/ipcs/:ipc_id/line-items     → All BOQ line items for this IPC
POST   /api/ipcs/:ipc_id/line-items     → Add/update a line item (upsert by boq_id)
PUT    /api/ipcs/:ipc_id/line-items/:id → Update specific line item
DELETE /api/ipcs/:ipc_id/line-items/:id → Remove line item from IPC
POST   /api/ipcs/:ipc_id/line-items/bulk→ Bulk update quantities from spreadsheet upload
```

### 3.4 Escalation

```
GET    /api/ipcs/:ipc_id/escalation     → All monthly escalation entries
POST   /api/ipcs/:ipc_id/escalation     → Add/update escalation entry for a month
POST   /api/ipcs/:ipc_id/escalation/calculate → Recalculate all Vl, Vc... using Clause 11C
GET    /api/projects/:id/price-index    → Get base indices for a project
PUT    /api/projects/:id/price-index    → Update base indices
```

### 3.5 Deductions

```
GET    /api/ipcs/:ipc_id/deductions     → Get deductions for this IPC
PUT    /api/ipcs/:ipc_id/deductions     → Update deductions (auto-recalculates totals)
```

### 3.6 Measurement Books

```
GET    /api/projects/:id/mb             → List all MB entries
POST   /api/projects/:id/mb             → Create MB entry
GET    /api/projects/:id/mb/:boq_id     → All MB entries for a BOQ item
PUT    /api/projects/:id/mb/:mb_id      → Update MB entry
POST   /api/projects/:id/mb/:mb_id/verify → Mark as verified by ARE/RE
```

### 3.7 Reports

```
GET    /api/projects/:id/reports/progress         → % completion per bill group
GET    /api/projects/:id/reports/payment-history  → IPC-wise payment summary
GET    /api/projects/:id/reports/escalation-trend → Month-wise escalation chart data
GET    /api/projects/:id/reports/material-summary → Consolidated material consumption
GET    /api/projects/:id/reports/export-excel      → Export all data as formatted Excel
```

---

## 4. Core Business Logic

### 4.1 Clause 11C Escalation Formula

This is the most critical formula. Implement as a pure function:

```typescript
interface PriceIndexBase {
  labour_lo: number;
  cement_co: number;
  steel_so: number;
  bitumen_bo: number;
  pol_fo: number;
  materials_mo: number;
  pl_labour_pct: number;    // 25
  pc_cement_pct: number;    // 5
  ps_steel_pct: number;     // 5
  pb_bitumen_pct: number;   // 10
  pf_pol_pct: number;       // 10
  pm_materials_pct: number; // 45
}

interface MonthlyIndex {
  labour_li: number;
  cement_ci: number;
  steel_si: number;
  bitumen_bi: number;
  pol_fi: number;
  materials_mi: number;
}

function calculateClause11C(
  R: number,               // Value of work done this month (after secured advance adjustment)
  base: PriceIndexBase,
  current: MonthlyIndex
): {
  vl: number; vc: number; vs: number;
  vb: number; vf: number; vm: number;
  total: number;
} {
  const CONSTANT = 0.85;

  const vl = CONSTANT * (base.pl_labour_pct / 100) * R *
    (current.labour_li - base.labour_lo) / base.labour_lo;

  const vc = CONSTANT * (base.pc_cement_pct / 100) * R *
    (current.cement_ci - base.cement_co) / base.cement_co;

  const vs = CONSTANT * (base.ps_steel_pct / 100) * R *
    (current.steel_si - base.steel_so) / base.steel_so;

  const vb = CONSTANT * (base.pb_bitumen_pct / 100) * R *
    (current.bitumen_bi - base.bitumen_bo) / base.bitumen_bo;

  const vf = CONSTANT * (base.pf_pol_pct / 100) * R *
    (current.pol_fi - base.pol_fo) / base.pol_fo;

  const vm = CONSTANT * (base.pm_materials_pct / 100) * R *
    (current.materials_mi - base.materials_mo) / base.materials_mo;

  const total = vl + vc + vs + vb + vf + vm;

  // Round all to 2 decimal places
  return {
    vl: Math.round(vl * 100) / 100,
    vc: Math.round(vc * 100) / 100,
    vs: Math.round(vs * 100) / 100,
    vb: Math.round(vb * 100) / 100,
    vf: Math.round(vf * 100) / 100,
    vm: Math.round(vm * 100) / 100,
    total: Math.round(total * 100) / 100,
  };
}
```

### 4.2 IPC Carry-Forward (auto-fill prev bill values)

```typescript
async function createIPC(projectId: string, ipcNumber: number, period: DateRange) {
  // 1. Find previous IPC
  const prevIPC = await db.query(
    `SELECT * FROM ipc_bills
     WHERE project_id = $1 AND ipc_number = $2`,
    [projectId, ipcNumber - 1]
  );

  // 2. Auto-fill carry-forward amounts
  const newIPC = {
    project_id: projectId,
    ipc_number: ipcNumber,
    period_from: period.from,
    period_to: period.to,
    work_done_prev_bill: prevIPC?.work_done_upto_date ?? 0,
    escalation_prev_bill: prevIPC?.escalation_upto_date ?? 0,
    gross_prev_bill: prevIPC?.gross_upto_date ?? 0,
    status: 'draft',
  };

  // 3. Auto-fill qty_prev_bill on each line item from previous IPC
  // (done after IPC creation, when user adds line items)
  return await db.insert('ipc_bills', newIPC);
}

async function getQtyPrevBill(projectId: string, boqId: string, currentIpcNumber: number) {
  const result = await db.query(
    `SELECT li.qty_upto_date
     FROM ipc_line_items li
     JOIN ipc_bills ib ON li.ipc_id = ib.ipc_id
     WHERE ib.project_id = $1
       AND li.boq_id = $2
       AND ib.ipc_number = $3`,
    [projectId, boqId, currentIpcNumber - 1]
  );
  return result?.qty_upto_date ?? 0;
}
```

### 4.3 Cheque Amount Computation

```typescript
function computeIPCAmounts(ipc: IPCBill, deductions: Deductions): number {
  const subtotal =
    ipc.work_done_this_bill +
    ipc.escalation_this_bill +
    ipc.variation_this_bill;

  const grossUptpDate =
    ipc.work_done_upto_date +
    ipc.escalation_upto_date +
    ipc.variation_upto_date +
    ipc.gst_diff_upto_date +
    ipc.mobilization_advance +
    ipc.machinery_advance -
    ipc.advance_recovery;

  const netThisBill = grossUptpDate - ipc.gross_prev_bill;

  // Compute statutory deductions
  deductions.income_tax = Math.round(netThisBill * 0.02 * 100) / 100;
  deductions.karmkar_tax = Math.round(subtotal * 0.01 * 100) / 100;
  deductions.sgst = Math.round(netThisBill * 0.01 * 100) / 100;
  deductions.cgst = Math.round(netThisBill * 0.01 * 100) / 100;

  deductions.total_deductions =
    deductions.retention_money +
    deductions.royalty +
    deductions.income_tax +
    deductions.karmkar_tax +
    deductions.cost_of_bill_form +
    deductions.key_person_penalty +
    deductions.sgst +
    deductions.cgst +
    deductions.withheld_dbm_bc +
    deductions.withheld_pqc +
    deductions.other_deductions;

  const chequeAmount = netThisBill - deductions.total_deductions;
  return Math.round(chequeAmount * 100) / 100;
}
```

### 4.4 Amount to Words (Indian numbering)

```typescript
function amountToWords(amount: number): string {
  // Implement Indian numbering: Crore, Lakh, Thousand, Hundred
  // e.g., 30681272 → "Three Crore Six Lakh Eighty One Thousand Two Hundred Seventy Two"
  // Required for IPC certificate field "In Words"

  const crore = Math.floor(amount / 10000000);
  const lakh  = Math.floor((amount % 10000000) / 100000);
  const thou  = Math.floor((amount % 100000) / 1000);
  const hund  = Math.floor((amount % 1000) / 100);
  const rest  = amount % 100;

  // ... implement words for each component
  // Return: "Rupees [words] only"
}
```

---

## 5. Approval Workflow Logic

```
Roles and their permissions:

SE  (Sub Engineer)          → Can CREATE and SUBMIT draft IPCs
SDO (Sub-Divisional Officer)→ Can REVIEW and APPROVE after SE submission
DAO (Divisional Accts Off.) → Can REVIEW accounts and PASS or RETURN
EE  (Executive Engineer)    → Can APPROVE or RETURN after DAO
PD  (Project Director)      → Final PASS with amount certification (ADB projects only)
admin                       → Full access, user management
viewer                      → Read-only across all projects
```

```typescript
const APPROVAL_CHAIN = ['SE', 'SDO', 'DAO', 'EE', 'PD'] as const;

// State machine for IPC status transitions
const TRANSITIONS: Record<string, { role: string; from: string; to: string }[]> = {
  submit:  [{ role: 'SE',  from: 'draft',        to: 'submitted'    }],
  approve: [{ role: 'SDO', from: 'submitted',     to: 'under_review' },
            { role: 'DAO', from: 'under_review',  to: 'under_review' },
            { role: 'EE',  from: 'under_review',  to: 'approved'     },
            { role: 'PD',  from: 'approved',      to: 'approved'     }],
  return:  [{ role: '*',   from: '*',             to: 'returned'     }],
  markpaid:[{ role: 'admin',from: 'approved',     to: 'paid'         }],
};
```

---

## 6. Key Validation Rules

Enforce these in the API layer (not just UI):

```typescript
const VALIDATIONS = {
  boq_quantity_not_exceeded: (qtyClaimed: number, boqQty: number) =>
    qtyClaimed <= boqQty,                                   // Cannot bill more than BOQ qty

  ipc_period_no_overlap: (from: Date, to: Date, existingIPCs: IPC[]) =>
    !existingIPCs.some(ipc =>
      ipc.period_from <= to && ipc.period_to >= from),      // No overlapping bill periods

  price_index_pct_sum: (base: PriceIndexBase) =>
    base.pl_labour_pct + base.pc_cement_pct + base.ps_steel_pct +
    base.pb_bitumen_pct + base.pf_pol_pct + base.pm_materials_pct === 100,

  provisional_flag: (entry: EscalationEntry) =>
    entry.index_status === 'provisional'
      ? { warn: true, message: 'Provisional index — update when final rates are published' }
      : { warn: false },

  ipc_sequence: (ipcNumber: number, existingNumbers: number[]) =>
    ipcNumber === Math.max(...existingNumbers, 0) + 1,      // Must be sequential
};
```

---

## 7. Excel Import Specification

Since data currently lives in Excel, Claude Code must build an import utility:

```typescript
// POST /api/projects/:id/boq/import
// Accepts: multipart/form-data with .xlsx file

async function importBOQFromExcel(filePath: string, projectId: string) {
  // 1. Read using SheetJS (xlsx library)
  // 2. Detect sheets: "Month Wise Workdone", "Sir", "Bill Summary"
  // 3. Parse BOQ items:
  //    - Column B = item code
  //    - Column C = description
  //    - Column D = unit
  //    - Column E = quantity
  //    - Column F = SOR rate
  // 4. Skip rows where Column C is empty or starts with "BILL NO-"
  // 5. Validate: no #REF! values
  // 6. Upsert into boq_items table
  // 7. Return import summary: { imported: N, skipped: M, errors: [...] }
}

// POST /api/projects/:id/price-index/import-monthly
// Import monthly index data from Price Adjustment sheet

async function importMonthlyIndices(filePath: string, ipcId: string) {
  // Column mapping from Excel:
  // Col A = Month (date serial → convert to DATE)
  // Col B = IPC No.
  // Col C = Gross Bill Value (R value)
  // Col G = Labour Lo (base)
  // Col H = Labour Li (current)
  // Col I = Cement Co
  // Col J = Cement Ci
  // etc.
}
```

---

## 8. PDF Certificate Generation

The IPC certificate must match the official CGPWD format exactly:

```typescript
interface IPCCertificateData {
  // Header
  project_name: string;
  agreement_no: string;
  contract_price: number;
  ipc_number: number;
  period_from: Date;
  period_to: Date;

  // Section D: Work details
  work_done_upto_date: number;
  work_done_prev_bill: number;
  escalation_upto_date: number;
  escalation_prev_bill: number;
  variation_upto_date: number;
  advance_payment: number;
  mobilization_advance: number;
  machinery_advance: number;
  advance_recovery: number;
  gross_upto_date: number;
  gross_prev_bill: number;

  // Deductions
  retention_money: number;
  royalty: number;
  income_tax: number;
  karmkar_tax: number;
  sgst: number;
  cgst: number;
  withheld_amounts: number;
  total_deductions: number;

  // Final
  cheque_amount: number;
  cheque_amount_words: string;          // "Rupees Three Crore Six Lakh..."

  // Certifications (H, I, J sections)
  certified_by_are: boolean;
  certified_by_re: boolean;
  re_name: string;
  tl_name: string;
  project_director_name: string;
  passed_amount: number;

  // Signature dates
  contractor_date: Date;
  re_date: Date;
  tl_date: Date;
  pd_date: Date;
}
```

---

## 9. Frontend Pages

```
/                           → Dashboard: all projects, total billing, alerts
/projects/new               → Create project form
/projects/:id               → Project overview (metrics, recent IPCs)
/projects/:id/boq           → Full BOQ table with upto-date quantities
/projects/:id/ipcs          → IPC list with status indicators
/projects/:id/ipcs/new      → Create new IPC (auto-fills carry-forward)
/projects/:id/ipcs/:ipc_id  → IPC detail: line items, escalation, deductions
/projects/:id/ipcs/:ipc_id/escalation → Month-wise escalation entry
/projects/:id/mb            → Measurement book entries
/projects/:id/materials     → Material consumption tracker
/projects/:id/reports       → Reports and charts
/admin/users                → User management (admin only)
```

---

## 10. Environment Variables

```bash
DATABASE_URL=postgresql://user:password@localhost:5432/erp_billing
JWT_SECRET=<random-256-bit-secret>
JWT_EXPIRES_IN=8h
PDF_OUTPUT_PATH=/var/erp/pdfs
EXCEL_UPLOAD_PATH=/var/erp/uploads
MAX_FILE_SIZE_MB=20
NODE_ENV=production
PORT=3000
```

---

## 11. Project Structure (Node.js / Express)

```
erp-billing/
├── src/
│   ├── routes/
│   │   ├── projects.ts
│   │   ├── ipcs.ts
│   │   ├── line-items.ts
│   │   ├── escalation.ts
│   │   ├── deductions.ts
│   │   ├── measurement-books.ts
│   │   ├── materials.ts
│   │   └── reports.ts
│   ├── services/
│   │   ├── clause11c.ts          ← Escalation formula engine
│   │   ├── ipc-carry-forward.ts  ← Auto-fill prev bill values
│   │   ├── cheque-compute.ts     ← Cheque amount calculation
│   │   ├── amount-to-words.ts    ← Indian numbering words
│   │   ├── pdf-generator.ts      ← IPC certificate PDF
│   │   └── excel-import.ts       ← Excel import utility
│   ├── middleware/
│   │   ├── auth.ts               ← JWT verification
│   │   ├── rbac.ts               ← Role-based access control
│   │   └── validate.ts           ← Request validation
│   ├── db/
│   │   ├── migrations/           ← SQL migration files
│   │   └── index.ts              ← DB connection pool
│   └── app.ts
├── frontend/                     ← React app
│   ├── src/
│   │   ├── pages/
│   │   ├── components/
│   │   │   ├── IPCCertificate.tsx
│   │   │   ├── EscalationTable.tsx
│   │   │   ├── BOQTable.tsx
│   │   │   ├── ApprovalWorkflow.tsx
│   │   │   └── DeductionsSummary.tsx
│   │   └── lib/
│   │       └── api.ts
│   └── package.json
├── migrations/
│   ├── 001_create_projects.sql
│   ├── 002_create_boq_items.sql
│   ├── 003_create_ipc_bills.sql
│   ├── 004_create_ipc_line_items.sql
│   ├── 005_create_escalation_entries.sql
│   ├── 006_create_deductions.sql
│   ├── 007_create_approval_log.sql
│   ├── 008_create_measurement_books.sql
│   ├── 009_create_materials_consumed.sql
│   └── 010_create_users.sql
├── .env.example
├── package.json
└── README.md
```

---

## 12. Development Order for Claude Code

Build in this sequence to always have a working system:

1. **Database migrations** — Run all 10 migration files
2. **`clause11c.ts`** — Formula engine with unit tests (most critical logic)
3. **Projects CRUD** — `/api/projects` endpoints
4. **BOQ CRUD + Excel import** — `/api/projects/:id/boq` + import utility
5. **IPC creation with carry-forward** — `/api/projects/:id/ipcs` POST
6. **Line items CRUD** — `/api/ipcs/:id/line-items`
7. **Escalation engine** — Monthly entries + calculate endpoint
8. **Deductions auto-compute** — PUT `/api/ipcs/:id/deductions`
9. **Cheque amount aggregation** — Trigger or service that updates `ipc_bills`
10. **Approval workflow** — State machine + role guards
11. **PDF certificate generator** — Matching official CGPWD format
12. **Frontend: IPC detail page** — Most-used screen
13. **Frontend: Dashboard** — Project overview
14. **Reports + Excel export** — `/api/projects/:id/reports/export-excel`

---

## 13. Testing Checklist

Use actual data from the analyzed Excel sheets to verify correctness:

```
IPC-30 verification (Rajib_IPC-30 file):
  ✓ work_done_upto_date    = ₹7,68,32,492
  ✓ escalation_upto_date   = ₹1,25,56,715  (approx — some provisional)
  ✓ variation_this_bill    = ₹1,05,25,472
  ✓ income_tax (2%)        = ₹17,934,094 upto date / ₹6,45,922 this bill
  ✓ karmkar_tax (1%)       = ₹3,22,961 this bill
  ✓ sgst + cgst (1%+1%)   = ₹3,22,961 + ₹3,22,961 this bill
  ✓ cheque_amount          = ₹3,06,81,272
  ✓ cheque_amount_words    = "Rupees Three Crore Six Lakh Eighty One Thousand
                              Two Hundred Seventy Two only"

Escalation IPC-11 verification (RA_12_RLD file):
  ✓ Total escalation upto date = ₹4,15,98,732
  ✓ Escalation this bill       = ₹20,387,881 (net to be paid)
  ✓ Month Apr-2022 total V     = ₹50,560
  ✓ Month Jun-2022 (index = 44593): R=64,50,462, total V = ₹5,20,534
```

---

*End of specification. This document is the single source of truth for the ERP build.*
