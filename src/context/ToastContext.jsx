import React, { createContext, useContext, useState, useCallback } from 'react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = 'info') => {
    const id = 'toast_' + Math.random().toString(36).substr(2, 9);
    setToasts(prev => [...prev, { id, message, type }]);

    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3200);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Container de Toasts flutuantes */}
      <div className="fixed bottom-4 left-4 z-50 flex flex-col space-y-2 pointer-events-none">
        {toasts.map(toast => {
          const isError = toast.type === 'error';
          return (
            <div
              key={toast.id}
              className={`px-4 py-2.5 rounded-xl border text-xs font-bold shadow-2xl transition-all duration-300 pointer-events-auto flex items-center gap-2 animate-fade-in ${
                isError 
                  ? 'bg-red-950 border-red-700 text-red-200' 
                  : 'bg-zinc-900 border-zinc-700 text-zinc-100'
              }`}
            >
              <i className={`fa-solid ${isError ? 'fa-circle-exclamation text-red-500' : 'fa-circle-check text-emerald-500'}`}></i>
              <span>{toast.message}</span>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
