const API_BASE = 'http://localhost:3001/api';

export const fetchBoqItems = async () => {
  const response = await fetch(`${API_BASE}/boq`);
  if (!response.ok) {
    throw new Error('Failed to fetch BOQ items');
  }
  return response.json();
};

export const updateBoqItem = async ({ id, updates }) => {
  const response = await fetch(`${API_BASE}/boq/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(updates),
  });
  
  if (!response.ok) {
    throw new Error('Failed to update BOQ item');
  }
  
  return response.json();
};
