const dotenv = require('dotenv');
dotenv.config();

const express = require('express');
const cors = require('cors');
const { getAllBoqItems, createBoqItem, updateBoqItem, deleteBoqItem, getSheetNames, getBoqSheetData, appendToBoqSheet, getUptoDateSnapshot } = require('./services/googleSheets');
const db = require('./services/database');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// ─── BOQ MASTER ROUTES ───────────────────────────────────────────────────────

// GET BOQ items instantly from local SQLite Database
app.get('/api/boq', (req, res) => {
  try {
    const items = db.getLocalBoqItems();
    res.json(items);
  } catch (error) {
    console.error('Error fetching local BOQ items:', error.message);
    res.status(500).json({ error: 'Failed to fetch BOQ items', details: error.message });
  }
});

// INITIALIZE / SYNC from Google Sheets to Local Database
app.post('/api/boq/init', async (req, res) => {
  try {
    console.log('Fetching BOQ Master list from Google Sheets...');
    const items = await getAllBoqItems();
    const result = db.importBoqItems(items);
    res.json({ message: 'BOQ items synced successfully', ...result });
  } catch (error) {
    console.error('Error syncing BOQ items:', error.message);
    res.status(500).json({ error: 'Failed to sync BOQ items', details: error.message });
  }
});

app.post('/api/boq', async (req, res) => {
  try {
    const data = req.body;
    if (!data.particulars) return res.status(400).json({ error: 'Particulars is required' });
    const item = await createBoqItem(data);
    res.status(201).json(item);
  } catch (error) {
    console.error('Error creating BOQ item:', error);
    res.status(500).json({ error: error.message || 'Failed to create item' });
  }
});

app.put('/api/boq/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // WRITE-BEHIND: Return immediately so UI feels fast
    res.json({ id, message: 'Update queued for background sync' });
    
    // Process in background
    updateBoqItem(id, req.body).catch(err => {
      console.error(`[Background Sync Error] Failed to update BOQ item ${id}:`, err.message);
    });
  } catch (error) {
    console.error('Error queuing BOQ item update:', error);
    res.status(500).json({ error: 'Failed to update item' });
  }
});

app.delete('/api/boq/:id', async (req, res) => {
  try {
    await deleteBoqItem(req.params.id);
    res.json({ message: 'BOQ item deleted successfully' });
  } catch (error) {
    console.error('Error deleting BOQ item:', error);
    res.status(500).json({ error: 'Failed to delete item' });
  }
});

// ─── GOOGLE SHEETS TAB ROUTES ─────────────────────────────────────────────────

