import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || '/api';

export const api = {
  // Get all todos
  getTodos: async () => {
    const response = await axios.get(`${API_URL}/todos`);
    return response.data;
  },

  // Create a new todo
  createTodo: async (title, description = '') => {
    const response = await axios.post(`${API_URL}/todos`, { title, description });
    return response.data;
  },

  // Update a todo
  updateTodo: async (id, updates) => {
    const response = await axios.put(`${API_URL}/todos/${id}`, updates);
    return response.data;
  },

  // Delete a todo
  deleteTodo: async (id) => {
    const response = await axios.delete(`${API_URL}/todos/${id}`);
    return response.data;
  },
};
