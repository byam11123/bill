import axios from 'axios';

// Use relative path so Vite proxy catches it and forwards to backend
const API_URL = '/api';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const getProjects = async () => {
  const { data } = await api.get('/projects');
  return data;
};

export const getProjectDashboard = async (id) => {
  const { data } = await api.get(`/projects/${id}`);
  return data;
};

export const getProjectIPCs = async (id) => {
  const { data } = await api.get(`/projects/${id}/ipcs`);
  return data;
};

export const createIPC = async (projectId, ipcData) => {
  const { data } = await api.post(`/projects/${projectId}/ipcs`, ipcData);
  return data;
};

export const importProjectFromExcel = async (file) => {
  const formData = new FormData();
  formData.append('boqFile', file);
  // Can also append projectName, client, etc. here if taking from UI
  const { data } = await api.post('/projects/import', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  });
  return data;
};
