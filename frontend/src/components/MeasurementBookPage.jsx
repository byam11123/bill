import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  fetchMbEntries, createMbEntry, updateMbEntry,
  submitMbEntry, approveMbEntry, deleteMbEntry,
  fetchActivityLog, fetchSheetData,
  fetchCategory, setCategory,
  fetchIpcBillingSummary,
  fetchUptoDateSnapshot,
} from '../api';
import { CATEGORIES, CATEGORY_KEYS, getCategoryConfig } from '../categoryConfig';


// ─── CONSTANTS ────────────────────────────────────────────────────────────────

const ENTRY_TYPES = {
  LBD: { label: 'LBD (General)' },
  ROAD: { label: 'ROAD (Chainage)' },
  STEEL: { label: 'STEEL (Reinf.)' },
  NOS: { label: 'NOS (Count)' },
};

const STATUS_META = {
  DRAFT: { label: 'Draft', bg: '#1e2640', color: '#7a95c8', border: '#2a3a6a' },
  SUBMITTED: { label: 'Submitted', bg: '#2a2218', color: '#d4a028', border: '#5a4010' },
  APPROVED: { label: 'Approved', bg: '#1a2d1a', color: '#5a9c5a', border: '#2a5a2a' },
};

const ACTION_ICONS = { CREATED: '✚', UPDATED: '✎', SUBMITTED: '↑', APPROVED: '✔', DELETED: '✕' };

// ─── CALC PREVIEW ─────────────────────────────────────────────────────────────

function calcPreview(form) {
  if (form.is_manual) return parseFloat(form.quantity) || 0;
  const n = k => parseFloat(form[k]) || 0;
  switch (form.entry_type) {
    case 'LBD': return n('no') * n('length') * n('width') * n('depth');
    case 'ROAD': return (n('to_ch') - n('from_ch')) * n('width') * n('thickness');
    case 'STEEL': return n('num_bars') * n('cutting_len') * n('unit_wt');
    default: return n('quantity');
  }
}

const emptyForm = (type = 'LBD') => ({
  entry_type: type, description: '', no: '', length: '', width: '', depth: '',
  side: 'B/S', from_ch: '', to_ch: '', thickness: '',
  bar_dia: '', spacing: '', num_bars: '', cutting_len: '', unit_wt: '',
  date_loc: '', unit: '', rate: '', quantity: '', is_manual: false, ipc_no: '', remarks: '',
});

const inputStyle = {
  width: '100%', padding: '6px 8px', fontSize: '12px',
  background: 'var(--color-bg-secondary)',
  border: '1px solid var(--color-border-primary)',
  borderRadius: '4px', color: 'var(--color-text-primary)', outline: 'none',
};
const labelStyle = { fontSize: '11px', color: 'var(--color-text-secondary)', marginBottom: '3px', display: 'block' };

// ─── ENTRY FORM MODAL ─────────────────────────────────────────────────────────

