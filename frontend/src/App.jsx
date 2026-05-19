import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';

function App() {
  return (
    <Router>
      <div className="app-container">
        <Sidebar />
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/projects" element={<Dashboard />} />
          <Route path="/projects/:id" element={<div className="main-content"><h2>Project Detail (WIP)</h2></div>} />
          <Route path="/reports" element={<div className="main-content"><h2>Reporting Engine (WIP)</h2></div>} />
          <Route path="/users" element={<div className="main-content"><h2>User Management (WIP)</h2></div>} />
          <Route path="*" element={<div className="main-content"><h2>404 - Not Found</h2></div>} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;
