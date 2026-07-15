import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.js';
import Login from './pages/Login.js';
import Register from './pages/Register.js';
import Dashboard from './pages/Dashboard.js';
import { Loader2 } from 'lucide-react';

// Secure Route for authenticated users only
function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div id="route-loading-stage" className="min-h-screen bg-[#F7F8FA] flex flex-col items-center justify-center font-sans">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#4F46E5] flex items-center justify-center font-extrabold text-white text-xl shadow-lg">
            W
          </div>
          <div className="flex items-center space-x-2 text-xs text-slate-500 font-semibold uppercase tracking-wider">
            <Loader2 className="animate-spin text-[#4F46E5]" size={16} />
            <span>Loading Workspace...</span>
          </div>
        </div>
      </div>
    );
  }

  return isAuthenticated ? <>{children}</> : <Navigate to="/login" replace />;
}

// Redirects logged in users away from auth pages
function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div id="route-loading-stage" className="min-h-screen bg-[#F7F8FA] flex flex-col items-center justify-center font-sans">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#4F46E5] flex items-center justify-center font-extrabold text-white text-xl shadow-lg">
            W
          </div>
          <div className="flex items-center space-x-2 text-xs text-slate-500 font-semibold uppercase tracking-wider">
            <Loader2 className="animate-spin text-[#4F46E5]" size={16} />
            <span>Loading...</span>
          </div>
        </div>
      </div>
    );
  }

  return isAuthenticated ? <Navigate to="/" replace /> : <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Auth Routes */}
          <Route
            path="/login"
            element={
              <PublicOnlyRoute>
                <Login />
              </PublicOnlyRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicOnlyRoute>
                <Register />
              </PublicOnlyRoute>
            }
          />

          {/* Secure Workspace Directory Hub Route */}
          <Route
            path="/"
            element={
              <PrivateRoute>
                <Dashboard />
              </PrivateRoute>
            }
          />

          {/* Fallback to Dashboard */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
