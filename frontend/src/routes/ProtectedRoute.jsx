import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function ProtectedRoute({ allowedRoles = [], children }) {
  const { user, loading, isAuthenticated } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#EEF5F2]">
        <div className="card-surface p-8 text-center space-y-3 max-w-xs w-full">
          <div className="w-10 h-10 border-[3px] border-[#0D3B3D] border-t-[#7FD8C4] rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-[#0D2B2C]">Verifying cryptographic session</p>
          <p className="text-xs text-[#5F7A78]">Checking decentralized identity proof...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return <Navigate to="/unauthorized" replace />;
  }

  return children;
}
