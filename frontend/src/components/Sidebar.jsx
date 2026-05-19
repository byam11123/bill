import React from 'react';
import { NavLink } from 'react-router-dom';
import { Home, FileText, Settings, Users, BookOpen } from 'lucide-react';

export default function Sidebar() {
  return (
    <div className="sidebar">
      <div className="sidebar-logo">
        <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'linear-gradient(to bottom right, #3b82f6, #10b981)' }} />
        <span>ERP Billing</span>
      </div>
      
      <nav style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <Home size={20} /> Dashboard
        </NavLink>
        <NavLink to="/projects" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <BookOpen size={20} /> Projects Vault
        </NavLink>
        <NavLink to="/reports" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <FileText size={20} /> Analytics & Reports
        </NavLink>
        <NavLink to="/users" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <Users size={20} /> Team Management
        </NavLink>
        <div style={{ marginTop: 'auto' }} />
        <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
          <Settings size={20} /> System Settings
        </NavLink>
      </nav>
    </div>
  );
}
