const { google } = require('googleapis');
const { v4: uuidv4 } = require('uuid');
const { extractTaskData } = require('./gemini');
const path = require('path');
const fs = require('fs');

// Validate environment variables
const requiredEnvVars = [
  'GOOGLE_SHEET_ID',
  'GEMINI_API_KEY'
];

const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);
if (missingVars.length > 0) {
  console.error('❌ Missing required environment variables:');
  missingVars.forEach(varName => console.error(`   - ${varName}`));
  console.error('\n📝 Please create a .env file in the server/ directory.');
  console.error('   Copy from .env.example and fill in your credentials.\n');
  process.exit(1);
}

// Google Sheets authentication
// Try loading from JSON key file first, fall back to env vars
let credentials;

const keyFilePath = path.join(__dirname, '..', 'service-account-key.json');
if (fs.existsSync(keyFilePath)) {
  console.log('✅ Loading credentials from service-account-key.json');
  credentials = JSON.parse(fs.readFileSync(keyFilePath, 'utf8'));
} else if (process.env.GOOGLE_PRIVATE_KEY && process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL) {
  console.log('✅ Loading credentials from .env file');
  credentials = {
    type: 'service_account',
    client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    private_key: process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  };
} else {
  console.error('❌ No credentials found!');
  console.error('   Option 1: Place your JSON key file at server/service-account-key.json');
  console.error('   Option 2: Add GOOGLE_SERVICE_ACCOUNT_EMAIL and GOOGLE_PRIVATE_KEY to .env\n');
  process.exit(1);
}

const auth = new google.auth.GoogleAuth({
  credentials: credentials,
  scopes: ['https://www.googleapis.com/auth/spreadsheets'],
});

const sheets = google.sheets({ version: 'v4', auth });
const SPREADSHEET_ID = process.env.GOOGLE_SHEET_ID;
const RANGE = 'Sheet1!A:G'; // Assuming columns A-G for our data

// Helper function to initialize sheet with headers if empty
async function initializeSheet() {
  try {
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: 'Sheet1!A1:G1',
    });

    // If first row is empty, add headers
    if (!response.data.values || response.data.values.length === 0) {
      await sheets.spreadsheets.values.update({
        spreadsheetId: SPREADSHEET_ID,
        range: 'Sheet1!A1:G1',
        valueInputOption: 'RAW',
        resource: {
          values: [['id', 'title', 'description', 'category', 'priority', 'status', 'createdAt']],
        },
      });
    }
  } catch (error) {
    console.error('Error initializing sheet:', error.message);
  }
}

// GET all todos
async function getAllTodos() {
  try {
    await initializeSheet();

    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: RANGE,
    });

    const rows = response.data.values;
    if (!rows || rows.length <= 1) {
      return []; // Only headers or empty
    }

    // Skip header row, filter out blank rows, then map to objects
    const todos = rows
      .slice(1)
      .filter(row => row[0] && row[0].trim() !== '') // Filter out blank rows
      .map((row) => ({
        id: row[0] || '',
        title: row[1] || '',
        description: row[2] || '',
        category: row[3] || '',
        priority: row[4] || 'medium',
        status: row[5] || 'pending',
        createdAt: row[6] || new Date().toISOString(),
      }));

    return todos;
  } catch (error) {
    console.error('❌ Error getting todos:', error.message);
    if (error.code === 401) {
      console.error('   → Authentication failed. Check your service account credentials.');
      console.error('   → Make sure your Google Sheet is shared with the service account email.');
    }
    if (error.code === 403) {
      console.error('   → Permission denied. Share the sheet with your service account email (Editor access).');
    }
    if (error.code === 404) {
      console.error('   → Sheet not found. Check your GOOGLE_SHEET_ID in .env');
    }
    throw error;
  }
}

// CREATE todo
async function createTodo(title, description = '') {
  try {
    // Use Gemini to extract task data
    const extractedData = await extractTaskData(title, description);

    const id = uuidv4();
    const createdAt = new Date().toISOString();

    const newRow = [
      id,
      title,
      description,
      extractedData.category || 'General',
      extractedData.priority || 'medium',
      'pending',
      createdAt,
    ];

    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: RANGE,
      valueInputOption: 'RAW',
      resource: {
        values: [newRow],
      },
    });

    return {
      id,
      title,
      description,
      category: extractedData.category || 'General',
      priority: extractedData.priority || 'medium',
      status: 'pending',
      createdAt,
    };
  } catch (error) {
    console.error('Error creating todo:', error);
    throw error;
  }
}

// UPDATE todo
async function updateTodo(id, updates) {
  try {
    // Get all data first
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: RANGE,
    });

    const rows = response.data.values;
    if (!rows || rows.length <= 1) {
      throw new Error('Todo not found');
    }

    // Find the row with matching ID
    let rowIndex = -1;
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][0] === id) {
        rowIndex = i;
        break;
      }
    }

    if (rowIndex === -1) {
      throw new Error('Todo not found');
    }

    // Update the row (Google Sheets uses 1-based indexing)
    const existingRow = rows[rowIndex];
    const updatedRow = [
      id,
      updates.title || existingRow[1],
      updates.description !== undefined ? updates.description : existingRow[2],
      updates.category || existingRow[3],
      updates.priority || existingRow[4],
      updates.status || existingRow[5],
      existingRow[6], // Keep original createdAt
    ];

    const rowLetter = String.fromCharCode(65 + (rowIndex)); // Convert to letter (A, B, C, etc.)

    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `Sheet1!A${rowIndex + 1}:G${rowIndex + 1}`,
      valueInputOption: 'RAW',
      resource: {
        values: [updatedRow],
      },
    });

    return {
      id,
      title: updatedRow[1],
      description: updatedRow[2],
      category: updatedRow[3],
      priority: updatedRow[4],
      status: updatedRow[5],
      createdAt: updatedRow[6],
    };
  } catch (error) {
    console.error('Error updating todo:', error);
    throw error;
  }
}

// DELETE todo
async function deleteTodo(id) {
  try {
    // Get all data first
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: RANGE,
    });

    const rows = response.data.values;
    if (!rows || rows.length <= 1) {
      throw new Error('Todo not found');
    }

    // Find the row with matching ID
    let rowIndex = -1;
    for (let i = 1; i < rows.length; i++) {
      if (rows[i][0] === id) {
        rowIndex = i;
        break;
      }
    }

    if (rowIndex === -1) {
      throw new Error('Todo not found');
    }

    // Actually delete the row (not just clear it)
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: SPREADSHEET_ID,
      resource: {
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId: 0, // First sheet
                dimension: 'ROWS',
                startIndex: rowIndex,
                endIndex: rowIndex + 1,
              },
            },
          },
        ],
      },
    });

    return { message: 'Todo deleted successfully' };
  } catch (error) {
    console.error('Error deleting todo:', error);
    throw error;
  }
}

module.exports = {
  getAllTodos,
  createTodo,
  updateTodo,
  deleteTodo,
};
