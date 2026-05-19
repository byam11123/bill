export interface IPCBillInputs {
  work_done_this_bill: number;
  escalation_this_bill: number;
  variation_this_bill: number;
  
  work_done_upto_date: number;
  escalation_upto_date: number;
  variation_upto_date: number;
  gst_diff_upto_date: number;
  
  mobilization_advance: number;
  machinery_advance: number;
  advance_recovery: number;
  
  gross_prev_bill: number;
}

export interface DeductionsState {
  retention_money: number;
  royalty: number;
  cost_of_bill_form: number;
  key_person_penalty: number;
  withheld_dbm_bc: number;
  withheld_pqc: number;
  other_deductions: number;
  
  // These will be auto-calculated by this engine
  income_tax?: number;
  karmkar_tax?: number;
  sgst?: number;
  cgst?: number;
  total_deductions?: number;
}

export interface ChequeResult {
  subtotal: number;
  gross_upto_date: number;
  net_this_bill: number;
  deductions: DeductionsState;
  cheque_amount: number;
}

/**
 * Computes all dependent financial calculations for a complete IPC Bill.
 */
export function computeIPCAmounts(ipc: IPCBillInputs, deductions: DeductionsState): ChequeResult {
  const subtotal = 
    ipc.work_done_this_bill + 
    ipc.escalation_this_bill + 
    ipc.variation_this_bill;

  const grossUptoDate = 
    ipc.work_done_upto_date + 
    ipc.escalation_upto_date + 
    ipc.variation_upto_date + 
    ipc.gst_diff_upto_date + 
    ipc.mobilization_advance + 
    ipc.machinery_advance - 
    ipc.advance_recovery;

  const netThisBill = grossUptoDate - ipc.gross_prev_bill;

  // Compute statutory parameters as required by the state formula
  // Income tax is typically 2% of the net bill amount
  const income_tax = Math.round(netThisBill * 0.02 * 100) / 100;
  
  // Karmkar Tax (Labour Cess) is typically 1% of the work done subtotal this bill
  const karmkar_tax = Math.round(subtotal * 0.01 * 100) / 100;
  
  // SGST and CGST (assuming 1% deduction on govt works for net amount)
  const sgst = Math.round(netThisBill * 0.01 * 100) / 100;
  const cgst = Math.round(netThisBill * 0.01 * 100) / 100;

  // Aggregate deductions
  const total_deductions = 
    (deductions.retention_money || 0) +
    (deductions.royalty || 0) +
    income_tax +
    karmkar_tax +
    (deductions.cost_of_bill_form || 0) +
    (deductions.key_person_penalty || 0) +
    sgst +
    cgst +
    (deductions.withheld_dbm_bc || 0) +
    (deductions.withheld_pqc || 0) +
    (deductions.other_deductions || 0);

  const cheque_amount = netThisBill - total_deductions;

  return {
    subtotal: Math.round(subtotal * 100) / 100,
    gross_upto_date: Math.round(grossUptoDate * 100) / 100,
    net_this_bill: Math.round(netThisBill * 100) / 100,
    deductions: {
      ...deductions,
      income_tax,
      karmkar_tax,
      sgst,
      cgst,
      total_deductions: Math.round(total_deductions * 100) / 100
    },
    cheque_amount: Math.round(cheque_amount * 100) / 100
  };
}
