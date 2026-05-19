import { Router } from 'express';
import dbHelper from '../db/index';
import { v4 as uuidv4 } from 'uuid';

export const ipcsRouter = Router({ mergeParams: true });

// GET /api/projects/:id/ipcs - List all IPCs for a project
ipcsRouter.get('/', (req, res) => {
  try {
    const { id } = req.params as { id: string }; // project_id due to mergeParams from app router
    const ipcs = dbHelper.query('SELECT * FROM ipc_bills WHERE project_id = ? ORDER BY ipc_number DESC', [id]);
    res.json(ipcs);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/projects/:id/ipcs - Create new IPC (auto-fills carry-forward from prev)
ipcsRouter.post('/', (req, res) => {
  try {
    const { id } = req.params as { id: string };
    const data = req.body;
    
    // Auto-fill carry-forward amounts from previous IPC
    const prevIpcArray = dbHelper.query(
      'SELECT * FROM ipc_bills WHERE project_id = ? AND ipc_number = ?', 
      [id, data.ipc_number - 1]
    ) as any[];
    
    const prevIPC = prevIpcArray.length > 0 ? prevIpcArray[0] : null;

    const newIPC = {
      ipc_id: uuidv4(),
      project_id: id,
      ipc_number: data.ipc_number,
      period_from: data.period_from,
      period_to: data.period_to,
      work_done_prev_bill: prevIPC ? prevIPC.work_done_upto_date : 0,
      escalation_prev_bill: prevIPC ? prevIPC.escalation_upto_date : 0,
      variation_prev_bill: prevIPC ? prevIPC.variation_upto_date : 0,
      gross_prev_bill: prevIPC ? prevIPC.gross_upto_date : 0,
      status: 'draft',
      created_by: data.created_by || 'system'
    };

    dbHelper.insert('ipc_bills', newIPC);
    res.status(201).json(newIPC);
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});

// GET /api/ipcs/:ipc_id
ipcsRouter.get('/:ipc_id', (req, res) => {
  try {
    const { ipc_id } = req.params as { ipc_id: string };
    const ipc = dbHelper.query('SELECT * FROM ipc_bills WHERE ipc_id = ?', [ipc_id]) as any[];
    if (!ipc || ipc.length === 0) return res.status(404).json({ error: 'IPC not found' });
    res.json(ipc[0]);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// POST /api/ipcs/:ipc_id/submit - Submit for approval (SE action)
ipcsRouter.post('/:ipc_id/submit', (req, res) => {
  try {
    const { ipc_id } = req.params as { ipc_id: string };
    dbHelper.query("UPDATE ipc_bills SET status = 'submitted' WHERE ipc_id = ? AND status = 'draft'", [ipc_id]);
    
    dbHelper.insert('approval_log', {
      log_id: uuidv4(), 
      ipc_id, 
      approver_role: 'SE', 
      approver_name: req.body.approver_name || 'Sub Engineer', 
      action: 'submitted'
    });
    
    res.json({ success: true, status: 'submitted' });
  } catch (error: any) {
    res.status(400).json({ error: error.message });
  }
});
