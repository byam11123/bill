import React, { useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';
import Metrics from './components/Metrics';
import BoqTable from './components/BoqTable';
import MeasurementBookPage from './components/MeasurementBookPage';
import { fetchBoqItems } from './api';

const queryClient = new QueryClient();

function BoqDashboard() {
  const [filter, setFilter] = useState('all');
  const [globalSearch, setGlobalSearch] = useState('');
  const [boqNoSearch, setBoqNoSearch] = useState('');
  // Navigation: null = dashboard, { boqNo, particulars, unit, boqQty } = MB detail page
  const [mbItem, setMbItem] = useState(null);

  const { data: items = [], isLoading, isError } = useQuery({
    queryKey: ['boq'],
    queryFn: fetchBoqItems,
  });

  // ── Measurement Book Detail View ──────────────────────────────────────────
  if (mbItem) {
    return (
      <MeasurementBookPage
        boqNo={mbItem.boqNo}
        particulars={mbItem.particulars}
        unit={mbItem.unit}
        boqQty={mbItem.boqQty}
        onBack={() => setMbItem(null)}
      />
    );
  }

  // ── Abstract / Dashboard View ─────────────────────────────────────────────
  return (
    <div className="layout">
      <Sidebar />
      <div className="main">
        <Topbar globalSearch={globalSearch} setGlobalSearch={setGlobalSearch} />
        <div className="content">
          <Metrics items={items} />

          <div className="section-header">
            <div className="section-title">BOQ Line Items ({items.length} items)</div>
            <div className="filter-row" style={{ alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Search BOQ No."
                value={boqNoSearch}
                onChange={(e) => setBoqNoSearch(e.target.value)}
                style={{
                  fontSize: '11px',
                  padding: '4px 8px',
                  borderRadius: 'var(--border-radius-md)',
                  border: '0.5px solid var(--color-border-secondary)',
                  outline: 'none',
                  marginRight: '8px',
                }}
              />
              <button className={`filter-btn ${filter === 'all' ? 'active' : ''}`} onClick={() => setFilter('all')}>All</button>
              <button className={`filter-btn ${filter === 'progress' ? 'active' : ''}`} onClick={() => setFilter('progress')}>In Progress</button>
              <button className={`filter-btn ${filter === 'complete' ? 'active' : ''}`} onClick={() => setFilter('complete')}>Complete</button>
              <button className={`filter-btn ${filter === 'pending' ? 'active' : ''}`} onClick={() => setFilter('pending')}>Pending</button>
            </div>
          </div>

          {isLoading ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'var(--color-text-tertiary)' }}>Loading measurement book data...</div>
          ) : isError ? (
            <div style={{ padding: '40px', textAlign: 'center', color: 'red' }}>Error loading data. Is the backend running?</div>
          ) : (
            <BoqTable
              filter={filter}
              globalSearch={globalSearch}
              boqNoSearch={boqNoSearch}
              items={items}
              onOpenMB={(row) => setMbItem({
                boqNo: row.boqNo,
                particulars: row.particulars,
                unit: row.unit,
                boqQty: row.boqQty,
              })}
            />
          )}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BoqDashboard />
    </QueryClientProvider>
  );
}
