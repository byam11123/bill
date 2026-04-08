import React from 'react';

export default function Topbar({ globalSearch, setGlobalSearch }) {
  return (
    <div className="topbar">
      <div>
        <div className="topbar-title">Bill of Quantities</div>
        <div className="topbar-meta">Jaijaipur–Malkharoda–Gobrabhata Road · MDR 30.115 Kms · IPC 30</div>
      </div>
      <div className="topbar-right">
        <div className="badge">IPC: 30 &nbsp;·&nbsp; May–Jun 2025</div>
        <div className="search-box">
          <span>🔍</span>
          <input 
            placeholder="Search items..." 
            style={{ border: 'none', background: 'transparent', outline: 'none', fontSize: '12px', color: 'var(--color-text-primary)', width: '140px' }}
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
