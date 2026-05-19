import { Router } from 'express';
import dbHelper from '../db/index';
import { v4 as uuidv4 } from 'uuid';
import multer from 'multer';
import * as xlsx from 'xlsx';

export const projectsRouter = Router();
const upload = multer({ dest: 'uploads/' });

// GET /api/projects - List all projects
projectsRouter.get('/', (req, res) => {
  try {
    const projects = dbHelper.query('SELECT * FROM projects ORDER BY created_at DESC');
    res.json(projects);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/projects/:id - Get project detail
projectsRouter.get('/:id', (req, res) => {
  try {
    const { id } = req.params as { id: string };
    const project = dbHelper.query('SELECT * FROM projects WHERE project_id = ?', [id]) as any[];
    if (!project || project.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }
    res.json(project[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/projects - Create new project
projectsRouter.post('/', (req, res) => {
  try {
    const data = req.body;
    
    // Add UUID manually since SQLite doesn't have gen_random_uuid
    const newProject = {
      project_id: uuidv4(),
      name: data.name,
      client: data.client,
      contractor: data.contractor,
      agreement_no: data.agreement_no,
      system_tender_no: data.system_tender_no,
      nit_no: data.nit_no,
      pac_amount: data.pac_amount,
      contract_amount: data.contract_amount,
      contract_rate_pct: data.contract_rate_pct,
      tender_type: data.tender_type || 'item_rate',
      start_date: data.start_date,
      completion_date: data.completion_date,
      time_allowed_months: data.time_allowed_months,
      funding_type: data.funding_type || 'state',
      consultant_name: data.consultant_name,
      consultant_agreement_no: data.consultant_agreement_no
    };

    dbHelper.insert('projects', newProject);
    res.status(201).json(newProject);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// POST /api/projects/import - Upload Excel BOQ and generate project
projectsRouter.post('/import', upload.single('boqFile'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const workbook = xlsx.readFile(req.file.path);
    // Smart extraction: Look for a sheet containing 'BOQ' or 'Bill', otherwise fallback to the first one that is NOT 'Cover'
    let sheetName = workbook.SheetNames.find(n => n.toLowerCase().includes('boq') || n.toLowerCase().includes('bill of quantities'));
    if (!sheetName) sheetName = workbook.SheetNames.find(n => !n.toLowerCase().includes('cover') && !n.toLowerCase().includes('fly'));
    if (!sheetName) sheetName = workbook.SheetNames[0];

    const worksheet = workbook.Sheets[sheetName];
    const rawData = xlsx.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

    // Attempt to extract basic data from header or randomly generate project
    const newProject = {
      project_id: uuidv4(),
      name: req.body.projectName || 'Imported ' + sheetName,
      client: req.body.client || 'Unknown Client',
      contractor: req.body.contractor || 'Unknown Contractor',
      agreement_no: req.body.agreementNo || 'AGR-' + Math.floor(Math.random() * 10000),
      pac_amount: 0,
      contract_amount: 0,
      start_date: new Date().toISOString(),
      completion_date: new Date().toISOString()
    };
    
    dbHelper.insert('projects', newProject);
    
    let boqTotal = 0;
    
    // Simplistic parse: Assume rows have [S.No, Description, Unit, Qty, Rate] loosely
    // This is robust if the Excel format matches standard CGPWD BOQ lists.
    let insertedItemsCount = 0;
    for (let r = 0; r < rawData.length; r++) {
      const row = rawData[r];
      const sNo = row[0];
      const desc = row[1] || row[2];
      const qty = parseFloat(row[3] || row[4]);
      const rate = parseFloat(row[5] || row[6] || row[7]);
      
      // Look for valid rows roughly containing quantities and rates
      if (desc && !isNaN(qty) && !isNaN(rate)) {
        const itemAmount = qty * rate;
        boqTotal += itemAmount;
        
        dbHelper.insert('boq_items', {
          boq_id: uuidv4(),
          project_id: newProject.project_id,
          bill_no: 1, // default group
          bill_name: 'Main BOQ',
          serial_no: parseFloat(sNo) || (insertedItemsCount + 1),
          description: desc.toString(),
          unit: (row[2] || 'unit').toString(),
          boq_quantity: qty,
          sor_rate: rate,
          contract_rate: rate,
          boq_amount: itemAmount
        });
        insertedItemsCount++;
      }
    }
    
    // Update total contract amount
    dbHelper.query('UPDATE projects SET contract_amount = ? WHERE project_id = ?', [boqTotal, newProject.project_id]);

    res.status(201).json({ 
      message: 'BOQ Excel successfully imported!', 
      project_id: newProject.project_id,
      itemsImported: insertedItemsCount,
      totalAmount: boqTotal 
    });

  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/projects/:id/boq - Full BOQ
projectsRouter.get('/:id/boq', (req, res) => {
  try {
    const { id } = req.params as { id: string };
    const boqs = dbHelper.query('SELECT * FROM boq_items WHERE project_id = ? ORDER BY bill_no, serial_no ASC', [id]);
    res.json(boqs);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});
