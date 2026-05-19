export interface PriceIndexBase {
  labour_lo: number;
  cement_co: number;
  steel_so: number;
  bitumen_bo: number;
  pol_fo: number;
  materials_mo: number;
  pl_labour_pct: number;
  pc_cement_pct: number;
  ps_steel_pct: number;
  pb_bitumen_pct: number;
  pf_pol_pct: number;
  pm_materials_pct: number;
}

export interface MonthlyIndex {
  labour_li: number;
  cement_ci: number;
  steel_si: number;
  bitumen_bi: number;
  pol_fi: number;
  materials_mi: number;
}

export interface Clause11CResult {
  vl: number; 
  vc: number; 
  vs: number;
  vb: number; 
  vf: number; 
  vm: number;
  total: number;
}

/**
 * calculateClause11C calculates the escalation values based on the CGPWD standard formula.
 *
 * @param R - Value of work done this month (after secured advance adjustment)
 * @param base - The baseline index numbers and percentages (P values)
 * @param current - The current month's index numbers
 */
export function calculateClause11C(
  R: number, 
  base: PriceIndexBase,
  current: MonthlyIndex
): Clause11CResult {
  
  if (R === 0) {
    return { vl: 0, vc: 0, vs: 0, vb: 0, vf: 0, vm: 0, total: 0 };
  }

  const CONSTANT = 0.85;

  // Formula: V = 0.85 × (P / 100) × R × (Li - Lo) / Lo
  const vl = CONSTANT * (base.pl_labour_pct / 100) * R * 
    (current.labour_li - base.labour_lo) / base.labour_lo;

  const vc = CONSTANT * (base.pc_cement_pct / 100) * R * 
    (current.cement_ci - base.cement_co) / base.cement_co;

  const vs = CONSTANT * (base.ps_steel_pct / 100) * R * 
    (current.steel_si - base.steel_so) / base.steel_so;

  const vb = CONSTANT * (base.pb_bitumen_pct / 100) * R * 
    (current.bitumen_bi - base.bitumen_bo) / base.bitumen_bo;

  const vf = CONSTANT * (base.pf_pol_pct / 100) * R * 
    (current.pol_fi - base.pol_fo) / base.pol_fo;

  const vm = CONSTANT * (base.pm_materials_pct / 100) * R * 
    (current.materials_mi - base.materials_mo) / base.materials_mo;

  const total = vl + vc + vs + vb + vf + vm;

  // Function to safely round to nearest integer as required by most govt bills
  // or exactly 2 decimals. The spec says 2 decimals max.
  const round2 = (num: number) => Math.round(num * 100) / 100;

  return {
    vl: round2(vl),
    vc: round2(vc),
    vs: round2(vs),
    vb: round2(vb),
    vf: round2(vf),
    vm: round2(vm),
    total: round2(total),
  };
}
