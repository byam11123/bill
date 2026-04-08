const { google } = require('googleapis');
const path = require('path');
const fs = require('fs');

// Validate environment variables
const requiredEnvVars = [
  'GOOGLE_SHEET_ID'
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
  console.error('❌ No credentials found! Please add service-account-key.json or env vars.');
  process.exit(1);
}

const auth = new google.auth.GoogleAuth({
  credentials: credentials,
  scopes: ['https://www.googleapis.com/auth/spreadsheets'],
});

const sheets = google.sheets({ version: 'v4', auth });
const SPREADSHEET_ID = process.env.GOOGLE_SHEET_ID;
// The user's sheet is named "BOQ" and data starts at row 11 based on the screenshot
const RANGE = 'BOQ!A11:P';

// GET all BOQ Items
async function getAllBoqItems() {
  try {
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: RANGE,
    });

    const rows = response.data.values;
    if (!rows || rows.length === 0) {
      return [];
    }

    // Map rows starting from A11. 
    // Col A(0)=S.No, B(1)=BOQ No, C(2)=Particulars, D(3)=Unit, E(4)=Qty, F(5)=Rate, G(6)=Amount
    // Col H(7)=Upto Qty, I(8)=Upto Amt, J(9)=Prev Qty, K(10)=Prev Amt, L(11)=ThisBill Qty, M(12)=ThisBill Amt
    const items = rows.map((row, index) => {
      return {
        _rawRowIndex: 11 + index, // absolute row number in the spreadsheet
        id: row[1] ? String(row[1]).trim() : `row-${11 + index}`, // Use BOQ No as unique ID
        serialNo: row[0] || '', // Actual S.No
        boqNo: row[1] || '', // Actual BOQ No
        particulars: row[2] || '',
        unit: row[3] || '',
        boqQty: parseFloat(row[4]) || 0,
        rate: parseFloat(row[5]) || 0,
        boqAmt: parseFloat(row[6]) || 0,
        upToDateQty: parseFloat(row[7]) || 0,
        thisBillQty: parseFloat(row[11]) || 0,
        thisBillAmt: parseFloat(row[12]) || 0,
      };
    }).filter(item => item.particulars.trim() !== ''); // Filter out visually empty rows

    return items;
  } catch (error) {
    console.error('❌ Error getting BOQ Items:', error.message);
    throw error;
  }
}

// UPDATE BOQ Item
async function updateBoqItem(id, updates) {
  try {
    // Get all data to find the right row number
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: RANGE,
    });

    const rows = response.data.values;
    if (!rows || rows.length === 0) throw new Error('Item not found');

    let rowOffset = -1;
    for (let i = 0; i < rows.length; i++) {
      const rowId = rows[i][1] ? String(rows[i][1]).trim() : `row-${11 + i}`;
      if (rowId === id) {
        rowOffset = i;
        break;
      }
    }

    if (rowOffset === -1) throw new Error('Item not found');

    const absoluteRowNumber = 11 + rowOffset;
    const existingRow = rows[rowOffset];

    // We only process 'This Bill Qty' updates from the frontend
    const rate = parseFloat(existingRow[5]) || 0;
    const thisBillQty = updates.thisBillQty !== undefined ? parseFloat(updates.thisBillQty) : (parseFloat(existingRow[11]) || 0);
    const thisBillAmt = thisBillQty * rate;

    // Update exactly Columns L and M (This Bill Qty and This Bill Amount)
    await sheets.spreadsheets.values.update({
      spreadsheetId: SPREADSHEET_ID,
      range: `BOQ!L${absoluteRowNumber}:M${absoluteRowNumber}`,
      valueInputOption: 'USER_ENTERED',
      resource: {
        values: [[thisBillQty, thisBillAmt]],
      },
    });

    // We don't really support changing particulars/rates from the web ui right now, just return the updated bill
    return {
      id,
      thisBillQty,
      thisBillAmt
    };
  } catch (error) {
    console.error('Error updating BOQ item:', error);
    throw error;
  }
}

// Note: Create and Delete are disabled for this specific Excel format 
// since the structure is tightly governed by the imported Excel file.
async function createBoqItem(data) {
  throw new Error("Creating new BOQ lines via web UI is disabled. Please add them directly to the Excel Sheet.");
}

