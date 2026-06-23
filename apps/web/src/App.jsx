// HashRouter (не BrowserRouter): клиентские пути живут в hash (/#/spaces),
// сервер всегда видит только "/". Иначе путь /spaces столкнулся бы с API GET /spaces.
// Это же — рекомендованный режим для Telegram Mini App.
import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { SpaceProvider } from './context/SpaceContext';
import { Auth } from './pages/Auth';
import { Spaces } from './pages/Spaces';
import { SpaceDashboard } from './pages/SpaceDashboard';
import './App.css';

function ProtectedRoute({ children }) {
  const { token, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="mobile-container loading-container">
        <div className="spinner"></div>
        <p className="text-secondary">Авторизация...</p>
      </div>
    );
  }

  if (!token) {
    return <Navigate to="/auth/login" state={{ from: location }} replace />;
  }

  return children;
}

function AppRoutes() {
  return (
    <Routes>
      {/* Auth routes */}
      <Route path="/auth/login" element={<Auth />} />
      <Route path="/auth/register" element={<Auth />} />

      {/* Protected app routes */}
      <Route
        path="/spaces"
        element={
          <ProtectedRoute>
            <Spaces />
          </ProtectedRoute>
        }
      />
      <Route
        path="/spaces/:id"
        element={
          <ProtectedRoute>
            <SpaceDashboard />
          </ProtectedRoute>
        }
      />

      {/* Catch-all redirect */}
      <Route path="*" element={<Navigate to="/spaces" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <HashRouter>
      <AuthProvider>
        <SpaceProvider>
          <div className="app-layout">
            <AppRoutes />
          </div>
        </SpaceProvider>
      </AuthProvider>
    </HashRouter>
  );
}

export default App;
