import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import AppShell from '../components/AppShell';
import {
  Users, UserPlus, Search, Check, X, Trash2,
  Clock, ArrowRight, Loader2, AlertCircle
} from 'lucide-react';

const FriendsPage = () => {
  const [activeTab, setActiveTab] = useState('my-friends');

  // Data lists
  const [friends, setFriends] = useState([]);
  const [incomingRequests, setIncomingRequests] = useState([]);
  const [sentRequests, setSentRequests] = useState([]);
  const [searchResults, setSearchResults] = useState([]);

  // Search query & loading
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState({}); // tracking which action is loading by ID
  const [error, setError] = useState('');

  // Fetch functions
  const fetchFriends = useCallback(async () => {
    try {
      const res = await axios.get('/api/friends');
      setFriends(res.data.friends || []);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch friends');
    }
  }, []);

  const fetchRequests = useCallback(async () => {
    try {
      const [incomingRes, sentRes] = await Promise.all([
        axios.get('/api/friends/requests'),
        axios.get('/api/friends/sent')
      ]);
      setIncomingRequests(incomingRes.data.requests || []);
      setSentRequests(sentRes.data.sent || []);
    } catch (err) {
      console.error(err);
      setError('Failed to fetch requests');
    }
  }, []);

  // Fetch initial data on tab switch / mount
  useEffect(() => {
    setError('');
    if (activeTab === 'my-friends') {
      fetchFriends();
    } else if (activeTab === 'requests') {
      fetchRequests();
    } else if (activeTab === 'find-people') {
      setSearchResults([]);
      setSearchQuery('');
    }
  }, [activeTab, fetchFriends, fetchRequests]);

  // Debounced search for finding people
  useEffect(() => {
    if (activeTab !== 'find-people' || !searchQuery.trim()) {
      setSearchResults([]);
      return;
    }

    const delayDebounceFn = setTimeout(async () => {
      setLoading(true);
      setError('');
      try {
        const res = await axios.get(`/api/auth/users?search=${encodeURIComponent(searchQuery)}&scope=all`);
        setSearchResults(res.data.users || []);
      } catch (err) {
        console.error(err);
        setError('Failed to search users');
      } finally {
        setLoading(false);
      }
    }, 500);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, activeTab]);

  // Action handlers
  const handleSendRequest = async (userId) => {
    setActionLoading(prev => ({ ...prev, [userId]: true }));
    try {
      await axios.post('/api/friends/request', { userId });
      // Update local state for search result
      setSearchResults(prev =>
        prev.map(user =>
          user._id === userId ? { ...user, friendshipStatus: 'PENDING' } : user
        )
      );
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to send request');
    } finally {
      setActionLoading(prev => ({ ...prev, [userId]: false }));
    }
  };

  const handleAcceptRequest = async (friendshipId, fromUser) => {
    setActionLoading(prev => ({ ...prev, [friendshipId]: true }));
    try {
      await axios.put(`/api/friends/${friendshipId}/accept`);
      setIncomingRequests(prev => prev.filter(r => r.friendshipId !== friendshipId));
      fetchFriends();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to accept request');
    } finally {
      setActionLoading(prev => ({ ...prev, [friendshipId]: false }));
    }
  };

  const handleDeclineRequest = async (friendshipId) => {
    setActionLoading(prev => ({ ...prev, [friendshipId]: true }));
    try {
      await axios.put(`/api/friends/${friendshipId}/decline`);
      setIncomingRequests(prev => prev.filter(r => r.friendshipId !== friendshipId));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to decline request');
    } finally {
      setActionLoading(prev => ({ ...prev, [friendshipId]: false }));
    }
  };

  const handleCancelRequest = async (friendshipId) => {
    setActionLoading(prev => ({ ...prev, [friendshipId]: true }));
    try {
      await axios.delete(`/api/friends/request/${friendshipId}`);
      setSentRequests(prev => prev.filter(s => s.friendshipId !== friendshipId));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to cancel request');
    } finally {
      setActionLoading(prev => ({ ...prev, [friendshipId]: false }));
    }
  };

  const handleUnfriend = async (friendshipId, friendName) => {
    if (!window.confirm(`Are you sure you want to unfriend ${friendName}?`)) return;
    setActionLoading(prev => ({ ...prev, [friendshipId]: true }));
    try {
      await axios.delete(`/api/friends/${friendshipId}`);
      setFriends(prev => prev.filter(f => f.friendshipId !== friendshipId));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to unfriend');
    } finally {
      setActionLoading(prev => ({ ...prev, [friendshipId]: false }));
    }
  };

  const getInitials = (n) => {
    if (!n) return 'U';
    return n.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2);
  };

  return (
    <AppShell>
      <main className="main-content">

        {/* Page Title & Navigation Tabs */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: 'var(--text-2xl)', fontWeight: 800, letterSpacing: '-0.03em', display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--ink)' }}>
              <Users size={22} style={{ color: 'var(--moss)' }} />
              People
            </h1>
            <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)', marginTop: 2 }}>Find and manage your connections</p>
          </div>

          <div style={{ display: 'flex', background: 'var(--paper)', borderRadius: 'var(--r-lg)', padding: '4px', border: '1px solid var(--border-light)', gap: 2 }}>
            {[
              { id: 'my-friends', label: 'Friends', count: friends.length },
              { id: 'requests', label: 'Requests', count: incomingRequests.length + sentRequests.length },
              { id: 'find-people', label: 'Find' }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 'var(--r-md)',
                  border: 'none',
                  background: activeTab === tab.id ? 'var(--moss-dim)' : 'transparent',
                  color: activeTab === tab.id ? 'var(--moss)' : 'var(--ink-muted)',
                  cursor: 'pointer',
                  fontWeight: activeTab === tab.id ? 700 : 500,
                  fontSize: 'var(--text-sm)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.15s',
                  fontFamily: 'var(--font-ui)',
                }}
              >
                {tab.label}
                {tab.count !== undefined && tab.count > 0 && (
                  <span style={{
                    background: activeTab === tab.id ? 'var(--moss)' : 'var(--paper-2)',
                    color: activeTab === tab.id ? '#0E1F14' : 'var(--ink-muted)',
                    borderRadius: '10px',
                    padding: '2px 6px',
                    fontSize: '0.75rem'
                  }}>
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="error-message" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {/* Tab Content Panels */}
        <div className="glass-panel" style={{ padding: '2rem', minHeight: '350px' }}>

          {/* TAB: My Friends */}
          {activeTab === 'my-friends' && (
            <div>
              <h2 className="section-title" style={{ marginBottom: '1.5rem' }}>Active Friends ({friends.length})</h2>
              {friends.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '3rem 0', color: 'var(--text-muted)' }}>
                  <Users size={48} style={{ opacity: 0.25, marginBottom: '1rem' }} />
                  <p>You haven't added any friends yet.</p>
                  <button className="btn-primary" onClick={() => setActiveTab('find-people')} style={{ marginTop: '0.5rem' }}>
                    <UserPlus size={16} style={{ marginRight: '6px', verticalAlign: 'middle' }} /> Find People
                  </button>
                </div>
              ) : (
                <div style={{ display: 'grid', gap: '1.25rem', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))' }}>
                  {friends.map(f => (
                    <div
                      key={f.friendshipId}
                      className="item-card glass-panel"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '1rem',
                        padding: '1rem',
                        borderRadius: '12px',
                        background: 'rgba(15,23,42,0.4)',
                        border: '1px solid var(--border-light)'
                      }}
                    >
                      {f.avatar ? (
                        <img
                          src={f.avatar}
                          alt={f.name}
                          style={{ width: '48px', height: '48px', borderRadius: '50%', objectFit: 'cover' }}
                        />
                      ) : (
                        <div
                          style={{
                            width: '48px',
                            height: '48px',
                            borderRadius: '50%',
                            background: 'rgba(59, 130, 246, 0.15)',
                            color: 'var(--primary)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: '600'
                          }}
                        >
                          {getInitials(f.name)}
                        </div>
                      )}

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <h3 style={{ margin: '0 0 2px 0', fontSize: '1rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.name}</h3>
                        <p style={{ margin: '0 0 4px 0', fontSize: '0.75rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.bio || 'No bio'}</p>
                        <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--primary)', fontWeight: '600' }}>
                          {f.mutualGroups} mutual group{f.mutualGroups === 1 ? '' : 's'}
                        </p>
                      </div>

                      <button
                        onClick={() => handleUnfriend(f.friendshipId, f.name)}
                        disabled={actionLoading[f.friendshipId]}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#ef4444',
                          cursor: 'pointer',
                          padding: '6px',
                          borderRadius: '6px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                        title="Unfriend"
                        className="btn-delete"
                      >
                        {actionLoading[f.friendshipId] ? (
                          <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
                        ) : (
                          <Trash2 size={16} />
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: Requests */}
          {activeTab === 'requests' && (
            <div>
              {/* Incoming requests */}
              <div style={{ marginBottom: '2.5rem' }}>
                <h2 className="section-title" style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Clock size={18} style={{ color: 'var(--primary)' }} />
                  Incoming Requests ({incomingRequests.length})
                </h2>

                {incomingRequests.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No incoming requests right now.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {incomingRequests.map(r => (
                      <div
                        key={r.friendshipId}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '1rem',
                          background: 'rgba(15,23,42,0.4)',
                          borderRadius: '10px',
                          border: '1px solid var(--border-light)',
                          flexWrap: 'wrap',
                          gap: '1rem'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                          {r.from.avatar ? (
                            <img src={r.from.avatar} alt={r.from.name} style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover' }} />
                          ) : (
                            <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(59, 130, 246, 0.15)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '600' }}>
                              {getInitials(r.from.name)}
                            </div>
                          )}
                          <div>
                            <span style={{ fontWeight: '600' }}>{r.from.name}</span>
                            {r.message && <p style={{ margin: '4px 0 0 0', fontSize: '0.8rem', color: 'var(--text-muted)' }}>"{r.message}"</p>}
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button
                            className="btn-primary"
                            onClick={() => handleAcceptRequest(r.friendshipId, r.from.name)}
                            disabled={actionLoading[r.friendshipId]}
                            style={{ padding: '6px 12px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '4px' }}
                          >
                            <Check size={14} /> Accept
                          </button>
                          <button
                            className="btn-secondary"
                            onClick={() => handleDeclineRequest(r.friendshipId)}
                            disabled={actionLoading[r.friendshipId]}
                            style={{ padding: '6px 12px', fontSize: '0.8rem', color: '#ef4444', borderColor: 'rgba(239, 68, 68, 0.3)' }}
                          >
                            <X size={14} /> Decline
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Sent requests */}
              <div>
                <h2 className="section-title" style={{ marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <ArrowRight size={18} style={{ color: 'var(--text-muted)' }} />
                  Sent Requests ({sentRequests.length})
                </h2>

                {sentRequests.length === 0 ? (
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No outgoing requests pending response.</p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    {sentRequests.map(s => (
                      <div
                        key={s.friendshipId}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.75rem 1rem',
                          background: 'rgba(15,23,42,0.2)',
                          borderRadius: '10px',
                          border: '1px solid var(--border-light)'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                          {s.to.avatar ? (
                            <img src={s.to.avatar} alt={s.to.name} style={{ width: '36px', height: '36px', borderRadius: '50%', objectFit: 'cover' }} />
                          ) : (
                            <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'rgba(59, 130, 246, 0.15)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '600' }}>
                              {getInitials(s.to.name)}
                            </div>
                          )}
                          <span style={{ fontWeight: '500' }}>{s.to.name}</span>
                        </div>

                        <button
                          className="btn-secondary"
                          onClick={() => handleCancelRequest(s.friendshipId)}
                          disabled={actionLoading[s.friendshipId]}
                          style={{ padding: '6px 12px', fontSize: '0.8rem', color: 'var(--text-muted)', borderColor: 'var(--border-light)' }}
                        >
                          Cancel Request
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: Find People */}
          {activeTab === 'find-people' && (
            <div>
              <h2 className="section-title" style={{ marginBottom: '1rem' }}>Find Friends</h2>

              {/* Search input field */}
              <div style={{ position: 'relative', marginBottom: '2rem' }}>
                <Search
                  size={18}
                  style={{
                    position: 'absolute',
                    left: '1rem',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    color: 'var(--text-muted)'
                  }}
                />
                <input
                  type="text"
                  placeholder="Search by name or email address..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '0.75rem 1rem 0.75rem 2.5rem',
                    borderRadius: '10px',
                    background: 'rgba(15, 23, 42, 0.8)',
                    border: '1px solid var(--border-light)',
                    color: 'white',
                    fontSize: '1rem'
                  }}
                />
              </div>

              {/* Loader */}
              {loading && (
                <div style={{ display: 'flex', justifyContent: 'center', padding: '2rem 0' }}>
                  <Loader2 size={32} style={{ animation: 'spin 1s linear infinite', color: 'var(--primary)' }} />
                </div>
              )}

              {/* No query typing message */}
              {!searchQuery.trim() && !loading && (
                <div style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--text-muted)' }}>
                  <Search size={36} style={{ opacity: 0.15, marginBottom: '0.5rem' }} />
                  <p style={{ margin: 0, fontSize: '0.875rem' }}>Type above to search users on UnitySplit.</p>
                </div>
              )}

              {/* No results found */}
              {searchQuery.trim() && !loading && searchResults.length === 0 && (
                <p style={{ textAlign: 'center', padding: '2rem 0', color: 'var(--text-muted)' }}>
                  No users found matching "{searchQuery}"
                </p>
              )}

              {/* Search results list */}
              {searchQuery.trim() && !loading && searchResults.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                  {searchResults.map(user => (
                    <div
                      key={user._id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '1rem',
                        background: 'rgba(15,23,42,0.4)',
                        borderRadius: '10px',
                        border: '1px solid var(--border-light)'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        {user.avatar ? (
                          <img src={user.avatar} alt={user.name} style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover' }} />
                        ) : (
                          <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(59, 130, 246, 0.15)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '600' }}>
                            {getInitials(user.name)}
                          </div>
                        )}
                        <div>
                          <div style={{ fontWeight: '600' }}>{user.name}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{user.email}</div>
                        </div>
                      </div>

                      <div>
                        {user.friendshipStatus === 'ACCEPTED' ? (
                          <span style={{
                            fontSize: '0.75rem',
                            color: '#22c55e',
                            background: 'rgba(34, 197, 94, 0.15)',
                            padding: '4px 10px',
                            borderRadius: '12px',
                            fontWeight: '600'
                          }}>
                            Friends
                          </span>
                        ) : user.friendshipStatus === 'PENDING' ? (
                          <span style={{
                            fontSize: '0.75rem',
                            color: 'var(--primary)',
                            background: 'rgba(59, 130, 246, 0.15)',
                            padding: '4px 10px',
                            borderRadius: '12px',
                            fontWeight: '600'
                          }}>
                            Pending Response
                          </span>
                        ) : (
                          <button
                            className="btn-primary"
                            onClick={() => handleSendRequest(user._id)}
                            disabled={actionLoading[user._id]}
                            style={{
                              padding: '6px 12px',
                              fontSize: '0.8rem',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            {actionLoading[user._id] ? (
                              <Loader2 size={12} style={{ animation: 'spin 1s linear infinite' }} />
                            ) : (
                              <UserPlus size={12} />
                            )}
                            Add Friend
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>
      </main>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </AppShell>
  );
};

export default FriendsPage;
