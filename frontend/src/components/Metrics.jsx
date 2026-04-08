import React from 'react';

export default function Metrics({ items = [] }) {
  const totalBoq = items.reduce((sum, item) => sum + (item.boqAmt || 0), 0);
  const totalUpToDate = items.reduce((sum, item) => sum + ((item.upToDateQty || 0) * (item.rate || 0)), 0);
  const totalThisBill = items.reduce((sum, item) => sum + (item.thisBillAmt || 0), 0);
  const balance = totalBoq - totalUpToDate;

  const fmtCr = (n) => {
    if (!n) return '₹0';
    if (Math.abs(n) >= 10000000) return '₹' + (n / 10000000).toFixed(2) + ' Cr';
    if (Math.abs(n) >= 100000) return '₹' + (n / 100000).toFixed(1) + 'L';
    return '₹' + n.toLocaleString('en-IN');
  };

  return (
    <div className="metrics-grid">
      <div className="metric-card">
        <div className="metric-label">Total BOQ Amount</div>
        <div className="metric-value">{fmtCr(totalBoq)}</div>
        <div className="metric-sub">As per contract</div>
      </div>
      <div className="metric-card">
        <div className="metric-label">Upto Date Amount</div>
        <div className="metric-value">{fmtCr(totalUpToDate)}</div>
        <div className="metric-sub">Cumulative progress</div>
      </div>
      <div className="metric-card">
        <div className="metric-label">This Bill Amount</div>
        <div className="metric-value">{fmtCr(totalThisBill)}</div>
        <div className="metric-sub">Current bill</div>
      </div>
      <div className="metric-card">
        <div className="metric-label">Balance Amount</div>
        <div className="metric-value">{fmtCr(balance)}</div>
        <div className="metric-sub">Remaining work</div>
      </div>
    </div>
  );
}
