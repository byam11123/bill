import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api';
import { useState } from 'react';
import TodoForm from './TodoForm';

function TodoList() {
  const queryClient = useQueryClient();
  const [editingTodo, setEditingTodo] = useState(null);

  // Fetch todos
  const { data: todos, isLoading, error } = useQuery({
    queryKey: ['todos'],
    queryFn: api.getTodos,
  });

  // Delete mutation with optimistic updates
  const deleteMutation = useMutation({
    mutationFn: api.deleteTodo,
    onMutate: async (id) => {
      // Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ['todos'] });

      // Snapshot the previous value
      const previousTodos = queryClient.getQueryData(['todos']);

      // Optimistically remove the todo
      queryClient.setQueryData(['todos'], (old) =>
        old ? old.filter(todo => todo.id !== id) : []
      );

      // Return context with the snapshotted value
      return { previousTodos };
    },
    onError: (err, id, context) => {
      // Rollback on error
      queryClient.setQueryData(['todos'], context.previousTodos);
    },
    onSettled: () => {
      // Always refetch after error or success
      queryClient.invalidateQueries({ queryKey: ['todos'] });
    },
  });

  // Handle delete
  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      deleteMutation.mutate(id);
    }
  };

  // Handle toggle status
  const handleToggleStatus = (todo) => {
    const newStatus = todo.status === 'completed' ? 'pending' : 'completed';
    updateMutation.mutate({ id: todo.id, status: newStatus });
  };

  // Update mutation with optimistic updates
  const updateMutation = useMutation({
    mutationFn: ({ id, ...updates }) => api.updateTodo(id, updates),
    onMutate: async ({ id, ...updates }) => {
      await queryClient.cancelQueries({ queryKey: ['todos'] });
      const previousTodos = queryClient.getQueryData(['todos']);

      queryClient.setQueryData(['todos'], (old) =>
        old ? old.map(todo =>
          todo.id === id ? { ...todo, ...updates } : todo
        ) : []
      );

      return { previousTodos };
    },
    onError: (err, variables, context) => {
      queryClient.setQueryData(['todos'], context.previousTodos);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['todos'] });
    },
  });

  if (isLoading) {
    return (
      <div className="loading">
        <div className="loading-spinner"></div>
        <span className="loading-text">Loading tasks...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error-message">
        Failed to load todos. Please check if the server is running.
      </div>
    );
  }

  if (!todos || todos.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon">📝</div>
        <div className="empty-state-text">No tasks yet!</div>
        <div className="empty-state-subtext">Click the "Add Todo" button to create your first task</div>
      </div>
    );
  }

  return (
    <div className="todo-list">
      <div className="todo-list-header">
        <h2 className="todo-list-title">Your Tasks</h2>
        <span className="todo-count">
          {todos.filter(t => t.status === 'pending').length} pending
        </span>
      </div>

      {todos.map((todo) => (
        <div key={todo.id} className="todo-item">
          <div className="todo-item-header">
            <div
              className={`todo-checkbox ${todo.status === 'completed' ? 'completed' : ''}`}
              onClick={() => handleToggleStatus(todo)}
              role="checkbox"
              aria-checked={todo.status === 'completed'}
              tabIndex={0}
              onKeyPress={(e) => e.key === 'Enter' && handleToggleStatus(todo)}
            />
            <div className="todo-title-container">
              <div className={`todo-title ${todo.status === 'completed' ? 'completed' : ''}`}>
                {todo.title}
              </div>
              {todo.description && (
                <div className="todo-description">{todo.description}</div>
              )}
            </div>
            <div className="todo-actions">
              <button
                className="action-button edit"
                onClick={() => setEditingTodo(todo)}
                aria-label="Edit todo"
              >
                ✏️
              </button>
              <button
                className="action-button delete"
                onClick={() => handleDelete(todo.id)}
                aria-label="Delete todo"
              >
                🗑️
              </button>
            </div>
          </div>

          <div className="todo-meta">
            {todo.category && (
              <span className="badge badge-category">{todo.category}</span>
            )}
            {todo.priority && (
              <span className={`badge badge-priority-${todo.priority}`}>
                {todo.priority}
              </span>
            )}
            {todo.status === 'completed' && (
              <span className="badge badge-status">Completed</span>
            )}
          </div>
        </div>
      ))}

      {editingTodo && (
        <TodoForm
          todo={editingTodo}
          onClose={() => setEditingTodo(null)}
        />
      )}
    </div>
  );
}

export default TodoList;
