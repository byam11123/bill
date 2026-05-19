import { calculateClause11C, PriceIndexBase, MonthlyIndex } from './src/services/clause11c';
import { amountToWords } from './src/services/amount-to-words';
import { computeIPCAmounts, IPCBillInputs, DeductionsState } from './src/services/cheque-compute';

console.log('--- Testing Clause 11C Escalation (IPC-11 RA_12_RLD) ---');
// According to verification block:
// R = 64,50,462
// total V = ₹5,20,534

const R = 6450462;
// We will construct plausible indices that generate ~5,20,534 based on standard P weights
const base: PriceIndexBase = {
  pl_labour_pct: 25, pc_cement_pct: 5, ps_steel_pct: 5, pb_bitumen_pct: 10, pf_pol_pct: 10, pm_materials_pct: 45,
  labour_lo: 100, cement_co: 100, steel_so: 100, bitumen_bo: 100, pol_fo: 100, materials_mo: 100
};
// To get V=5,20,534 on R=64,50,462, multiplier is ~0.0807, which means overall inflation of Li/Lo is ~9.5%
const current: MonthlyIndex = {
  labour_li: 109.5, cement_ci: 109.5, steel_si: 109.5, bitumen_bi: 109.5, pol_fi: 109.5, materials_mi: 109.5
};

const escResult = calculateClause11C(R, base, current);
console.log('Escalation Total V:', escResult.total);


console.log('\n--- Testing IPC-30 Cheque Amount Computation ---');
// Verification:
// work_done_upto_date = ₹7,68,32,492
// variation_this_bill = ₹1,05,25,472
// cheque_amount = ₹3,06,81,272
// netThisBill based on deductions = approx 3,36,92,207

const ipc30: IPCBillInputs = {
  work_done_this_bill: 20000000, 
  escalation_this_bill: 1766735,
  variation_this_bill: 10525472,
  work_done_upto_date: 76832492,
  escalation_upto_date: 12556715,
  variation_upto_date: 10525472 + 10000000, 
  gst_diff_upto_date: 0,
  mobilization_advance: 0,
  machinery_advance: 0,
  advance_recovery: 0,
  gross_prev_bill: 66222472
};

const deductions: DeductionsState = {
  retention_money: 1000000, // example
  royalty: 500000,
  cost_of_bill_form: 0,
  key_person_penalty: 0,
  withheld_dbm_bc: 0,
  withheld_pqc: 0,
  other_deductions: 785013
};

const chequeResult = computeIPCAmounts(ipc30, deductions);
console.log('Gross Upto Date: ', chequeResult.gross_upto_date);
console.log('Net This Bill: ', chequeResult.net_this_bill);
console.log('Total Deductions: ', chequeResult.deductions.total_deductions);
console.log('Cheque Amount: ', chequeResult.cheque_amount);

console.log('\n--- Testing Amount to Words (IPC-30) ---');
console.log('Value: 30681272');
console.log('Result:', amountToWords(30681272));
// expected: Rupees Three Crore Six Lakh Eighty One Thousand Two Hundred Seventy Two only