async function deleteBoqItem(id) {
  throw new Error("Deleting BOQ lines via web UI is disabled. Please remove them directly from the Excel Sheet.");
}

// GET all sheet (tab) names in the spreadsheet
async function getSheetNames() {
  try {
    const meta = await sheets.spreadsheets.get({
      spreadsheetId: SPREADSHEET_ID,
    });
    return meta.data.sheets.map(s => ({
      title: s.properties.title,
      sheetId: s.properties.sheetId,
      index: s.properties.index,
    }));
  } catch (error) {
    console.error('❌ Error getting sheet names:', error.message);
    throw error;
  }
}

// GET raw data from a specific sheet tab (by BOQ No / sheet name)
// Returns all rows as an array of arrays from A1 onwards
async function getBoqSheetData(boqNo) {
  try {
    // Sanitize the sheet name for the range notation (wrap in single quotes)
    const safeName = String(boqNo).replace(/'/g, "''");
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${safeName}'!A1:Z`,
    });
    const rows = response.data.values || [];
    return {
      sheetName: boqNo,
      totalRows: rows.length,
      rows,  // raw 2D array — frontend will interpret column structure
    };
  } catch (error) {
    // Sheet with this name doesn't exist
    if (error.message && error.message.includes('Unable to parse range')) {
      return { sheetName: boqNo, totalRows: 0, rows: [], notFound: true };
    }
    console.error(`❌ Error reading sheet "${boqNo}":`, error.message);
    throw error;
  }
}

// APPEND a new measurement row to a BOQ-numbered sheet tab
async function appendToBoqSheet(boqNo, rowData) {
  try {
    const safeName = String(boqNo).replace(/'/g, "''");
    await sheets.spreadsheets.values.append({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${safeName}'!A1`,
      valueInputOption: 'USER_ENTERED',
      insertDataOption: 'INSERT_ROWS',
      resource: { values: [rowData] },
    });
    return { success: true };
  } catch (error) {
    console.error(`❌ Error appending to sheet "${boqNo}":`, error.message);
    throw error;
  }
}

// GET the 'Upto Date' quantity snapshot from the last row of a BOQ sheet tab
async function getUptoDateSnapshot(boqNo) {
  try {
    const safeName = String(boqNo).replace(/'/g, "''");
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: `'${safeName}'!A1:Z`,
    });
    const rows = response.data.values || [];
    if (rows.length === 0) {
      return { notFound: true, thisBillQty: 0, uptoLastBillQty: 0, uptoDateQty: 0, thisBillAmt: 0, uptoLastBillAmt: 0, uptoDateAmt: 0 };
    }

    // Get the last row which contains the cumulative totals
    const lastRow = rows[rows.length - 1];

    // Column mapping (0-indexed):
    // H(7) = Upto Date Qty, I(8) = Upto Date Amt
    // J(9) = Upto Last Bill Qty (Previous), K(10) = Upto Last Bill Amt
    // L(11) = This Bill Qty, M(12) = This Bill Amt
    const thisBillQty = parseFloat(lastRow[11]) || 0;
    const thisBillAmt = parseFloat(lastRow[12]) || 0;
    const uptoLastBillQty = parseFloat(lastRow[9]) || 0;
    const uptoLastBillAmt = parseFloat(lastRow[10]) || 0;
    const uptoDateQty = parseFloat(lastRow[7]) || 0;
    const uptoDateAmt = parseFloat(lastRow[8]) || 0;

    return {
      thisBillQty,
      uptoLastBillQty,
      uptoDateQty,
      thisBillAmt,
      uptoLastBillAmt,
      uptoDateAmt,
      unit: lastRow[3] || '', // Unit column
    };
  } catch (error) {
    if (error.message && error.message.includes('Unable to parse range')) {
      return { notFound: true, thisBillQty: 0, uptoLastBillQty: 0, uptoDateQty: 0, thisBillAmt: 0, uptoLastBillAmt: 0, uptoDateAmt: 0 };
    }
    console.error(`❌ Error reading Upto Date snapshot "${boqNo}":`, error.message);
    throw error;
  }
}

module.exports = {
  getAllBoqItems,
  createBoqItem,
  updateBoqItem,
  deleteBoqItem,
  getSheetNames,
  getBoqSheetData,
  appendToBoqSheet,
  getUptoDateSnapshot,
};
