import { useState, useMemo } from 'react';

const PAGE_SIZE = 20;

function BOQDashboard() {
  const [searchQuery, setSearchQuery] = useState('');
  const [boqNoSearch, setBoqNoSearch] = useState('');
  const [currentFilter, setCurrentFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [activeNav, setActiveNav] = useState('boq');

  // Sample BOQ data (will be replaced with Google Sheets data later)
  const [boqData] = useState([
    [1, "Cutting of trees (i) Girth 300–600mm", "each", 39, 100, 3900, 39, 0, 0],
    [2, "Cutting of trees (ii) Girth 600–900mm", "each", 71, 150, 10650, 71, 0, 0],
    [3, "Cutting of trees (iii) Girth 900–1800mm", "each", 137, 275, 37675, 24, 0, 0],
    [4, "Cutting of trees (iv) Girth above 1800mm", "each", 259, 400, 103600, 35, 0, 0],
    [5, "Clearing & grubbing – light jungle", "hectare", 31.264, 30000, 937920, 26.34, 0, 0],
    [6, "Dismantling – Cement Concrete M15/M20", "cum", 1391.15, 100, 139115, 1391.15, 0, 0],
    [7, "Dismantling – PSC/RCC M20 & above", "cum", 1360.45, 150, 204067.5, 1360.44, 0, 0],
    [8, "Dismantling – Brick/tile in cement mortar", "cum", 2969.36, 35, 103927.6, 2969.25, 0, 0],
    [9, "Dismantling – In mud mortar", "cum", 2700, 10, 27000, 0, 0, 0],
    [10, "Dismantling – Stone masonry in cement mortar", "cum", 540, 45, 24300, 0, 0, 0],
    [11, "Dismantling – Stone masonry in mud mortar", "cum", 540, 10, 5400, 0, 0, 0],
    [12, "Removing hume pipes – upto 1000mm dia", "meter", 357, 200, 71400, 357.5, 0, 0],
    [13, "Removing hume pipes – above 1000mm dia", "meter", 75, 300, 22500, 35, 0, 0],
    [14, "Dismantling flexible pavement – Bituminous", "cum", 6458.06, 53, 342277, 2784, 0, 0],
    [15, "Dismantling flexible pavement – Granular", "cum", 7394.73, 250, 1848682, 7394.45, 0, 0],
    [16, "Dismantling KM stone – 5th km stone", "each", 253.55, 50, 12677.5, 0, 0, 0],
    [17, "Dismantling KM stone – Ordinary", "each", 23.12, 40, 924.8, 0, 0, 0],
    [18, "Dismantling – Hectometer stone", "each", 120.46, 30, 3613.8, 0, 0, 0],
    [19, "Dismantling barbed wire fencing", "meter", 500, 20, 10000, 500, 500, 10000],
    [20, "Excavation in soil (mechanical means)", "cum", 105345.89, 65, 6847482, 105341.88, 58527.23, 3804270],
    [21, "Embankment from borrow pits (CBR>5)", "cum", 104521.65, 175, 18291288, 104518.62, 0, 0],
    [22, "Sub-grade from borrow pits (CBR>8)", "cum", 182052.83, 190, 34590037, 182046.29, 25335.95, 4813831],
    [23, "Embankment from roadway cutting", "cum", 39487.1, 60, 2369226, 38307.27, 0, 0],
    [24, "Surface drains in soil", "meter", 16689.5, 5, 83447.5, 0, 0, 0],
    [25, "RCC open drain 1.0x1.0m", "meter", 3860, 4600, 17756000, 3860, 663, 3049800],
    [26, "RCC open drain 0.6x0.6m", "meter", 20746, 2800, 58088800, 20746, 9940, 27832000],
    [27, "V-shaped dry stone road drain", "sqm", 0, 600, 0, 0, 0, 0],
    [28, "RCC drain/chamber – M20 concreting", "cum", 2844, 4000, 11376000, 2729.47, 1290.43, 5161726],
    [29, "HYSD reinforcement in drain/cover", "MT", 264.608, 68500, 18125648, 249.89, 117.58, 8053974],
    [30, "Granular sub-base – Grading V (plant mix)", "cum", 81257.03, 1725, 140168376, 81257.03, 10482.11, 18081647],
  ]);

  // Helper functions
  const fmt = (n) => {
    if (n == null || isNaN(n) || n === 0) return '–';
    if (Math.abs(n) >= 10000000) return '₹' + (n / 10000000).toFixed(2) + ' Cr';
    if (Math.abs(n) >= 100000) return '₹' + (n / 100000).toFixed(1) + 'L';
    if (Math.abs(n) >= 1000) return n.toLocaleString('en-IN');
    return n.toFixed ? n.toFixed(2) : n;
  };

  const fmtQ = (n) => {
    if (n == null || isNaN(n) || n === 0) return '–';
    return Number(n).toLocaleString('en-IN', { maximumFractionDigits: 3 });
  };

  const getStatus = (row) => {
    const pct = row[6] / row[3];
    const thisBill = row[7];
    if (pct >= 0.99) return 'complete';
    if (thisBill > 0) return 'progress';
    if (row[6] > 0) return 'progress';
    return 'pending';
  };

  const pct = (row) => {
    return Math.min(100, Math.round((row[6] / row[3]) * 100)) || 0;
  };

  // Filtered data
  const filteredData = useMemo(() => {
    return boqData.filter(row => {
      const matchQ = !searchQuery || row[1].toLowerCase().includes(searchQuery.toLowerCase()) || String(row[0]).includes(searchQuery);
      
      // Exact number matching for BOQ No. (mapping dummy row[0] to BOQ No)
      const matchBoq = !boqNoSearch || String(row[0]).trim() === boqNoSearch.trim();
      
      const s = getStatus(row);
      const matchF = currentFilter === 'all' || 
        (currentFilter === 'complete' && s === 'complete') || 
        (currentFilter === 'progress' && s === 'progress') || 
        (currentFilter === 'pending' && s === 'pending');
        
      return matchQ && matchBoq && matchF;
    });
  }, [boqData, searchQuery, boqNoSearch, currentFilter]);

  // Pagination
  const totalPages = Math.ceil(filteredData.length / PAGE_SIZE);
  const start = (currentPage - 1) * PAGE_SIZE;
  const end = Math.min(currentPage * PAGE_SIZE, filteredData.length);
  const pageData = filteredData.slice(start, start + PAGE_SIZE);

  const handlePageChange = (page) => {
    setCurrentPage(page);
  };

  const navItems = [
    { id: 'boq', icon: '📋', label: 'BOQ Page', section: 'project' },
    { id: 'progress', icon: '📊', label: 'Progress', section: 'project' },
    { id: 'bills', icon: '🧾', label: 'IPC Bills', section: 'project' },
    { id: 'schedule', icon: '🗓', label: 'Schedule', section: 'project' },
    { id: 'variation', icon: '💰', label: 'Variation Orders', section: 'finance' },
    { id: 'escalation', icon: '📈', label: 'Price Escalation', section: 'finance' },
    { id: 'audit', icon: '🔍', label: 'Audit Trail', section: 'finance' },
    { id: 'team', icon: '👥', label: 'Team', section: 'management' },
    { id: 'settings', icon: '⚙️', label: 'Settings', section: 'management' },
  ];

  return (
    <div className="boq-dashboard">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="sidebar-logo">PWD Admin</div>
          <div className="sidebar-sub">CG PWD (ADB) Bilaspur</div>
        </div>
        <nav className="sidebar-nav">
          <div className="nav-section-label">Project</div>
          {navItems.filter(n => n.section === 'project').map(item => (
            <div 
              key={item.id}
              className={`nav-item ${activeNav === item.id ? 'active' : ''}`}
              onClick={() => setActiveNav(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </div>
          ))}
          <div className="nav-section-label">Finance</div>
          {navItems.filter(n => n.section === 'finance').map(item => (
            <div 
              key={item.id}
              className={`nav-item ${activeNav === item.id ? 'active' : ''}`}
              onClick={() => setActiveNav(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </div>
          ))}
          <div className="nav-section-label">Management</div>
          {navItems.filter(n => n.section === 'management').map(item => (
            <div 
              key={item.id}
              className={`nav-item ${activeNav === item.id ? 'active' : ''}`}
              onClick={() => setActiveNav(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>
              {item.label}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">PKG-25 · Contract 24/2019-20</div>
      </aside>

      {/* Main Content */}
      <div className="main">
        {/* Topbar */}
        <header className="topbar">
          <div>
            <div className="topbar-title">Bill of Quantities</div>
            <div className="topbar-meta">Jaijaipur–Malkharoda–Gobrabhata Road · MDR 30.115 Kms · IPC 30</div>
          </div>
          <div className="topbar-right">
            <div className="badge">IPC: 30 &nbsp;·&nbsp; May–Jun 2025</div>
            <div className="search-box">
              <span>🔍</span>
              <input 
                type="text"
                placeholder="Search items..."
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              />
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="content">
          {/* Metrics */}
          <div className="metrics-grid">
            <div className="metric-card">
              <div className="metric-label">Total BOQ Amount</div>
              <div className="metric-value">₹83.56 Cr</div>
              <div className="metric-sub">As per contract</div>
            </div>
            <div className="metric-card">
              <div className="metric-label">Upto Date Amount</div>
              <div className="metric-value">₹82.43 Cr</div>
              <div className="metric-sub">Cumulative progress</div>
            </div>
            <div className="metric-card">
              <div className="metric-label">This Bill Amount</div>
              <div className="metric-value">₹2.79 Cr</div>
              <div className="metric-sub">IPC 30 current bill</div>
            </div>
            <div className="metric-card">
              <div className="metric-label">Balance Amount</div>
              <div className="metric-value">₹1.13 Cr</div>
              <div className="metric-sub">Remaining work</div>
            </div>
          </div>

          {/* Section Header */}
          <div className="section-header">
            <div className="section-title">BOQ Line Items ({filteredData.length} items)</div>
            <div className="filter-row" style={{ alignItems: 'center' }}>
              <input 
                type="text"
                placeholder="Search BOQ No."
                value={boqNoSearch}
                onChange={(e) => { setBoqNoSearch(e.target.value); setCurrentPage(1); }}
                style={{ 
                  fontSize: '11px', 
                  padding: '4px 8px', 
                  borderRadius: 'var(--border-radius-md)', 
                  border: '0.5px solid var(--color-border-secondary)', 
                  outline: 'none',
                  marginRight: '8px'
                }}
              />
              {['all', 'progress', 'complete', 'pending'].map(f => (
                <button 
                  key={f}
                  className={`filter-btn ${currentFilter === f ? 'active' : ''}`}
                  onClick={() => { setCurrentFilter(f); setCurrentPage(1); }}
                >
                  {f === 'all' ? 'All' : f === 'progress' ? 'In Progress' : f === 'complete' ? 'Complete' : 'Pending'}
                </button>
              ))}
            </div>
          </div>

          {/* Table */}
          <div className="table-card">
            <div className="table-wrap">
              <table className="boq-table">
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
                  </tr>
                </thead>
                <tbody>
                  {pageData.map(row => {
                    const s = getStatus(row);
                    const p = pct(row);
                    const dotClass = s === 'complete' ? 'dot-complete' : s === 'progress' ? 'dot-partial' : 'dot-pending';
                    const statusLabel = s === 'complete' ? 'Complete' : s === 'progress' ? 'In progress' : 'Pending';

                    return (
                      <tr key={row[0]}>
                        <td className="sno">{row[0]}</td>
                        <td className="sno" style={{ fontWeight: 500, color: 'var(--color-text-primary)' }}>{row[0]}</td>
                        <td className="desc">{row[1]}</td>
                        <td><span className="unit-badge">{row[2]}</span></td>
                        <td className="num">{fmtQ(row[3])}</td>
                        <td className="num">{row[4].toLocaleString('en-IN')}</td>
                        <td className="num bold">{fmt(row[5])}</td>
                        <td className="num">{fmtQ(row[6])}</td>
                        <td className="num" style={{ color: row[7] > 0 ? 'var(--color-text-info)' : 'var(--color-text-tertiary)' }}>{fmtQ(row[7])}</td>
                        <td className="num bold" style={{ color: row[8] > 0 ? 'var(--color-text-primary)' : 'var(--color-text-tertiary)' }}>{fmt(row[8])}</td>
                        <td style={{ whiteSpace: 'nowrap' }}>
                          <span className={`status-dot ${dotClass}`}></span>
                          <span style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>{statusLabel}</span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <div className="progress-bar" style={{ flex: 1, minWidth: '50px' }}>
                              <div className="progress-fill" style={{ 
                                width: `${p}%`, 
                                background: s === 'complete' ? '#639922' : s === 'progress' ? '#378ADD' : 'var(--color-border-primary)' 
                              }}></div>
                            </div>
                            <span style={{ fontSize: '11px', color: 'var(--color-text-tertiary)', minWidth: '28px' }}>{p}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="pagination">
              <span>Showing {start + 1}–{end} of {filteredData.length} items</span>
              <div className="page-btns">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                  <button 
                    key={page}
                    className={`page-btn ${currentPage === page ? 'active' : ''}`}
                    onClick={() => handlePageChange(page)}
                  >
                    {page}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default BOQDashboard;
