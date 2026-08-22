/**
 * Navbar — legacy compatibility shim.
 * Most pages now use AppShell + WorkspaceRail for navigation.
 * This component is kept for pages (FriendsPage, ProfilePage) that still
 * use the old <Navbar /> pattern. It renders a minimal top bar.
 */
import { useContext, useState, useEffect, useRef } from 'react';
import { AuthContext } from '../context/AuthContext';
import { Bell, LogOut, X, Check, XCircle, Users, User } from 'lucide-react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router-dom';

const Navbar = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [showNotifications, setShowNotifications] = useState(false);
  const [pendingIOUs, setPendingIOUs] = useState([]);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    fetchPendingIOUs();
    fetchPendingFriendRequests();

    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchPendingIOUs = async () => {
    try {
      const res = await axios.get('/api/transactions');
      const all = Array.isArray(res.data) ? res.data : (res.data.transactions || []);
      const pending = all.filter(t =>
        t.group === null &&
        t.splits?.[0]?.user?._id === user._id &&
        t.splits?.[0]?.status === 'PENDING'
      );
      setPendingIOUs(pending);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchPendingFriendRequests = async () => {
    try {
      const res = await axios.get('/api/friends/requests');
      setPendingRequestsCount(res.data.count || 0);
    } catch (error) {
      console.error('fetchPendingFriendRequests error:', error);
    }
  };

  const handleApprove = async (id) => {
    try { await axios.put(`/api/transactions/${id}/approve`); fetchPendingIOUs(); }
    catch (error) { console.error(error); }
  };

  const handleReject = async (id) => {
    try { await axios.put(`/api/transactions/${id}/reject`); fetchPendingIOUs(); }
    catch (error) { console.error(error); }
  };

  const getInitials = (name = '') =>
    name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2) || 'U';

  const formatAmount = (minor) =>
    minor != null ? `₹${(minor / 100).toFixed(2)}` : '₹0.00';

  return (
    <>
      <nav className="top-nav">
        {/* Brand */}
        <Link to="/" className="nav-brand" style={{ textDecoration: 'none' }}>
          <div style={{
            width: 28, height: 28, borderRadius: 8,
            background: 'linear-gradient(135deg, var(--indigo), var(--violet))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <path d="M7 1L13 4.5V9.5L7 13L1 9.5V4.5L7 1Z" fill="white" opacity="0.9" />
            </svg>
          </div>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-lg)', color: 'var(--text-parchment)' }}>
            UnitySplit
          </span>
        </Link>

        <div className="nav-actions">
          {/* Friend Requests */}
          <Link to="/friends" className="bell-icon" title="Friends & Requests">
            <Users size={20} />
            {pendingRequestsCount > 0 && (
              <div className="notification-dot" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9, color: 'white', fontWeight: 700 }}>
                {pendingRequestsCount}
              </div>
            )}
          </Link>

          {/* Notifications */}
          <div className="bell-icon" onClick={() => setShowNotifications(true)} title="Pending Approvals">
            <Bell size={20} />
            {pendingIOUs.length > 0 && <div className="notification-dot" />}
          </div>

          {/* User dropdown */}
          <div ref={dropdownRef} style={{ position: 'relative' }}>
            <button
              onClick={() => setShowDropdown(v => !v)}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 'var(--sp-2)',
              }}
            >
              {user.avatar ? (
                <img src={user.avatar} alt={user.name} style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--indigo)' }} />
              ) : (
                <div style={{
                  width: 34, height: 34, borderRadius: '50%',
                  background: 'var(--indigo-dim)', color: 'var(--indigo)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontWeight: 700, fontSize: 12, border: '2px solid var(--indigo)',
                }}>
                  {getInitials(user.name)}
                </div>
              )}
            </button>

            {showDropdown && (
              <div className="glass-panel" style={{
                position: 'absolute', right: 0, top: 44, width: 200,
                padding: 'var(--sp-2)', zIndex: 1000,
                boxShadow: 'var(--shadow-lg)',
                display: 'flex', flexDirection: 'column', gap: 2,
              }}>
                <div style={{ padding: 'var(--sp-2) var(--sp-3)', borderBottom: '1px solid var(--border-subtle)', marginBottom: 2 }}>
                  <p style={{ fontWeight: 600, fontSize: 'var(--text-sm)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name}</p>
                  <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.email}</p>
                </div>

                <Link to="/profile" onClick={() => setShowDropdown(false)} className="dropdown-item">
                  <User size={14} /> Edit Profile
                </Link>
                <Link to="/friends" onClick={() => setShowDropdown(false)} className="dropdown-item">
                  <Users size={14} /> Friends &amp; Requests
                </Link>
                <button
                  onClick={() => { setShowDropdown(false); logout(); navigate('/login'); }}
                  className="dropdown-item"
                  style={{ color: 'var(--coral)', background: 'none', border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left' }}
                >
                  <LogOut size={14} /> Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Notifications Modal */}
      {showNotifications && (
        <div className="modal-overlay" onClick={() => setShowNotifications(false)}>
          <div className="modal-content glass-panel" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setShowNotifications(false)}>
              <X size={20} />
            </button>
            <h3 style={{ marginBottom: 'var(--sp-5)', display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)' }}>
              <Bell size={20} style={{ color: 'var(--indigo)' }} /> Pending Approvals
            </h3>

            <div className="card-list" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
              {pendingIOUs.length === 0 ? (
                <div className="empty-state" style={{ padding: 'var(--sp-8)' }}>
                  No pending requests right now.
                </div>
              ) : (
                pendingIOUs.map(iou => (
                  <div key={iou._id} className="item-card" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--sp-3)' }}>
                    <div>
                      <span style={{ fontWeight: 600, color: 'var(--indigo)' }}>{iou.paidBy?.name}</span>
                      {' '}requested{' '}
                      <span className="amount-negative">{formatAmount(iou.amountMinor || iou.amount * 100)}</span>
                      {' '}for "{iou.description}"
                    </div>
                    <div style={{ display: 'flex', gap: 'var(--sp-2)', width: '100%' }}>
                      <button className="btn-success full-width" style={{ justifyContent: 'center' }} onClick={() => handleApprove(iou._id)}>
                        <Check size={14} /> Approve
                      </button>
                      <button className="btn-danger full-width" style={{ justifyContent: 'center' }} onClick={() => handleReject(iou._id)}>
                        <XCircle size={14} /> Reject
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;
