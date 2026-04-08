import React from 'react';

export default function Sidebar() {
  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-logo">PWD Admin</div>
        <div className="sidebar-sub">CG PWD (ADB) Bilaspur</div>
      </div>
      <div className="sidebar-nav">
        <div className="nav-section-label">Project</div>
        <div className="nav-item active"><span className="nav-icon">📋</span> BOQ Page</div>
        <div className="nav-item"><span className="nav-icon">📊</span> Progress</div>
        <div className="nav-item"><span className="nav-icon">🧾</span> IPC Bills</div>
        <div className="nav-item"><span className="nav-icon">🗓</span> Schedule</div>
        <div className="nav-section-label" style={{ marginTop: '8px' }}>Finance</div>
        <div className="nav-item"><span className="nav-icon">💰</span> Variation Orders</div>
        <div className="nav-item"><span className="nav-icon">📈</span> Price Escalation</div>
        <div className="nav-item"><span className="nav-icon">🔍</span> Audit Trail</div>
        <div className="nav-section-label" style={{ marginTop: '8px' }}>Management</div>
        <div className="nav-item"><span className="nav-icon">👥</span> Team</div>
        <div className="nav-item"><span className="nav-icon">⚙️</span> Settings</div>
      </div>
      <div className="sidebar-footer">PKG-25 · Contract 24/2019-20</div>
    </div>
  );
}