function EntryForm({ boqNo, editEntry, onClose }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(editEntry ? {
    entry_type: editEntry.entry_type,
    description: editEntry.description || '',
    no: editEntry.no ?? '', length: editEntry.length ?? '', width: editEntry.width ?? '', depth: editEntry.depth ?? '',
    side: editEntry.side || 'B/S', from_ch: editEntry.from_ch ?? '', to_ch: editEntry.to_ch ?? '', thickness: editEntry.thickness ?? '',
    bar_dia: editEntry.bar_dia ?? '', spacing: editEntry.spacing ?? '', num_bars: editEntry.num_bars ?? '',
    cutting_len: editEntry.cutting_len ?? '', unit_wt: editEntry.unit_wt ?? '',
    date_loc: editEntry.date_loc || '', unit: editEntry.unit || '', rate: editEntry.rate ?? '',
    quantity: editEntry.quantity ?? '', is_manual: !!editEntry.is_manual, ipc_no: editEntry.ipc_no || '', remarks: editEntry.remarks || '',
  } : emptyForm());
  const [error, setError] = useState('');

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const preview = calcPreview(form);

  const saveMut = useMutation({
    mutationFn: () => editEntry ? updateMbEntry(editEntry.id, form) : createMbEntry(boqNo, form),
    onSuccess: () => { qc.invalidateQueries(['mb', boqNo]); qc.invalidateQueries(['activity', boqNo]); onClose(); },
    onError: e => setError(e.message),
  });

  const F = ({ label, name, type = 'text', step, disabled }) => (
    <div style={{ marginBottom: '10px' }}>
      <label style={labelStyle}>{label}</label>
      <input type={type} step={step} value={form[name]}
        onChange={e => set(name, e.target.value)}
        disabled={disabled}
        style={{ ...inputStyle, opacity: disabled ? 0.5 : 1 }} />
    </div>
  );

  const calcDisabled = form.is_manual;

  const formBody = () => {
    switch (form.entry_type) {
      case 'LBD': return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: '10px' }}>
          <div style={{ gridColumn: '1/-1' }}><F label="Description" name="description" /></div>
          <F label="No. (neg = deduct)" name="no" type="number" step="any" disabled={calcDisabled} />
          <F label="Length L (m)" name="length" type="number" step="any" disabled={calcDisabled} />
          <F label="Width B (m)" name="width" type="number" step="any" disabled={calcDisabled} />
          <F label="Depth D (m)" name="depth" type="number" step="any" disabled={calcDisabled} />
        </div>
      );
      case 'ROAD': return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: '10px' }}>
          <div style={{ gridColumn: '1/-1' }}><F label="Description" name="description" /></div>
          <div>
            <label style={labelStyle}>Side</label>
            <select value={form.side} onChange={e => set('side', e.target.value)} style={inputStyle}>
              {['B/S', 'LHS', 'RHS'].map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <F label="From Ch. (m)" name="from_ch" type="number" step="any" disabled={calcDisabled} />
          <F label="To Ch. (m)" name="to_ch" type="number" step="any" disabled={calcDisabled} />
          <F label="Width (m)" name="width" type="number" step="any" disabled={calcDisabled} />
          <F label="Thickness (m)" name="thickness" type="number" step="any" disabled={calcDisabled} />
        </div>
      );
      case 'STEEL': return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: '10px' }}>
          <div style={{ gridColumn: '1/-1' }}><F label="Bar Description" name="description" /></div>
          <F label="Dia (mm)" name="bar_dia" type="number" step="any" disabled={calcDisabled} />
          <F label="Spacing (mm)" name="spacing" type="number" step="any" />
          <F label="No. of Bars" name="num_bars" type="number" step="any" disabled={calcDisabled} />
          <F label="Cutting Len (m)" name="cutting_len" type="number" step="any" disabled={calcDisabled} />
          <F label="Unit Wt (kg/m)" name="unit_wt" type="number" step="any" disabled={calcDisabled} />
        </div>
      );
      case 'NOS': return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: '10px' }}>
          <F label="Date / Location" name="date_loc" />
          <div style={{ gridColumn: '2/5' }}><F label="Description" name="description" /></div>
          <F label="Unit" name="unit" />
          <F label="Quantity" name="quantity" type="number" step="any" />
          <F label="Rate (₹)" name="rate" type="number" step="any" />
        </div>
      );
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
      <div style={{ background: 'var(--color-bg-primary)', borderRadius: '12px', width: '100%', maxWidth: '880px', boxShadow: '0 24px 64px rgba(0,0,0,0.6)', maxHeight: '90vh', overflowY: 'auto' }}>
        {/* Header */}
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-border-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: '15px', fontWeight: 700 }}>{editEntry ? 'Edit Entry' : 'New Measurement Entry'}</div>
            <div style={{ fontSize: '11px', color: 'var(--color-text-tertiary)' }}>BOQ No: {boqNo}</div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: '18px', cursor: 'pointer', color: 'var(--color-text-secondary)' }}>✕</button>
        </div>

        <div style={{ padding: '20px' }}>
          {/* Type selector */}
          {!editEntry && (
            <div style={{ marginBottom: '16px' }}>
              <label style={labelStyle}>Entry Type</label>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {Object.entries(ENTRY_TYPES).map(([key, { label }]) => (
                  <button key={key} onClick={() => setForm(emptyForm(key))} style={{
                    padding: '6px 14px', fontSize: '12px', borderRadius: '6px', cursor: 'pointer', fontWeight: form.entry_type === key ? 700 : 400,
                    border: `1px solid ${form.entry_type === key ? 'var(--color-accent)' : 'var(--color-border-primary)'}`,
                    background: form.entry_type === key ? 'var(--color-accent)' : 'transparent',
                    color: form.entry_type === key ? '#fff' : 'var(--color-text-secondary)',
                  }}>{label}</button>
                ))}
              </div>
            </div>
          )}

          {formBody()}

          {/* Manual override */}
          {form.entry_type !== 'NOS' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: '10px 0', padding: '8px 12px', background: 'var(--color-bg-secondary)', borderRadius: '6px', flexWrap: 'wrap' }}>
              <input id="manual" type="checkbox" checked={form.is_manual} onChange={e => set('is_manual', e.target.checked)} />
              <label htmlFor="manual" style={{ fontSize: '12px', color: 'var(--color-text-secondary)', cursor: 'pointer' }}>Manual Override (disable formula, type quantity directly)</label>
              {form.is_manual && (
                <input type="number" step="any" value={form.quantity} onChange={e => set('quantity', e.target.value)}
                  placeholder="Enter quantity" style={{ ...inputStyle, width: '140px', marginLeft: '8px' }} />
              )}
            </div>
          )}

          {/* Preview */}
          <div style={{ padding: '10px 14px', background: 'rgba(55,138,221,0.08)', borderRadius: '6px', marginBottom: '10px', display: 'flex', gap: '14px', alignItems: 'center' }}>
            <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>Calculated Qty:</span>
            <span style={{ fontSize: '22px', fontWeight: 800, color: '#378ADD' }}>{preview.toFixed(4)}</span>
            <span style={{ fontSize: '11px', color: 'var(--color-text-tertiary)' }}>{form.entry_type === 'STEEL' ? 'kg' : form.entry_type === 'ROAD' ? 'cum' : 'units'}</span>
            {(parseFloat(form.no) < 0 || preview < 0) && <span style={{ fontSize: '11px', background: 'rgba(220,60,60,0.2)', color: '#e87070', padding: '2px 8px', borderRadius: '20px', fontWeight: 600 }}>⊖ DEDUCTION</span>}
          </div>

          {/* IPC No. Assignment */}
          <div style={{ marginBottom: '16px' }}>
            <label style={labelStyle}>IPC No. (Billing Period Assignment)</label>
            <select value={form.ipc_no || ''} onChange={e => set('ipc_no', e.target.value || null)} style={{ ...inputStyle, fontWeight: form.ipc_no ? 600 : 400 }}>
              <option value="">— Not Assigned (will not appear in IPC summary) —</option>
              {Array.from({ length: 30 }, (_, i) => i + 1).map(num => {
                const ipcLabel = `IPC-${num}`;
                const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                const year = num <= 12 ? 2024 : 2025;
                const monthIdx = (num - 1) % 12;
                return (
                  <option key={num} value={ipcLabel}>{ipcLabel} ({monthNames[monthIdx]} {year})</option>
                );
              })}
            </select>
            {!form.ipc_no && (
              <div style={{ fontSize: '10px', color: 'var(--color-text-tertiary)', marginTop: '4px' }}>
                ⚠ Entries without an IPC No. won't appear in the IPC Billing Summary
              </div>
            )}
          </div>

          {/* Remarks */}
          <div style={{ marginBottom: '16px' }}>
            <label style={labelStyle}>Remarks</label>
            <input value={form.remarks} onChange={e => set('remarks', e.target.value)} style={inputStyle} placeholder="JMB Ref / Page / Date..." />
          </div>

          {error && <div style={{ padding: '10px 14px', background: 'rgba(220,60,60,0.12)', borderRadius: '6px', color: '#e87070', fontSize: '12px', marginBottom: '12px' }}>⚠ {error}</div>}

          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
            <button onClick={onClose} style={{ padding: '8px 18px', borderRadius: '6px', fontSize: '12px', border: '1px solid var(--color-border-primary)', background: 'transparent', color: 'var(--color-text-secondary)', cursor: 'pointer' }}>Cancel</button>
            <button onClick={() => saveMut.mutate()} disabled={saveMut.isPending} style={{ padding: '8px 22px', borderRadius: '6px', fontSize: '12px', border: 'none', background: 'var(--color-accent)', color: '#fff', cursor: 'pointer', fontWeight: 700 }}>
              {saveMut.isPending ? 'Saving…' : editEntry ? 'Update Entry' : 'Save as Draft'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── ACTIVITY LOG PANEL ───────────────────────────────────────────────────────

function ActivityLogPanel({ boqNo }) {
  const { data: logs = [], isLoading } = useQuery({
    queryKey: ['activity', boqNo],
    queryFn: () => fetchActivityLog(boqNo),
    refetchInterval: 10000,
  });

  return (
    <div style={{ background: 'var(--color-bg-primary)', border: '1px solid var(--color-border-primary)', borderRadius: '10px', overflow: 'hidden' }}>
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--color-border-primary)', fontWeight: 700, fontSize: '13px' }}>
        📜 Activity Log
      </div>
      {isLoading
        ? <div style={{ padding: '20px', textAlign: 'center', fontSize: '12px', color: 'var(--color-text-tertiary)' }}>Loading…</div>
        : logs.length === 0
          ? <div style={{ padding: '24px', textAlign: 'center', fontSize: '12px', color: 'var(--color-text-tertiary)' }}>No activity yet.</div>
          : <div style={{ maxHeight: '360px', overflowY: 'auto' }}>
            {logs.map(log => (
              <div key={log.id} style={{ padding: '10px 16px', borderBottom: '1px solid var(--color-border-primary)', display: 'flex', gap: '10px' }}>
                <div style={{
                  width: 26, height: 26, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: '11px', fontWeight: 700, flexShrink: 0,
                  background: log.action === 'APPROVED' ? '#1a2d1a' : log.action === 'SUBMITTED' ? '#2a2218' : log.action === 'DELETED' ? '#2d1a1a' : '#1e2640',
                  color: log.action === 'APPROVED' ? '#5a9c5a' : log.action === 'SUBMITTED' ? '#d4a028' : log.action === 'DELETED' ? '#e87070' : '#7a95c8',
                }}>{ACTION_ICONS[log.action] || '•'}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '12px' }}>
                    <strong>{log.action}</strong>
                    {log.field && <span style={{ color: 'var(--color-text-tertiary)' }}> · {log.field}</span>}
                    {log.entry_id && <span style={{ color: 'var(--color-text-tertiary)' }}> · #{log.entry_id}</span>}
                  </div>
                  {log.note && <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)', marginTop: 2 }}>{log.note}</div>}
                  {log.old_value && log.new_value && (
                    <div style={{ fontSize: '11px', marginTop: 2 }}>
                      <span style={{ color: '#e87070' }}>{log.old_value}</span>{' → '}<span style={{ color: '#5a9c5a' }}>{log.new_value}</span>
                    </div>
                  )}
                  <div style={{ fontSize: '10px', color: 'var(--color-text-tertiary)', marginTop: 3 }}>{log.created_at}</div>
                </div>
              </div>
            ))}
          </div>
      }
    </div>
  );
}

