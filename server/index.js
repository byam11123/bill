const dotenv = require('dotenv');
dotenv.config();

const express = require('express');
const cors = require('cors');
const { getAllTodos, createTodo, updateTodo, deleteTodo } = require('./services/googleSheets');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Routes

// GET all todos
app.get('/todos', async (req, res) => {
  try {
    const todos = await getAllTodos();
    res.json(todos);
  } catch (error) {
    console.error('Error fetching todos:', error.message);
    res.status(500).json({
      error: 'Failed to fetch todos',
      details: error.message
    });
  }
});

// POST create new todo
app.post('/todos', async (req, res) => {
  try {
    const { title, description } = req.body;

    if (!title) {
      return res.status(400).json({ error: 'Title is required' });
    }

    const todo = await createTodo(title, description);
    res.status(201).json(todo);
  } catch (error) {
    console.error('Error creating todo:', error);
    res.status(500).json({ error: 'Failed to create todo' });
  }
});

// PUT update todo
app.put('/todos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    const todo = await updateTodo(id, updates);
    res.json(todo);
  } catch (error) {
    console.error('Error updating todo:', error);
    res.status(500).json({ error: 'Failed to update todo' });
  }
});

// DELETE todo
app.delete('/todos/:id', async (req, res) => {
  try {
    const { id } = req.params;
    await deleteTodo(id);
    res.json({ message: 'Todo deleted successfully' });
  } catch (error) {
    console.error('Error deleting todo:', error);
    res.status(500).json({ error: 'Failed to delete todo' });
  }
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Smart Todo Server running on port ${PORT}`);
  console.log(`📊 Configure your Google Sheet ID in server/.env`);
});
