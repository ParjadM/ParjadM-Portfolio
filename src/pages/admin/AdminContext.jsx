import React, { createContext, useContext, useState, useCallback, useRef } from 'react';
import { adminJson } from '../../utils/adminApi.js';
import { Toast } from '../../components/ui/Toast.jsx';

const AdminContext = createContext(null);
const emptyBadges = { pendingApps: 0, unreadContacts: 0, openErrors: 0 };

export function AdminProvider({ children }) {
  const [toast, setToast] = useState({ isVisible: false, message: '', type: 'success' });
  const [overview, setOverview] = useState({ data: null, loading: true });
  const latestOverviewRequest = useRef(0);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ isVisible: true, message, type });
  }, []);

  const refreshBadges = useCallback(async () => {
    const request = ++latestOverviewRequest.current;
    setOverview((current) => (current.data || current.loading ? current : { data: null, loading: true }));
    try {
      const data = await adminJson('/api/admin/overview');
      if (request === latestOverviewRequest.current) setOverview({ data, loading: false });
    } catch {
      if (request === latestOverviewRequest.current) {
        setOverview((current) => ({ ...current, loading: false }));
      }
    }
  }, []);

  return (
    <AdminContext.Provider value={{ showToast, overview, badges: overview.data ?? emptyBadges, refreshBadges }}>
      {children}
      <Toast
        isVisible={toast.isVisible}
        message={toast.message}
        type={toast.type}
        onClose={() => setToast((t) => ({ ...t, isVisible: false }))}
      />
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error('useAdmin must be used within AdminProvider');
  return ctx;
}