// ─── GOOGLE SHEET VIEWER (Category-Aware) ────────────────────────────────────

function GoogleSheetViewer({ boqNo, category, dataStartRow }) {
  const cfg = getCategoryConfig(category);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['sheet', boqNo],
    queryFn: () => fetchSheetData(boqNo),
  });

  if (isLoading) return (
    <div style={{ padding: '40px', textAlign: 'center', color: 'var(--color-text-tertiary)', fontSize: '12px' }}>
      Loading live data from Google Sheet tab "{boqNo}"…
    </div>
  );

  if (!category) return (
    <div style={{ padding: '40px', textAlign: 'center', background: 'rgba(55,138,221,0.06)', borderRadius: '8px', border: '1px dashed var(--color-border-primary)' }}>
      <div style={{ fontSize: '28px', marginBottom: '10px' }}>🏷️</div>
      <div style={{ fontSize: '14px', fontWeight: 600, marginBottom: '6px' }}>No Category Assigned</div>
      <div style={{ fontSize: '12px', color: 'var(--color-text-tertiary)' }}>
        Use the <strong>Set Category</strong> button above to assign a measurement type.<br />
        This ensures the correct column headers are used when displaying your sheet data.
      </div>
    </div>
  );

  if (isError || !data || data.notFound) return (
    <div style={{ padding: '40px', textAlign: 'center', color: 'var(--color-text-tertiary)', fontSize: '12px', background: 'var(--color-bg-secondary)', borderRadius: '8px' }}>
      <div style={{ fontSize: '28px', marginBottom: '10px' }}>📄</div>
      <strong>No sheet tab found for BOQ No. "{boqNo}"</strong><br />
      <span style={{ fontSize: '11px' }}>In your Google Spreadsheet, create a sheet tab named exactly <code style={{ background: 'rgba(255,255,255,0.1)', padding: '1px 5px', borderRadius: '3px' }}>{boqNo}</code>.</span>
    </div>
  );

  const allRows = data.rows || [];
  const effectiveStart = dataStartRow ?? cfg.dataStartRow;

  // Find where actual measurement data ends by scanning backwards
  // Data rows have content in the first 3-4 columns (S No, RFI, Date, Description)
  // Summary rows below have empty first columns and only values at the end
  let lastDataRowIdx = -1;
  for (let i = allRows.length - 1; i >= effectiveStart; i--) {
    const row = allRows[i];
    // Check if the row has meaningful data in the first 4 columns
    const hasDataInStart = row.slice(0, 4).some(cell => cell && String(cell).trim() !== '');
    if (hasDataInStart) {
      lastDataRowIdx = i;
      break;
    }
  }

  // If found, show up to and including the last data row
  // If not found, fall back to all rows
  const dataRows = lastDataRowIdx >= 0
    ? allRows.slice(effectiveStart, lastDataRowIdx + 1)
    : allRows.slice(effectiveStart);

  if (dataRows.length === 0) return (
    <div style={{ padding: '30px', textAlign: 'center', color: 'var(--color-text-tertiary)', fontSize: '12px' }}>
      Sheet tab "{boqNo}" exists but has no data from row {effectiveStart + 1} onwards.
    </div>
  );

  // Use category column definitions if available, else auto-detect from row 0
  const useAutoHeaders = !cfg.columns || cfg.columns.length === 0;
  const autoHeaders = useAutoHeaders ? (allRows[0] || []) : [];
  const colDefs = useAutoHeaders
    ? autoHeaders.map((h, i) => ({ label: h || `Col ${i + 1}`, align: 'left', isQty: false }))
    : cfg.columns;

  // Compute qty total from the designated column
  let qtyTotal = 0;
  if (cfg.qtyColIndex >= 0) {
    dataRows.forEach(row => {
      const v = parseFloat(row[cfg.qtyColIndex]);
      if (!isNaN(v)) qtyTotal += v;
    });
  }

  const isSummaryRow = (row) => {
    // Heuristic: if first two cells are empty and a numeric value appears later, it's likely a total/sub-total row
    const firstCellEmpty = !row[0] || String(row[0]).trim() === '';
    const secondCellEmpty = !row[1] || String(row[1]).trim() === '';
    return firstCellEmpty && secondCellEmpty;
  };

  return (
    <div>
      <div style={{ fontSize: '11px', color: 'var(--color-text-tertiary)', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '10px' }}>
        <span>📊 Sheet <strong>"{boqNo}"</strong> · {dataRows.length} data rows · Category: <strong style={{ color: 'var(--color-text-primary)' }}>{cfg.label}</strong></span>
        {cfg.qtyColIndex >= 0 && (
          <span style={{ marginLeft: 'auto', background: 'rgba(55,138,221,0.1)', padding: '3px 10px', borderRadius: '20px', color: '#378ADD', fontWeight: 700, fontSize: '12px' }}>
            Grand Total Qty: {qtyTotal.toLocaleString('en-IN', { maximumFractionDigits: 3 })}
          </span>
        )}
      </div>

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
          <thead>
            <tr style={{ background: 'var(--color-bg-secondary)', position: 'sticky', top: 0 }}>
              {colDefs.map((col, i) => (
                <th key={i} style={{
                  padding: '9px 10px',
                  textAlign: col.align || 'left',
                  color: col.isQty ? '#378ADD' : 'var(--color-text-tertiary)',
                  fontSize: '10px', fontWeight: 700,
                  borderBottom: '2px solid var(--color-border-primary)',
                  whiteSpace: 'nowrap',
                  minWidth: col.width || 60,
                  background: col.isQty ? 'rgba(55,138,221,0.08)' : 'var(--color-bg-secondary)',
                }}>
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {dataRows.map((row, ri) => {
              const isSummary = isSummaryRow(row);
              return (
                <tr key={ri} style={{
                  borderBottom: '1px solid var(--color-border-primary)',
                  background: isSummary
                    ? 'rgba(55,138,221,0.06)'
                    : ri % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)',
                }}>
                  {colDefs.map((col, ci) => {
                    const rawVal = row[ci] ?? '';
                    const numVal = parseFloat(rawVal);
                    const isNumeric = rawVal !== '' && !isNaN(numVal);
                    return (
                      <td key={ci} style={{
                        padding: '8px 10px',
                        textAlign: col.align || (isNumeric ? 'right' : 'left'),
                        color: col.isQty
                          ? (numVal < 0 ? '#e87070' : '#378ADD')
                          : isSummary ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                        fontWeight: col.isQty ? 700 : isSummary ? 600 : 400,
                        whiteSpace: 'nowrap',
                        maxWidth: '220px',
                        overflow: 'hidden', textOverflow: 'ellipsis',
                        background: col.isQty ? 'rgba(55,138,221,0.04)' : 'transparent',
                      }}>
                        {rawVal}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
          {cfg.qtyColIndex >= 0 && (
            <tfoot>
              <tr style={{ background: 'var(--color-bg-secondary)', borderTop: '2px solid var(--color-border-primary)' }}>
                <td colSpan={cfg.qtyColIndex} style={{ padding: '10px', textAlign: 'right', fontSize: '11px', fontWeight: 700, color: 'var(--color-text-secondary)' }}>
                  Total Quantity:
                </td>
                <td style={{ padding: '10px', textAlign: 'right', fontSize: '15px', fontWeight: 800, color: '#378ADD' }}>
                  {qtyTotal.toLocaleString('en-IN', { maximumFractionDigits: 3 })}
                </td>
                {cfg.columns.slice(cfg.qtyColIndex + 1).map((_, i) => <td key={i} />)}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}

// ─── QUANTITY SNAPSHOT CARD (Upto Date from Google Sheet) ─────────────────────

function QuantitySnapshotCard({ boqNo }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['upto-date', boqNo],
    queryFn: () => fetchUptoDateSnapshot(boqNo),
    refetchInterval: 30000, // Refetch every 30 seconds
  });

  if (isLoading) {
    return (
      <div style={{ background: 'var(--color-bg-primary)', border: '1px solid var(--color-border-primary)', borderRadius: '10px', padding: '16px', marginBottom: '16px' }}>
        <div style={{ fontSize: '11px', color: 'var(--color-text-tertiary)', textAlign: 'center' }}>Loading snapshot…</div>
      </div>
    );
  }

  if (isError || !data || data.notFound) {
    return null; // Don't show anything if no data available
  }

  const { thisBillQty, uptoLastBillQty, uptoDateQty, unit } = data;

  // Check if we have meaningful data
  const hasData = thisBillQty > 0 || uptoLastBillQty > 0 || uptoDateQty > 0;
  if (!hasData) return null;

  const snapshotItems = [
    { label: 'This Bill', value: thisBillQty, color: '#378ADD', bg: 'rgba(55,138,221,0.08)' },
    { label: 'Upto Last Bill', value: uptoLastBillQty, color: '#d4a028', bg: 'rgba(212,160,40,0.08)' },
    { label: 'Upto Date', value: uptoDateQty, color: '#5a9c5a', bg: 'rgba(90,156,90,0.08)' },
  ];

  return (
    <div style={{ background: 'var(--color-bg-primary)', border: '1px solid var(--color-border-primary)', borderRadius: '10px', overflow: 'hidden', marginBottom: '16px' }}>
      <div style={{ padding: '10px 16px', borderBottom: '1px solid var(--color-border-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontWeight: 700, fontSize: '12px', color: '#378ADD' }}>📊 Quantity Snapshot</div>
        <div style={{ fontSize: '10px', color: 'var(--color-text-tertiary)' }}>From Google Sheet</div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1px', background: 'var(--color-border-primary)' }}>
        {snapshotItems.map((item, idx) => (
          <div key={idx} style={{ background: 'var(--color-bg-primary)', padding: '14px 12px', textAlign: 'center' }}>
            <div style={{ fontSize: '10px', color: 'var(--color-text-tertiary)', marginBottom: '6px', fontWeight: 600 }}>{item.label}</div>
            <div style={{ fontSize: '18px', fontWeight: 800, color: item.color }}>
              {item.value > 0 ? item.value.toLocaleString('en-IN', { maximumFractionDigits: 3 }) : '—'}
            </div>
            {unit && <div style={{ fontSize: '9px', color: 'var(--color-text-tertiary)', marginTop: '2px' }}>{unit}</div>}
          </div>
        ))}
      </div>

      {/* Progress bar: This Bill vs Upto Date */}
      {uptoDateQty > 0 && thisBillQty > 0 && (
        <div style={{ padding: '10px 16px', borderTop: '1px solid var(--color-border-primary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '10px', color: 'var(--color-text-tertiary)', marginBottom: '4px' }}>
            <span>This Bill Progress</span>
            <span>{((thisBillQty / uptoDateQty) * 100).toFixed(1)}%</span>
          </div>
          <div style={{ height: '4px', background: 'var(--color-border-primary)', borderRadius: '2px', overflow: 'hidden' }}>
            <div style={{ width: `${Math.min(100, (thisBillQty / uptoDateQty) * 100)}%`, height: '100%', background: 'linear-gradient(90deg, #378ADD, #5a9c5a)', borderRadius: '2px', transition: 'width .4s' }} />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── IPC BILLING SUMMARY ──────────────────────────────────────────────────────

function IpcBillingSummary({ boqNo }) {
  const { data, isLoading } = useQuery({
    queryKey: ['ipc-summary', boqNo],
    queryFn: () => fetchIpcBillingSummary(boqNo),
    refetchInterval: 10000,
  });

  const summary = data?.summary || [];
  const totalQty = data?.total_quantity || 0;

  if (isLoading) {
    return (
      <div style={{ background: 'var(--color-bg-primary)', border: '1px solid var(--color-border-primary)', borderRadius: '10px', overflow: 'hidden', marginBottom: '16px' }}>
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--color-border-primary)', fontWeight: 700, fontSize: '13px' }}>
          📊 IPC Billing Summary
        </div>
        <div style={{ padding: '20px', textAlign: 'center', fontSize: '12px', color: 'var(--color-text-tertiary)' }}>
          Loading…
        </div>
      </div>
    );
  }

  if (summary.length === 0) {
    return (
      <div style={{ background: 'var(--color-bg-primary)', border: '1px solid var(--color-border-primary)', borderRadius: '10px', overflow: 'hidden', marginBottom: '16px' }}>
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--color-border-primary)', fontWeight: 700, fontSize: '13px' }}>
          📊 IPC Billing Summary
        </div>
        <div style={{ padding: '20px', textAlign: 'center', fontSize: '12px', color: 'var(--color-text-tertiary)' }}>
          No approved entries yet. Entries will appear here once you approve workflow entries with an IPC No. assigned.
        </div>
      </div>
    );
  }

  return (
    <div style={{ background: 'var(--color-bg-primary)', border: '1px solid var(--color-border-primary)', borderRadius: '10px', overflow: 'hidden', marginBottom: '16px' }}>
      <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--color-border-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontWeight: 700, fontSize: '13px' }}>📊 IPC Billing Summary</div>
        <div style={{ fontSize: '11px', color: 'var(--color-text-tertiary)' }}>
          {summary.length} IPC period{summary.length > 1 ? 's' : ''}
        </div>
      </div>

      <div style={{ maxHeight: '320px', overflowY: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
          <thead>
            <tr style={{ background: 'rgba(55,138,221,0.08)', position: 'sticky', top: 0 }}>
              <th style={{ padding: '8px 12px', textAlign: 'left', color: '#378ADD', fontSize: '10px', fontWeight: 700, borderBottom: '1px solid var(--color-border-primary)', whiteSpace: 'nowrap' }}>
                IPC No.
              </th>
              <th style={{ padding: '8px 12px', textAlign: 'left', color: 'var(--color-text-tertiary)', fontSize: '10px', fontWeight: 700, borderBottom: '1px solid var(--color-border-primary)', whiteSpace: 'nowrap' }}>
                From Date
              </th>
              <th style={{ padding: '8px 12px', textAlign: 'left', color: 'var(--color-text-tertiary)', fontSize: '10px', fontWeight: 700, borderBottom: '1px solid var(--color-border-primary)', whiteSpace: 'nowrap' }}>
                To Date
              </th>
              <th style={{ padding: '8px 12px', textAlign: 'right', color: '#378ADD', fontSize: '10px', fontWeight: 700, borderBottom: '1px solid var(--color-border-primary)', whiteSpace: 'nowrap' }}>
                Quantity
              </th>
              <th style={{ padding: '8px 12px', textAlign: 'center', color: 'var(--color-text-tertiary)', fontSize: '10px', fontWeight: 700, borderBottom: '1px solid var(--color-border-primary)', whiteSpace: 'nowrap' }}>
                Entries
              </th>
            </tr>
          </thead>
          <tbody>
            {summary.map((row, idx) => (
              <tr key={row.ipc_no} style={{
                borderBottom: '1px solid var(--color-border-primary)',
                background: idx % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.01)',
              }}>
                <td style={{ padding: '8px 12px', fontWeight: 700, color: '#378ADD', fontSize: '12px' }}>
                  {row.ipc_no}
                </td>
                <td style={{ padding: '8px 12px', color: 'var(--color-text-secondary)', fontSize: '11px' }}>
                  {row.from_date}
                </td>
                <td style={{ padding: '8px 12px', color: 'var(--color-text-secondary)', fontSize: '11px' }}>
                  {row.to_date}
                </td>
                <td style={{ padding: '8px 12px', textAlign: 'right', fontWeight: 700, color: '#378ADD', fontSize: '12px' }}>
                  {row.quantity > 0 ? row.quantity.toFixed(3) : '—'}
                </td>
                <td style={{ padding: '8px 12px', textAlign: 'center', color: 'var(--color-text-tertiary)', fontSize: '11px' }}>
                  {row.entry_count}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{ background: 'var(--color-bg-secondary)', borderTop: '2px solid var(--color-border-primary)' }}>
              <td colSpan={3} style={{ padding: '10px 12px', textAlign: 'right', fontSize: '11px', fontWeight: 700, color: 'var(--color-text-secondary)' }}>
                Grand Total:
              </td>
              <td style={{ padding: '10px 12px', textAlign: 'right', fontSize: '14px', fontWeight: 800, color: '#378ADD' }}>
                {totalQty.toFixed(3)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

// ─── MAIN PAGE ────────────────────────────────────────────────────────────────

export default function MeasurementBookPage({ boqNo, particulars, unit, boqQty, onBack }) {
  const qc = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [editEntry, setEditEntry] = useState(null);
  const [activeTab, setActiveTab] = useState('sheet');
  const [showCatPicker, setShowCatPicker] = useState(false);
  const [pickerCat, setPickerCat] = useState('');
  const [pickerRow, setPickerRow] = useState('11');
  const [error, setError] = useState('');

  // Fetch current category
  const { data: catData, refetch: refetchCat } = useQuery({
    queryKey: ['category', boqNo],
    queryFn: () => fetchCategory(boqNo),
  });
  const currentCategory = catData?.category || null;
  const currentStartRow = catData?.data_start_row ?? 11;

  // Save category
  const saveCatMut = useMutation({
    mutationFn: () => setCategory(boqNo, pickerCat, parseInt(pickerRow) || 11),
    onSuccess: () => { refetchCat(); qc.invalidateQueries(['sheet', boqNo]); setShowCatPicker(false); },
    onError: e => setError(e.message),
  });

  const { data, isLoading } = useQuery({
    queryKey: ['mb', boqNo],
    queryFn: () => fetchMbEntries(boqNo),
    refetchInterval: 10000,
  });

  const entries = data?.entries || [];
  const summary = data?.summary || { approved: 0, submitted: 0, draft: 0 };
  const pct = boqQty > 0 ? Math.min(100, (summary.approved / boqQty) * 100) : 0;

  const err = e => setError(e.message);
  const refresh = () => { qc.invalidateQueries(['mb', boqNo]); qc.invalidateQueries(['activity', boqNo]); setError(''); };

  const submitMut = useMutation({ mutationFn: id => submitMbEntry(id), onSuccess: refresh, onError: err });
  const approveMut = useMutation({ mutationFn: id => approveMbEntry(id), onSuccess: refresh, onError: err });
  const deleteMut = useMutation({ mutationFn: id => deleteMbEntry(id), onSuccess: refresh, onError: err });

  const tableCells = e => {
    switch (e.entry_type) {
      case 'ROAD': return [e.side, e.from_ch, e.to_ch, e.width, e.thickness];
      case 'STEEL': return [e.bar_dia, e.spacing, e.num_bars, e.cutting_len, e.unit_wt];
      case 'NOS': return [e.date_loc, e.unit, e.quantity, e.rate];
      default: return [e.no, e.length, e.width, e.depth];
    }
  };

  const tabBtn = (id, label) => (
    <button onClick={() => setActiveTab(id)} style={{
      padding: '8px 18px', fontSize: '13px',
      fontWeight: activeTab === id ? 700 : 400,
      background: 'none', border: 'none',
      borderBottom: `2px solid ${activeTab === id ? 'var(--color-accent)' : 'transparent'}`,
      color: activeTab === id ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)',
      cursor: 'pointer', paddingBottom: '10px', transition: 'all .15s',
    }}>{label}</button>
  );

  const inStyle = { width: '100%', padding: '7px 10px', fontSize: '12px', background: 'var(--color-bg-secondary)', border: '1px solid var(--color-border-primary)', borderRadius: '6px', color: 'var(--color-text-primary)', outline: 'none' };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--color-bg-canvas)' }}>

      {/* Top bar */}
      <div style={{ background: 'var(--color-bg-primary)', borderBottom: '1px solid var(--color-border-primary)', padding: '12px 24px', display: 'flex', alignItems: 'center', gap: '12px' }}>
        <button onClick={onBack} style={{ padding: '6px 14px', borderRadius: '6px', fontSize: '12px', border: '1px solid var(--color-border-primary)', background: 'transparent', color: 'var(--color-text-secondary)', cursor: 'pointer' }}>← Back</button>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: '15px', fontWeight: 700 }}>📐 Measurement Book · BOQ No. {boqNo}</div>
          <div style={{ fontSize: '11px', color: 'var(--color-text-tertiary)', marginTop: '2px' }}>{particulars}</div>
        </div>
        {/* Category badge + Setter */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {currentCategory
            ? <span style={{ fontSize: '11px', padding: '4px 10px', borderRadius: '20px', background: 'rgba(55,138,221,0.12)', color: '#378ADD', border: '1px solid rgba(55,138,221,0.3)', fontWeight: 600 }}>
              🏷️ {getCategoryConfig(currentCategory).label}
            </span>
            : <span style={{ fontSize: '11px', padding: '4px 10px', borderRadius: '20px', background: 'rgba(220,60,60,0.1)', color: '#e87070', border: '1px solid rgba(220,60,60,0.2)', fontWeight: 600 }}>
              ⚠ No Category
            </span>
          }
          <button onClick={() => { setPickerCat(currentCategory || ''); setPickerRow(String(currentStartRow)); setShowCatPicker(true); }}
            style={{ padding: '6px 12px', fontSize: '11px', borderRadius: '6px', border: '1px solid var(--color-border-primary)', background: 'var(--color-bg-secondary)', color: 'var(--color-text-secondary)', cursor: 'pointer' }}>
            Set Category
          </button>
        </div>
        <button onClick={() => { setEditEntry(null); setShowForm(true); }}
          style={{ padding: '8px 18px', borderRadius: '8px', fontSize: '12px', border: 'none', background: 'var(--color-accent)', color: '#fff', cursor: 'pointer', fontWeight: 700 }}>
          + New Entry
        </button>
      </div>

      <div style={{ padding: '20px 24px', maxWidth: '1440px', margin: '0 auto' }}>
        {/* Summary cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: '12px', marginBottom: '20px' }}>
          {[
            { label: 'BOQ Qty', val: boqQty?.toLocaleString('en-IN') || '–', sub: unit },
            { label: 'Approved (IPC)', val: summary.approved?.toFixed(3), sub: unit, color: '#5a9c5a' },
            { label: 'Submitted', val: summary.submitted?.toFixed(3), sub: unit, color: '#d4a028' },
            { label: 'Draft', val: summary.draft?.toFixed(3), sub: unit, color: '#7a95c8' },
            { label: 'Progress', val: `${pct.toFixed(1)}%`, sub: 'of BOQ Qty', color: pct >= 100 ? '#5a9c5a' : '#378ADD', isProgress: true, pct },
          ].map((c, i) => (
            <div key={i} style={{ background: 'var(--color-bg-primary)', border: '1px solid var(--color-border-primary)', borderRadius: '10px', padding: '14px 16px' }}>
              <div style={{ fontSize: '10px', color: 'var(--color-text-tertiary)', marginBottom: '5px' }}>{c.label}</div>
              <div style={{ fontSize: '19px', fontWeight: 800, color: c.color || 'var(--color-text-primary)' }}>{c.val}</div>
              <div style={{ fontSize: '10px', color: 'var(--color-text-tertiary)' }}>{c.sub}</div>
              {c.isProgress && <div style={{ marginTop: '8px', height: '3px', background: 'var(--color-border-primary)', borderRadius: '2px' }}><div style={{ width: `${c.pct}%`, height: '100%', background: c.color, borderRadius: '2px', transition: 'width .4s' }} /></div>}
            </div>
          ))}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 310px', gap: '20px' }}>
          <div>
            {/* Tabs */}
            <div style={{ borderBottom: '1px solid var(--color-border-primary)', marginBottom: '16px', display: 'flex', gap: '0' }}>
              {tabBtn('sheet', '📊 Google Sheet Data')}
              {tabBtn('workflow', `🔄 Workflow Entries (${entries.length})`)}
            </div>

            {error && <div style={{ padding: '10px 14px', background: 'rgba(220,60,60,0.12)', borderRadius: '8px', color: '#e87070', fontSize: '12px', marginBottom: '12px' }}>⚠ {error}</div>}

            {activeTab === 'sheet' && (
              <div style={{ background: 'var(--color-bg-primary)', border: '1px solid var(--color-border-primary)', borderRadius: '10px', padding: '16px', overflowX: 'auto' }}>
                <GoogleSheetViewer boqNo={boqNo} category={currentCategory} dataStartRow={currentStartRow} />
              </div>
            )}

            {activeTab === 'workflow' && (
              isLoading
                ? <div style={{ padding: '60px', textAlign: 'center', color: 'var(--color-text-tertiary)' }}>Loading…</div>
                : entries.length === 0
                  ? <div style={{ padding: '60px', textAlign: 'center', background: 'var(--color-bg-primary)', borderRadius: '10px', border: '1px dashed var(--color-border-primary)', color: 'var(--color-text-tertiary)' }}>
                    <div style={{ fontSize: '32px', marginBottom: '12px' }}>📏</div>
                    <div style={{ fontSize: '14px', marginBottom: '6px' }}>No workflow entries yet</div>
                    <div style={{ fontSize: '12px' }}>Click "+ New Entry" to add Draft entries with the MB workflow.</div>
                  </div>
                  : <div style={{ background: 'var(--color-bg-primary)', border: '1px solid var(--color-border-primary)', borderRadius: '10px', overflow: 'hidden' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                      <thead><tr style={{ background: 'var(--color-bg-secondary)' }}>
                        {['#', 'Description', 'Type', 'Details', 'Qty', 'Status', 'Actions'].map((h, i) => (
                          <th key={i} style={{ padding: '10px 12px', textAlign: i >= 4 ? 'center' : 'left', color: 'var(--color-text-tertiary)', fontSize: '10px', fontWeight: 700, borderBottom: '1px solid var(--color-border-primary)', whiteSpace: 'nowrap' }}>{h}</th>
                        ))}
                      </tr></thead>
                      <tbody>
                        {entries.map(e => {
                          const st = STATUS_META[e.status] || STATUS_META.DRAFT;
                          const cells = tableCells(e);
                          const isDeduct = (e.no || 0) < 0;
                          return (
                            <tr key={e.id} style={{ borderBottom: '1px solid var(--color-border-primary)', background: isDeduct ? 'rgba(220,60,60,0.04)' : 'transparent' }}>
                              <td style={{ padding: '9px 12px', color: 'var(--color-text-tertiary)', fontSize: '11px' }}>{e.id}</td>
                              <td style={{ padding: '9px 12px', maxWidth: '160px' }}>
                                <div style={{ fontSize: '12px', fontWeight: 500 }}>{e.description || '—'}</div>
                                {isDeduct && <div style={{ fontSize: '10px', color: '#e87070', fontWeight: 700 }}>⊖ DEDUCTION</div>}
                                {e.remarks && <div style={{ fontSize: '10px', color: 'var(--color-text-tertiary)' }}>{e.remarks}</div>}
                              </td>
                              <td style={{ padding: '9px 12px' }}><span style={{ fontSize: '10px', background: 'var(--color-bg-secondary)', padding: '2px 6px', borderRadius: '4px', color: 'var(--color-text-secondary)' }}>{e.entry_type}</span></td>
                              <td style={{ padding: '9px 12px', color: 'var(--color-text-secondary)', fontSize: '11px', whiteSpace: 'nowrap' }}>{cells.filter(Boolean).join(' · ')}</td>
                              <td style={{ padding: '9px 12px', textAlign: 'right', fontWeight: 700, color: isDeduct ? '#e87070' : 'var(--color-text-primary)', whiteSpace: 'nowrap' }}>
                                {isDeduct ? '−' : ''}{Math.abs(e.quantity || 0).toFixed(4)}
                              </td>
                              <td style={{ padding: '9px 12px', textAlign: 'center' }}>
                                <span style={{ fontSize: '10px', padding: '3px 8px', borderRadius: '20px', background: st.bg, color: st.color, border: `1px solid ${st.border}`, fontWeight: 700 }}>{st.label}</span>
                              </td>
                              <td style={{ padding: '9px 12px', textAlign: 'center' }}>
                                <div style={{ display: 'flex', gap: '4px', justifyContent: 'center' }}>
                                  {e.status === 'DRAFT' && <>
                                    <button onClick={() => { setEditEntry(e); setShowForm(true); }} style={{ padding: '3px 8px', fontSize: '10px', borderRadius: '4px', border: '1px solid var(--color-border-primary)', background: 'transparent', color: 'var(--color-text-secondary)', cursor: 'pointer' }}>Edit</button>
                                    <button onClick={() => submitMut.mutate(e.id)} style={{ padding: '3px 8px', fontSize: '10px', borderRadius: '4px', border: 'none', background: '#2a2218', color: '#d4a028', cursor: 'pointer' }}>Submit</button>
                                    <button onClick={() => window.confirm('Delete?') && deleteMut.mutate(e.id)} style={{ padding: '3px 8px', fontSize: '10px', borderRadius: '4px', border: 'none', background: '#2d1a1a', color: '#e87070', cursor: 'pointer' }}>Del</button>
                                  </>}
                                  {e.status === 'SUBMITTED' && <button onClick={() => approveMut.mutate(e.id)} style={{ padding: '3px 10px', fontSize: '10px', borderRadius: '4px', border: 'none', background: '#1a2d1a', color: '#5a9c5a', cursor: 'pointer' }}>Approve ✔</button>}
                                  {e.status === 'APPROVED' && <span style={{ fontSize: '10px', color: 'var(--color-text-tertiary)' }}>Locked</span>}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot>
                        <tr style={{ background: 'var(--color-bg-secondary)', borderTop: '2px solid var(--color-border-primary)' }}>
                          <td colSpan={4} style={{ padding: '10px 12px', textAlign: 'right', fontSize: '11px', fontWeight: 600, color: 'var(--color-text-secondary)' }}>Grand Total:</td>
                          <td style={{ padding: '10px 12px', textAlign: 'right', fontSize: '14px', fontWeight: 800 }}>{entries.reduce((s, e) => s + (e.quantity || 0), 0).toFixed(4)}</td>
                          <td colSpan={2} />
                        </tr>
                        <tr>
                          <td colSpan={4} style={{ padding: '8px 12px', textAlign: 'right', fontSize: '11px', color: '#5a9c5a', fontWeight: 600 }}>Approved (IPC-eligible):</td>
                          <td style={{ padding: '8px 12px', textAlign: 'right', fontSize: '13px', fontWeight: 800, color: '#5a9c5a' }}>
                            {entries.filter(e => e.status === 'APPROVED').reduce((s, e) => s + (e.quantity || 0), 0).toFixed(4)}
                          </td>
                          <td colSpan={2} />
                        </tr>
                      </tfoot>
                    </table>
                  </div>
            )}
          </div>

          {/* Right side: Quantity Snapshot + IPC Billing Summary + Activity Log */}
          <div>
            <QuantitySnapshotCard boqNo={boqNo} />
            <IpcBillingSummary boqNo={boqNo} />
            <ActivityLogPanel boqNo={boqNo} />
          </div>
        </div>
      </div>

      {/* Category Picker Modal */}
      {showCatPicker && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', zIndex: 1001, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ background: 'var(--color-bg-primary)', borderRadius: '12px', width: '100%', maxWidth: '520px', padding: '24px', boxShadow: '0 20px 60px rgba(0,0,0,0.5)' }}>
            <div style={{ fontSize: '16px', fontWeight: 700, marginBottom: '4px' }}>🏷️ Set Measurement Category</div>
            <div style={{ fontSize: '12px', color: 'var(--color-text-tertiary)', marginBottom: '20px' }}>BOQ No. {boqNo} — Choose the type of measurements in this sheet tab so the correct column headers are used.</div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '16px' }}>
              {CATEGORY_KEYS.map(key => {
                const c = CATEGORIES[key];
                const active = pickerCat === key;
                return (
                  <button key={key} onClick={() => setPickerCat(key)} style={{
                    padding: '12px 14px', borderRadius: '8px', textAlign: 'left', cursor: 'pointer',
                    border: `1px solid ${active ? 'var(--color-accent)' : 'var(--color-border-primary)'}`,
                    background: active ? 'rgba(55,138,221,0.1)' : 'var(--color-bg-secondary)',
                  }}>
                    <div style={{ fontSize: '12px', fontWeight: active ? 700 : 500, color: active ? '#378ADD' : 'var(--color-text-primary)', marginBottom: '3px' }}>{c.label}</div>
                    <div style={{ fontSize: '10px', color: 'var(--color-text-tertiary)', lineHeight: 1.4 }}>{c.description}</div>
                  </button>
                );
              })}
            </div>

            <div style={{ marginBottom: '16px' }}>
              <label style={{ fontSize: '11px', color: 'var(--color-text-secondary)', display: 'block', marginBottom: '4px' }}>
                Data Starts at Row (default 11 — skip project header rows)
              </label>
              <input type="number" value={pickerRow} onChange={e => setPickerRow(e.target.value)} min="1" style={inStyle} />
              <div style={{ fontSize: '10px', color: 'var(--color-text-tertiary)', marginTop: '4px' }}>
                In your Excel, row 11 has column headers (S No, RFI, Date…). Data starts at row 12 = enter <strong>11</strong> here (0-indexed).
              </div>
            </div>

            {pickerCat && (
              <div style={{ padding: '10px 14px', background: 'var(--color-bg-secondary)', borderRadius: '6px', marginBottom: '16px', fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                <strong>Columns that will be used:</strong> {getCategoryConfig(pickerCat).columns.map(c => c.label).join(' · ')}
              </div>
            )}

            <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
              <button onClick={() => setShowCatPicker(false)} style={{ padding: '8px 16px', borderRadius: '6px', fontSize: '12px', border: '1px solid var(--color-border-primary)', background: 'transparent', color: 'var(--color-text-secondary)', cursor: 'pointer' }}>Cancel</button>
              <button onClick={() => saveCatMut.mutate()} disabled={!pickerCat || saveCatMut.isPending} style={{ padding: '8px 22px', borderRadius: '6px', fontSize: '12px', border: 'none', background: !pickerCat ? 'var(--color-border-primary)' : 'var(--color-accent)', color: '#fff', cursor: !pickerCat ? 'not-allowed' : 'pointer', fontWeight: 700 }}>
                {saveCatMut.isPending ? 'Saving…' : 'Save Category'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showForm && <EntryForm boqNo={boqNo} editEntry={editEntry} onClose={() => { setShowForm(false); setEditEntry(null); }} />}
    </div>
  );
}
