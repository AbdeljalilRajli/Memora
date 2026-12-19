import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from './AuthProvider';
import { Spinner } from '../ui/primitives';

export function RequireAuth({ children }) {
  const { user, loading, preparingDemo } = useAuth();
  const location = useLocation();

  if (loading || preparingDemo) {
    return (
      <div className="page-loader">
        <Spinner />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }

  return children;
}
