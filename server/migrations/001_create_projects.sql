CREATE TABLE projects (
  project_id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name              TEXT NOT NULL,
  client            TEXT NOT NULL,
  contractor        TEXT NOT NULL,
  agreement_no      VARCHAR(50) NOT NULL UNIQUE,
  system_tender_no  VARCHAR(50),
  nit_no            VARCHAR(100),
  pac_amount        NUMERIC(15,2) NOT NULL,
  contract_amount   NUMERIC(15,2) NOT NULL,
  contract_rate_pct NUMERIC(8,4),
  tender_type       VARCHAR(30) DEFAULT 'item_rate',
  start_date        DATE NOT NULL,
  completion_date   DATE NOT NULL,
  time_allowed_months INT,
  funding_type      VARCHAR(20) DEFAULT 'state'
    CHECK (funding_type IN ('state', 'adb', 'central', 'other')),
  consultant_name   TEXT,
  consultant_agreement_no VARCHAR(100),
  status            VARCHAR(20) DEFAULT 'active'
    CHECK (status IN ('active', 'suspended', 'completed', 'terminated')),
  created_at        TIMESTAMPTZ DEFAULT NOW(),
  updated_at        TIMESTAMPTZ DEFAULT NOW()
);
