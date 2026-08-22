import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useContext } from 'react';
import { AuthContext } from './context/AuthContext';
import './App.css';

import Login           from './pages/Login';
import Register        from './pages/Register';
import Dashboard       from './pages/Dashboard';
import GroupView       from './pages/GroupView';
import ReceiptReview   from './pages/ReceiptReview';
import SettlementRoom  from './pages/SettlementRoom';
import ProfilePage     from './pages/ProfilePage';
import FriendsPage     from './pages/FriendsPage';
import SmoothScrollProvider from './components/SmoothScrollProvider';

const ProtectedRoute = ({ children }) => {
  const { user, loading } = useContext(AuthContext);
  if (loading) return (
    <div className="loading-screen">
      <div style={{
        width: 36, height: 36, borderRadius: 10,
        background: 'linear-gradient(135deg, var(--indigo), var(--violet))',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: '0 4px 16px rgba(99,102,241,0.4)',
      }}>
        <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
          <path d="M9 2L16 6V12L9 16L2 12V6L9 2Z" fill="white" opacity="0.9" />
        </svg>
      </div>
      <span style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-lg)' }}>UnitySplit</span>
    </div>
  );
  return user ? children : <Navigate to="/login" />;
};

function App() {
  return (
    <SmoothScrollProvider>
      <Router>
        <Routes>
          <Route path="/login"    element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/" element={
            <ProtectedRoute><Dashboard /></ProtectedRoute>
          } />
          <Route path="/group/:id" element={
            <ProtectedRoute><GroupView /></ProtectedRoute>
          } />
          <Route path="/receipts/:id/review" element={
            <ProtectedRoute><ReceiptReview /></ProtectedRoute>
          } />
          <Route path="/group/:id/settle" element={
            <ProtectedRoute><SettlementRoom /></ProtectedRoute>
          } />
          <Route path="/profile" element={
            <ProtectedRoute><ProfilePage /></ProtectedRoute>
          } />
          <Route path="/friends" element={
            <ProtectedRoute><FriendsPage /></ProtectedRoute>
          } />

        </Routes>
      </Router>
    </SmoothScrollProvider>
  );
}

export default App;
