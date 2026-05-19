import React, { useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { getProjects, importProjectFromExcel } from '../api';
import { Briefcase, AlertCircle, FilePlus, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function Dashboard() {
  const fileInputRef = useRef(null);
  const queryClient = useQueryClient();

  const { data: projects, isLoading, error } = useQuery({
    queryKey: ['projects'],
    queryFn: getProjects
  });

  const uploadMutation = useMutation({
    mutationFn: importProjectFromExcel,
    onSuccess: (data) => {
      alert(`Success! Imported project with ${data.itemsImported} BOQ items. Total contract value: ₹${data.totalAmount}`);
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: (err) => {
      alert(`Failed to import Excel: ${err.message}`);
    }
  });

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      uploadMutation.mutate(file);
    }
  };

  if (isLoading) return <div className="main-content"><h2>Loading Regional Data...</h2></div>;
  if (error) return <div className="main-content"><h2>System Error: {error.message}</h2></div>;

  return (
    <div className="main-content">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1>Global Projects Overview</h1>
          <p style={{ color: 'var(--text-muted)' }}>Monitor active infrastructure contracts and pending IPC approvals.</p>
        </div>
        <input 
          type="file" 
          accept=".xlsx, .xls" 
          ref={fileInputRef} 
          style={{ display: 'none' }} 
          onChange={handleFileChange} 
        />
        <button 
          className="btn-primary" 
          onClick={() => fileInputRef.current?.click()}
          disabled={uploadMutation.isPending}
        >
          {uploadMutation.isPending ? <Loader2 className="animate-spin" size={18} /> : <FilePlus size={18} />}
          {uploadMutation.isPending ? 'Importing...' : 'Import Project BOQ'}
        </button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '24px', marginTop: '32px' }}>
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
            <span>Active Contracts</span>
            <Briefcase size={20} />
          </div>
          <div className="stat-value">{projects?.length || 0}</div>
          <div style={{ color: '#10b981', fontSize: '0.85rem' }}>+1 this month</div>
        </div>
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
            <span>Pending Approvals</span>
            <AlertCircle size={20} color="#f59e0b" />
          </div>
          <div className="stat-value">2</div>
          <div style={{ color: '#f59e0b', fontSize: '0.85rem' }}>Requires SDO authorization</div>
        </div>
        <div className="glass-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--text-muted)' }}>
            <span>Total Capital Disbursed</span>
            <span style={{ fontSize: '1.25rem' }}>₹</span>
          </div>
          <div className="stat-value">8.4 Cr</div>
        </div>
      </div>

      <h2 style={{ marginTop: '48px' }}>Active Developments</h2>
      <div className="glass-card" style={{ padding: 0, overflow: 'hidden', marginTop: '16px' }}>
        <table className="data-table">
          <thead style={{ background: 'rgba(0,0,0,0.2)' }}>
            <tr>
              <th>Agreement No.</th>
              <th>Project Name</th>
              <th>Contractor</th>
              <th>Cont. Amount</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {Array.isArray(projects) && projects.length > 0 ? projects.map(proj => (
              <tr key={proj.project_id}>
                <td style={{ fontFamily: 'monospace', color: '#60a5fa' }}>{proj.agreement_no}</td>
                <td style={{ fontWeight: 500 }}>{proj.name}</td>
                <td>{proj.contractor}</td>
                <td>₹{proj.contract_amount?.toLocaleString() || 0}</td>
                <td><span className={`badge badge-${proj.status}`}>{proj.status.toUpperCase()}</span></td>
                <td>
                  <Link to={`/projects/${proj.project_id}`} style={{ color: 'var(--primary)', textDecoration: 'none' }}>
                    View Details
                  </Link>
                </td>
              </tr>
            )) : (
              <tr>
                <td colSpan="6" style={{ textAlign: 'center', padding: '32px', color: 'var(--text-muted)' }}>
                  No master projects found. Click "Import Project BOQ" to begin.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
