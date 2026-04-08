const dotenv = require('dotenv');
dotenv.config();

const express = require('express');
const cors = require('cors');
const { getAllBoqItems, createBoqItem, updateBoqItem, deleteBoqItem } = require('./services/googleSheets');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Routes

// GET all BOQ Items
app.get('/api/boq', async (req, res) => {
  try {
    const items = await getAllBoqItems();
    res.json(items);
  } catch (error) {
    console.error('Error fetching BOQ items:', error.message);
    res.status(500).json({
      error: 'Failed to fetch BOQ items',
      details: error.message
    });
  }
});

// POST create new BOQ item
app.post('/api/boq', async (req, res) => {
  try {
    const data = req.body;
    if (!data.particulars) {
      return res.status(400).json({ error: 'Particulars is required' });
    }
    const item = await createBoqItem(data);
    res.status(201).json(item);
  } catch (error) {
    console.error('Error creating BOQ item:', error);
    res.status(500).json({ error: 'Failed to create item' });
  }
});

// PUT update BOQ item (e.g. updating This Bill Qty)
app.put('/api/boq/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const item = await updateBoqItem(id, updates);
    res.json(item);
  } catch (error) {
    console.error('Error updating BOQ item:', error);
    res.status(500).json({ error: 'Failed to update item' });
  }
});

// DELETE BOQ item
app.delete('/api/boq/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await deleteBoqItem(id);
    res.json({ message: 'BOQ item deleted successfully' });
  } catch (error) {
    console.error('Error deleting BOQ item:', error);
    res.status(500).json({ error: 'Failed to delete item' });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 BOQ Measurement Server running on port ${PORT}`);
  console.log(`📊 Configure your Google Sheet ID in server/.env`);
});
