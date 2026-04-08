import React, { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { updateBoqItem } from '../api';

const PAGE_SIZE = 20;

export default function BoqTable({ filter, globalSearch, boqNoSearch, items = [], onOpenMB }) {
  const queryClient = useQueryClient();
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    setCurrentPage(1);
  }, [globalSearch, boqNoSearch, filter]);

  const { mutate } = useMutation({
    mutationFn: updateBoqItem,
    // Optimistic Update
    onMutate: async (updatedItem) => {
      await queryClient.cancelQueries({ queryKey: ['boq'] });
      const previousItems = queryClient.getQueryData(['boq']);
      queryClient.setQueryData(['boq'], (old) => {
        return old.map(item => item.id === updatedItem.id ? {
          ...item,
          thisBillQty: updatedItem.updates.thisBillQty,
          thisBillAmt: updatedItem.updates.thisBillQty * item.rate
        } : item);
      });
      return { previousItems };
    },
    onError: (err, updatedItem, context) => {
      queryClient.setQueryData(['boq'], context.previousItems);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['boq'] });
    },
  });

  const getStatus = (row) => {
    const pct = row.upToDateQty / row.boqQty;
    if (pct >= 0.99) return 'complete';
    if (row.thisBillQty > 0 || row.upToDateQty > 0) return 'progress';
    return 'pending';
  };

  // Filter Data
  const filteredData = items.filter(row => {
    const q = globalSearch.toLowerCase();
    const matchQ = !q || (row.particulars || '').toLowerCase().includes(q) || String(row.serialNo).includes(q);
    
    const matchBoq = !boqNoSearch || String(row.boqNo).trim() === boqNoSearch.trim();

    const s = getStatus(row);
    const matchF = filter === 'all' ||
      (filter === 'complete' && s === 'complete') ||
      (filter === 'progress' && s === 'progress') ||
      (filter === 'pending' && s === 'pending');
      
    return matchQ && matchBoq && matchF;
  });

  const totalPages = Math.ceil(filteredData.length / PAGE_SIZE) || 1;
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const pageData = filteredData.slice(startIdx, startIdx + PAGE_SIZE);

  const fmt = (n) => {
    if (n == null || isNaN(n) || n === 0) return '–';
    if (Math.abs(n) >= 10000000) return '₹' + (n / 10000000).toFixed(2) + ' Cr';
    if (Math.abs(n) >= 100000) return '₹' + (n / 100000).toFixed(1) + 'L';
    return n.toLocaleString('en-IN');
  };

  const fmtQ = (n) => {
    if (n == null || isNaN(n) || n === 0) return '–';
    return Number(n).toLocaleString('en-IN', { maximumFractionDigits: 3 });
  };

  const pct = (row) => Math.min(100, Math.round(((row.upToDateQty + row.thisBillQty) / row.boqQty) * 100)) || 0;

  return (
    <div className="table-card">
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>S.No</th>
              <th>BOQ No.</th>
              <th>Particulars</th>
              <th>Unit</th>
              <th>BOQ Qty</th>
              <th>Rate (₹)</th>
              <th>BOQ Amt (₹)</th>
              <th>Upto Date Qty</th>
              <th>This Bill Qty</th>
              <th>This Bill Amt (₹)</th>
              <th>Status</th>
              <th>Progress</th>
              <th>MB</th>
            </tr>
          </thead>
          <tbody>
            {pageData.map(row => {
              const s = getStatus(row);
              const p = pct(row);
              const dotClass = s === 'complete' ? 'dot-complete' : s === 'progress' ? 'dot-partial' : 'dot-pending';
              const statusLabel = s === 'complete' ? 'Complete' : s === 'progress' ? 'In progress' : 'Pending';

              return (
                <tr key={row.id}>
                  <td className="sno">{row.serialNo}</td>
                  <td className="sno" style={{ fontWeight: 500, color: 'var(--color-text-primary)' }}>{row.boqNo}</td>
                  <td className="desc" style={{ fontSize: '12px', color: 'var(--color-text-primary)' }}>{row.particulars}</td>
                  <td><span className="unit-badge">{row.unit}</span></td>
                  <td className="num">{fmtQ(row.boqQty)}</td>
                  <td className="num">{row.rate?.toLocaleString('en-IN')}</td>
                  <td className="num" style={{ fontWeight: 500 }}>{fmt(row.boqAmt)}</td>
                  <td className="num">{fmtQ(row.upToDateQty)}</td>
                  <td className="num" style={{ color: 'var(--color-text-info)', width: '100px' }}>
                    <input
                      type="number"
                      defaultValue={row.thisBillQty}
                      onBlur={(e) => {
                        const val = parseFloat(e.target.value) || 0;
                        if (val !== row.thisBillQty) {
                          mutate({ id: row.id, updates: { thisBillQty: val } });
                        }
                      }}
                      style={{ width: '60px', padding: '2px', border: '1px solid var(--color-border-secondary)', borderRadius: '3px', textAlign: 'right' }}
                    />
                  </td>
                  <td className="num" style={{ fontWeight: 500, color: row.thisBillAmt > 0 ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)' }}>{fmt(row.thisBillAmt)}</td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <span className={`status-dot ${dotClass}`}></span>
                    <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>{statusLabel}</span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <div className="progress-bar" style={{ flex: 1, minWidth: '50px' }}>
                        <div className="progress-fill" style={{ width: `${p}%`, background: s === 'complete' ? '#639922' : s === 'progress' ? '#378ADD' : 'var(--color-border-primary)' }}></div>
                      </div>
                      <span style={{ fontSize: '11px', color: 'var(--color-text-tertiary)', minWidth: '28px' }}>{p}%</span>
                    </div>
                  </td>
                  <td style={{ textAlign: 'center' }}>
                    <button
                      onClick={() => onOpenMB && onOpenMB(row)}
                      title="Open Measurement Book"
                      style={{ padding: '4px 10px', fontSize: '10px', borderRadius: '5px', border: 'none', background: 'rgba(55,138,221,0.15)', color: '#378ADD', cursor: 'pointer', fontWeight: 600, whiteSpace: 'nowrap' }}
                    >
                      📐 MB
                    </button>
                  </td>
                </tr>
              );
            })}
            {pageData.length === 0 && (
              <tr>
                <td colSpan="12" style={{ textAlign: 'center', padding: '20px', color: 'var(--color-text-tertiary)' }}>
                  No items found
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="pagination">
        <span>Showing {startIdx + 1}–{Math.min(startIdx + PAGE_SIZE, filteredData.length)} of {filteredData.length} items</span>
        <div className="page-btns">
          {Array.from({ length: totalPages }).map((_, i) => (
            <button
              key={i}
              className={`page-btn ${i + 1 === currentPage ? 'active' : ''}`}
              onClick={() => setCurrentPage(i + 1)}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