// GET list of all sheet tabs (to know which BOQ Nos have their own sheets)
app.get('/api/sheets', async (req, res) => {
  try {
    const sheetNames = await getSheetNames();
    res.json(sheetNames);
  } catch (error) {
    console.error('Error fetching sheet names:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// GET raw rows from the BOQ-numbered sheet tab
app.get('/api/sheets/:boqNo', async (req, res) => {
  try {
    const { boqNo } = req.params;
    const data = await getBoqSheetData(boqNo);
    res.json(data);
  } catch (error) {
    console.error(`Error fetching sheet data for ${req.params.boqNo}:`, error.message);
    res.status(500).json({ error: error.message });
  }
});

// POST append a new row to a BOQ-numbered sheet tab
app.post('/api/sheets/:boqNo/append', async (req, res) => {
  try {
    const { boqNo } = req.params;
    const { rowData } = req.body;
    if (!Array.isArray(rowData)) return res.status(400).json({ error: 'rowData must be an array' });
    
    // WRITE-BEHIND: Return immediately
    res.json({ success: true, message: 'Added to background sync queue' });
    
    // Process in background
    appendToBoqSheet(boqNo, rowData).catch(err => {
      console.error(`[Background Sync Error] appending to sheet ${boqNo}:`, err.message);
    });
  } catch (error) {
    console.error(`Error queuing background append for ${req.params.boqNo}:`, error.message);
    res.status(500).json({ error: error.message });
  }
});

// GET the 'Upto Date' quantity snapshot from the last row of a BOQ sheet tab
app.get('/api/sheets/:boqNo/upto-date', async (req, res) => {
  try {
    const { boqNo } = req.params;
    const snapshot = await getUptoDateSnapshot(boqNo);
    res.json(snapshot);
  } catch (error) {
    console.error(`Error fetching Upto Date snapshot for ${req.params.boqNo}:`, error.message);
    res.status(500).json({ error: error.message });
  }
});

// ─── MEASUREMENT BOOK ROUTES ──────────────────────────────────────────────────

// GET all MB entries for a BOQ item + summary
app.get('/api/mb/:boqNo', (req, res) => {
  try {
    const { boqNo } = req.params;
    const entries = db.getMbEntries(boqNo);
    const summary = db.getMbSummary(boqNo);
    res.json({ entries, summary });
  } catch (error) {
    console.error('Error fetching MB entries:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST create MB entry
app.post('/api/mb/:boqNo', (req, res) => {
  try {
    const { boqNo } = req.params;
    const entry = db.createMbEntry(boqNo, req.body);
    res.status(201).json(entry);
  } catch (error) {
    console.error('Error creating MB entry:', error);
    res.status(400).json({ error: error.message });
  }
});

// PUT update a DRAFT MB entry
app.put('/api/mb/entry/:id', (req, res) => {
  try {
    const entry = db.updateMbEntry(parseInt(req.params.id), req.body);
    res.json(entry);
  } catch (error) {
    console.error('Error updating MB entry:', error);
    res.status(400).json({ error: error.message });
  }
});

// POST submit a DRAFT → SUBMITTED
app.post('/api/mb/entry/:id/submit', (req, res) => {
  try {
    const entry = db.submitMbEntry(parseInt(req.params.id));
    res.json(entry);
  } catch (error) {
    console.error('Error submitting MB entry:', error);
    res.status(400).json({ error: error.message });
  }
});

// POST approve SUBMITTED → APPROVED
app.post('/api/mb/entry/:id/approve', (req, res) => {
  try {
    const entry = db.approveMbEntry(parseInt(req.params.id));
    res.json(entry);
  } catch (error) {
    console.error('Error approving MB entry:', error);
    res.status(400).json({ error: error.message });
  }
});

// DELETE soft-delete a DRAFT entry
app.delete('/api/mb/entry/:id', (req, res) => {
  try {
    db.deleteMbEntry(parseInt(req.params.id));
    res.json({ success: true });
  } catch (error) {
    console.error('Error deleting MB entry:', error);
    res.status(400).json({ error: error.message });
  }
});

// ─── CATEGORY ROUTES ──────────────────────────────────────────────────

// GET all saved categories (so dashboard knows which items have a category set)
app.get('/api/categories', (req, res) => {
  try {
    const cats = db.getAllBoqCategories();
    // Return as a map: { boqNo: { category, data_start_row } }
    const map = {};
    cats.forEach(c => { map[c.boq_no] = { category: c.category, dataStartRow: c.data_start_row }; });
    res.json(map);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET category for a specific BOQ No
app.get('/api/categories/:boqNo', (req, res) => {
  try {
    const cat = db.getBoqCategory(req.params.boqNo);
    res.json(cat || { boq_no: req.params.boqNo, category: null });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// PUT set / update the category for a BOQ No
app.put('/api/categories/:boqNo', (req, res) => {
  try {
    const { category, dataStartRow } = req.body;
    if (!category) return res.status(400).json({ error: 'category is required' });
    const result = db.setBoqCategory(req.params.boqNo, category, dataStartRow);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─── ACTIVITY LOG ROUTES ──────────────────────────────────────────────────────

// GET activity log (optionally filtered by boqNo)
app.get('/api/activity', (req, res) => {
  try {
    const { boqNo, limit } = req.query;
    const logs = db.getActivityLog(boqNo || null, parseInt(limit) || 50);
    res.json(logs);
  } catch (error) {
    console.error('Error fetching activity log:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/api/activity/:boqNo', (req, res) => {
  try {
    const logs = db.getActivityLog(req.params.boqNo, 100);
    res.json(logs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─── IPC BILLING SUMMARY ROUTES ───────────────────────────────────────────────

// Get IPC billing summary for a BOQ item
app.get('/api/mb/:boqNo/ipc-summary', (req, res) => {
  try {
    const { boqNo } = req.params;
    const summary = db.getIpcBillingSummary(boqNo);
    res.json(summary);
  } catch (error) {
    console.error('Error fetching IPC billing summary:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get all IPC periods
app.get('/api/ipc-periods', (req, res) => {
  try {
    const periods = db.getIpcPeriods();
    res.json(periods);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ─── START SERVER ─────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`🚀 BOQ Measurement Server running on port ${PORT}`);
  console.log(`📋 Measurement Book API: /api/mb/:boqNo`);
  console.log(`📜 Activity Log API:     /api/activity`);
});
