// src/components/auth/PrivateRoute.tsx
import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

export default function PrivateRoute({ children }: { children: JSX.Element }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    // Puedes poner un spinner aquí si prefieres
    return <div className="min-h-screen flex items-center justify-center">Cargando...</div>;
  }

  if (!user) {
    // Si no hay usuario, redirige al login y recuerda de dónde venía
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}