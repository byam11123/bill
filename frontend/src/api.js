const API_BASE = 'http://localhost:3001/api';

// ─── BOQ (Google Sheets) ──────────────────────────────────────────────────────

export const fetchBoqItems = async () => {
  const res = await fetch(`${API_BASE}/boq`);
  if (!res.ok) throw new Error('Failed to fetch BOQ items');
  return res.json();
};

export const updateBoqItem = async ({ id, updates }) => {
  const res = await fetch(`${API_BASE}/boq/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(updates),
  });
  if (!res.ok) throw new Error('Failed to update BOQ item');
  return res.json();
};

// ─── Measurement Book ─────────────────────────────────────────────────────────

export const fetchMbEntries = async (boqNo) => {
  const res = await fetch(`${API_BASE}/mb/${encodeURIComponent(boqNo)}`);
  if (!res.ok) throw new Error('Failed to fetch MB entries');
  return res.json(); // { entries, summary }
};

export const createMbEntry = async (boqNo, data) => {
  const res = await fetch(`${API_BASE}/mb/${encodeURIComponent(boqNo)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Failed to create entry');
  return json;
};

export const updateMbEntry = async (id, data) => {
  const res = await fetch(`${API_BASE}/mb/entry/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Failed to update entry');
  return json;
};

export const submitMbEntry = async (id) => {
  const res = await fetch(`${API_BASE}/mb/entry/${id}/submit`, { method: 'POST' });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Failed to submit entry');
  return json;
};

export const approveMbEntry = async (id) => {
  const res = await fetch(`${API_BASE}/mb/entry/${id}/approve`, { method: 'POST' });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Failed to approve entry');
  return json;
};

export const deleteMbEntry = async (id) => {
  const res = await fetch(`${API_BASE}/mb/entry/${id}`, { method: 'DELETE' });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Failed to delete entry');
  return json;
};

// ─── Activity Log ─────────────────────────────────────────────────────────────

export const fetchActivityLog = async (boqNo = null, limit = 50) => {
  const params = new URLSearchParams({ limit });
  if (boqNo) params.set('boqNo', boqNo);
  const res = await fetch(`${API_BASE}/activity?${params}`);
  if (!res.ok) throw new Error('Failed to fetch activity log');
  return res.json();
};

// ─── IPC Billing Summary ──────────────────────────────────────────────────────

export const fetchIpcBillingSummary = async (boqNo) => {
  const res = await fetch(`${API_BASE}/mb/${encodeURIComponent(boqNo)}/ipc-summary`);
  if (!res.ok) throw new Error('Failed to fetch IPC billing summary');
  return res.json();
};

export const fetchIpcPeriods = async () => {
  const res = await fetch(`${API_BASE}/ipc-periods`);
  if (!res.ok) throw new Error('Failed to fetch IPC periods');
  return res.json();
};

// ─── Google Sheet Tabs ────────────────────────────────────────────────────────

// List all sheet tabs – tells us which BOQ Nos have a dedicated sheet
export const fetchSheetList = async () => {
  const res = await fetch(`${API_BASE}/sheets`);
  if (!res.ok) throw new Error('Failed to fetch sheet list');
  return res.json(); // [{ title, sheetId, index }]
};

// Read every row from a BOQ-numbered sheet tab (raw 2D array)
export const fetchSheetData = async (boqNo) => {
  const res = await fetch(`${API_BASE}/sheets/${encodeURIComponent(boqNo)}`);
  if (!res.ok) throw new Error(`Failed to read sheet "${boqNo}"`);
  return res.json(); // { sheetName, totalRows, rows: [[...]] }
};

// Get the 'Upto Date' quantity snapshot from the last row of the Google Sheet
export const fetchUptoDateSnapshot = async (boqNo) => {
  const res = await fetch(`${API_BASE}/sheets/${encodeURIComponent(boqNo)}/upto-date`);
  if (!res.ok) throw new Error(`Failed to fetch Upto Date snapshot for "${boqNo}"`);
  return res.json(); // { thisBillQty, uptoLastBillQty, uptoDateQty, thisBillAmt, uptoLastBillAmt, uptoDateAmt }
};

// Append a row array to a BOQ-numbered sheet tab
export const appendSheetRow = async (boqNo, rowData) => {
  const res = await fetch(`${API_BASE}/sheets/${encodeURIComponent(boqNo)}/append`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rowData }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Failed to append row');
  return json;
};

// ─── Categories ───────────────────────────────────────────────────────────────

// Get all category assignments as a map { boqNo: { category, dataStartRow } }
export const fetchAllCategories = async () => {
  const res = await fetch(`${API_BASE}/categories`);
  if (!res.ok) throw new Error('Failed to fetch categories');
  return res.json();
};

// Get category for a single BOQ No
export const fetchCategory = async (boqNo) => {
  const res = await fetch(`${API_BASE}/categories/${encodeURIComponent(boqNo)}`);
  if (!res.ok) throw new Error('Failed to fetch category');
  return res.json();
};

// Set / update the category for a BOQ No
export const setCategory = async (boqNo, category, dataStartRow = 11) => {
  const res = await fetch(`${API_BASE}/categories/${encodeURIComponent(boqNo)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ category, dataStartRow }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Failed to set category');
  return json;
};


