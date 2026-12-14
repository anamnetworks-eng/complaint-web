import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types/models';

interface RequireRoleProps {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}

export const RequireRole: React.FC<RequireRoleProps> = ({ allowedRoles, children }) => {
  const { authReady, loading, firebaseUser, isEmailVerified, role } = useAuth();
  const location = useLocation();

  if (!authReady || loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-600">Loading your portal session...</div>
      </div>
    );
  }

  if (!firebaseUser || !isEmailVerified) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  if (!role || !allowedRoles.includes(role)) {
    const fallback =
      role === 'admin' ? '/admin' : role === 'technician' ? '/technician' : '/customer';
    return <Navigate to={fallback} replace />;
  }

  return <>{children}</>;
};
