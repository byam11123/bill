import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import TodoList from './components/TodoList';
import TodoForm from './components/TodoForm';
import './index.css';

// Create a client for React Query
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      refetchOnWindowFocus: false,
    },
  },
});

function App() {
  const [isFormOpen, setIsFormOpen] = useState(false);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="app">
        <header className="app-header">
          <div className="header-content">
            <h1 className="app-title">
              <span className="icon">✨</span>
              Smart Todo List
            </h1>
            <p className="app-subtitle">AI-powered task management with Google Sheets</p>
          </div>
          <button 
            className="add-button" 
            onClick={() => setIsFormOpen(true)}
            aria-label="Add new todo"
          >
            <span className="add-icon">+</span>
            Add Todo
          </button>
        </header>

        <main className="app-main">
          <TodoList onAddClick={() => setIsFormOpen(true)} />
        </main>

        {isFormOpen && (
          <TodoForm 
            onClose={() => setIsFormOpen(false)} 
          />
        )}
      </div>
    </QueryClientProvider>
  );
}

export default App;
