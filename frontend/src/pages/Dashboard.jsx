import { useState, useEffect, useContext, useCallback } from 'react';
import { AuthContext } from '../context/AuthContext';
import axios from 'axios';
import { Link } from 'react-router-dom';
import AppShell from '../components/AppShell';
import {
  Plus, Users, LogIn, Clock, Check, XCircle,
  ArrowUpRight, ArrowDownLeft, Sparkles, AlertCircle,
  Home, Compass, Calendar, Repeat,
} from 'lucide-react';

// ── Helpers ───────────────────────────────────────────────────
const formatAmount = (minor, symbol = '₹') => {
  if (minor == null) return `${symbol}0`;
  const abs = Math.abs(minor / 100);
  return `${symbol}${abs.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const getInitials = (name = '') =>
  name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2) || 'G';

const getGreeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

const GROUP_ACCENT_COLORS = [
  'var(--moss)', 'var(--lake)', 'var(--marigold)',
  'var(--clay)', 'var(--lavender)',
];

const GROUP_EMOJI = ['🏡', '🏖', '🏕', '🏠', '🌊', '🏔', '🎪', '🌃', '🌿', '🎭'];

// ── Mini Avatar Stack ─────────────────────────────────────────
const AvatarStack = ({ members, max = 4 }) => {
  const visible = members.slice(0, max);
  const overflow = members.length - max;
  return (
    <div style={{ display: 'flex' }}>
      {visible.map((m, i) => {
        const initials = getInitials(m.name);
        const style = {
          width: 24, height: 24, borderRadius: '50%',
          border: '2px solid var(--paper-1)',
          marginLeft: i === 0 ? 0 : -7,
          zIndex: visible.length - i,
          flexShrink: 0,
          objectFit: 'cover',
        };
        if (m.avatar) {
          return <img key={m._id} src={m.avatar} alt={m.name} title={m.name} style={style} />;
        }
        return (
          <div key={m._id} title={m.name} style={{
            ...style,
            background: 'var(--paper-2)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 8, fontWeight: 700, color: 'var(--ink-secondary)',
          }}>
            {initials}
          </div>
        );
      })}
      {overflow > 0 && (
        <div style={{
          width: 24, height: 24, borderRadius: '50%',
          background: 'var(--paper-2)', border: '2px solid var(--paper-1)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 8, fontWeight: 700, color: 'var(--ink-muted)',
          marginLeft: -7,
        }}>
          +{overflow}
        </div>
      )}
    </div>
  );
};

// ── Group Place Card ──────────────────────────────────────────
const GroupTile = ({ group, index }) => {
  const accent = GROUP_ACCENT_COLORS[index % GROUP_ACCENT_COLORS.length];
  const isForever = group.groupType === 'FOREVER' || group.groupType === 'HOUSE';
  const emoji  = group.emoji || (isForever ? '♾️' : '🏖');

  return (
    <Link to={`/group/${group._id}`} className="group-tile" style={{ color: 'inherit' }}>
      {/* Accent stripe */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: 3,
        background: accent, borderRadius: 'var(--r-xl) var(--r-xl) 0 0',
        opacity: 0.8,
      }} />

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--sp-3)' }}>
        <div className="group-tile-icon" style={{ fontSize: '1.25rem' }}>{emoji}</div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className="group-tile-name">{group.name}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2, flexWrap: 'wrap' }}>
            <span style={{
              fontSize: 10,
              background: isForever ? 'var(--moss-dim)' : 'var(--paper-2)',
              border: `1px solid ${isForever ? 'var(--moss-border)' : 'var(--border-subtle)'}`,
              color: isForever ? 'var(--moss)' : 'var(--ink-muted)',
              padding: '1px 7px',
              borderRadius: 10,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
            }}>
              {isForever ? '♾️ Forever Group' : '🏖 One-Time Event'}
            </span>
            {isForever && (
              <span style={{ fontSize: 10, color: 'var(--ink-muted)' }}>
                Renews {group.renewalDay || 1}st
              </span>
            )}
          </div>
          <div className="group-tile-meta" style={{ marginTop: 6 }}>
            <AvatarStack members={group.members} max={4} />
            <span>{group.members.length} member{group.members.length !== 1 ? 's' : ''}</span>
          </div>
        </div>
      </div>

      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        paddingTop: 'var(--sp-3)', borderTop: '1px solid var(--border-subtle)', marginTop: 'var(--sp-2)',
      }}>
        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
          <Clock size={11} style={{ verticalAlign: 'middle', marginRight: 4 }} />
          Activity
        </span>
        <span style={{ fontSize: 'var(--text-xs)', color: accent, fontWeight: 700 }}>
          View
        </span>
      </div>
    </Link>
  );
};

// ── Main Dashboard ────────────────────────────────────────────
const Dashboard = () => {
  const { user } = useContext(AuthContext);
  const [groups, setGroups]                     = useState([]);
  const [showCreateGroup, setShowCreateGroup]   = useState(false);
  const [newGroupName, setNewGroupName]         = useState('');
  const [newGroupType, setNewGroupType]         = useState('TRIP'); // 'TRIP' | 'HOUSE'
  const [newRenewalDay, setNewRenewalDay]       = useState(1);
  const [showJoinGroup, setShowJoinGroup]       = useState(false);
  const [inviteCode, setInviteCode]             = useState('');
  const [joinError, setJoinError]               = useState('');
  const [users, setUsers]                       = useState([]);
  const [selectedMembers, setSelectedMembers]   = useState([]);
  const [memberSearchQuery, setMemberSearchQuery] = useState('');
  const [searchResults, setSearchResults]       = useState([]);
  const [searchLoading, setSearchLoading]       = useState(false);
  const [pendingIOUs, setPendingIOUs]           = useState([]);

  const fetchGroups = useCallback(async () => {
    try {
      const res = await axios.get('/api/groups');
      setGroups(res.data.groups || []);
    } catch (error) { console.error('fetchGroups error:', error); }
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      const res = await axios.get('/api/auth/users');
      setUsers(res.data.users || []);
    } catch (error) { console.error('fetchUsers error:', error); }
  }, []);

  const fetchPendingIOUs = useCallback(async () => {
    try {
      const res = await axios.get('/api/transactions');
      const all = Array.isArray(res.data) ? res.data : (res.data.transactions || []);
      const pending = all.filter(t =>
        t.group === null &&
        t.splits?.[0]?.user?._id === user._id &&
        t.splits?.[0]?.status === 'PENDING'
      );
      setPendingIOUs(pending);
    } catch (error) { console.error('fetchPendingIOUs error:', error); }
  }, [user._id]);

  useEffect(() => {
    fetchGroups();
    fetchUsers();
    fetchPendingIOUs();
  }, [fetchGroups, fetchUsers, fetchPendingIOUs]);

  // Debounced member search
  useEffect(() => {
    if (!memberSearchQuery.trim()) { setSearchResults([]); return; }
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await axios.get(`/api/auth/users?search=${encodeURIComponent(memberSearchQuery)}&scope=all`);
        setSearchResults(res.data.users || []);
      } catch (err) { console.error('member search error:', err); }
      finally { setSearchLoading(false); }
    }, 400);
    return () => clearTimeout(timer);
  }, [memberSearchQuery]);

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    try {
      await axios.post('/api/groups', {
        name: newGroupName,
        groupType: newGroupType,
        renewalDay: newRenewalDay,
        members: selectedMembers,
      });
      setNewGroupName(''); setSelectedMembers([]); setNewGroupType('TRIP'); setNewRenewalDay(1);
      setShowCreateGroup(false);
      fetchGroups();
    } catch (error) { console.error('createGroup error:', error); }
  };

  const handleJoinGroup = async (e) => {
    e.preventDefault();
    setJoinError('');
    if (!inviteCode.trim()) return;
    try {
      await axios.post('/api/groups/join', { inviteCode });
      setInviteCode(''); setShowJoinGroup(false); fetchGroups();
    } catch (error) {
      setJoinError(error.response?.data?.message || 'Failed to join group');
    }
  };

  const handleApproveIOU = async (id) => {
    try { await axios.put(`/api/transactions/${id}/approve`); fetchPendingIOUs(); }
    catch (error) { console.error(error); }
  };

  const handleRejectIOU = async (id) => {
    try { await axios.put(`/api/transactions/${id}/reject`); fetchPendingIOUs(); }
    catch (error) { console.error(error); }
  };

  const toggleMember = (userId) => {
    setSelectedMembers(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const memberListSource = memberSearchQuery.trim() ? searchResults : users;
  const needsAttentionCount = pendingIOUs.length;
  const firstName = user.name?.split(' ')[0] || 'there';

  return (
    <AppShell onCreateGroup={() => setShowCreateGroup(true)}>
      <main className="main-content">

        {/* ── Today Strip ──────────────────────────────────────── */}
        <div className="today-strip">
          <div className="today-strip-header">
            <div>
              <h1 className="today-greeting">
                {getGreeting()}, {firstName}
              </h1>
              <p className="today-subtitle">
                {needsAttentionCount > 0
                  ? `${needsAttentionCount} item${needsAttentionCount !== 1 ? 's' : ''} need${needsAttentionCount === 1 ? 's' : ''} your attention`
                  : groups.length > 0
                    ? `You're in ${groups.length} group${groups.length !== 1 ? 's' : ''} — all caught up`
                    : 'Create your first group to start tracking expenses'}
              </p>
            </div>
            <div className="today-actions">
              <button
                id="btn-join-group"
                className="btn-secondary"
                onClick={() => setShowJoinGroup(true)}
              >
                <LogIn size={15} /> Join group
              </button>
              <button
                id="btn-new-group"
                className="btn-primary"
                onClick={() => setShowCreateGroup(true)}
              >
                <Plus size={15} /> New group
              </button>
            </div>
          </div>

          <div className="today-divider" />

          {/* Stats row */}
          <div className="today-stats">
            <div className="today-stat">
              <span className="today-stat-label">Groups</span>
              <span className="today-stat-value" style={{ color: 'var(--ink)' }}>
                {groups.length}
              </span>
            </div>
            <div className="today-stat">
              <span className="today-stat-label">Pending approvals</span>
              <span className="today-stat-value" style={{
                color: pendingIOUs.length > 0 ? 'var(--clay)' : 'var(--ink-secondary)'
              }}>
                {pendingIOUs.length}
              </span>
            </div>
            <div className="today-stat">
              <span className="today-stat-label">Group Types</span>
              <span style={{
                fontSize: 'var(--text-sm)',
                color: 'var(--ink-muted)',
                fontWeight: 600,
                marginTop: 4,
                display: 'block',
              }}>
                {groups.filter(g => g.groupType === 'HOUSE').length} Shared Places · {groups.filter(g => g.groupType !== 'HOUSE').length} Trips
              </span>
            </div>
          </div>
        </div>

        {/* ── Needs attention ───────────────────────────────────── */}
        {pendingIOUs.length > 0 && (
          <div style={{ marginBottom: 'var(--sp-8)' }}>
            <div className="section-title">
              <AlertCircle size={14} style={{ color: 'var(--marigold)' }} />
              Needs your attention
            </div>
            <div className="card-list">
              {pendingIOUs.map(iou => (
                <div key={iou._id} className="item-card" style={{ gap: 'var(--sp-4)', flexWrap: 'wrap' }}>
                  <div style={{
                    width: 38, height: 38, borderRadius: 'var(--r-md)',
                    background: 'var(--clay-dim)', display: 'flex',
                    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                  }}>
                    <ArrowDownLeft size={18} style={{ color: 'var(--clay)' }} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 600, marginBottom: 3, letterSpacing: '-0.01em' }}>
                      <span style={{ color: 'var(--lavender)' }}>{iou.paidBy?.name}</span>
                      {' '}requested{' '}
                      <span className="amount-negative">{formatAmount(iou.amountMinor || iou.amount * 100)}</span>
                    </div>
                    <div style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-muted)' }}>
                      {iou.description}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 'var(--sp-2)', flexShrink: 0 }}>
                    <button className="btn-success" onClick={() => handleApproveIOU(iou._id)}>
                      <Check size={14} /> Approve
                    </button>
                    <button className="btn-danger" onClick={() => handleRejectIOU(iou._id)}>
                      <XCircle size={14} /> Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Your Groups ──────────────────────────────────────── */}
        <div>
          <div className="section-title">
            <Users size={14} />
            Your groups
          </div>

          {groups.length === 0 ? (
            <div className="empty-state">
              <div style={{ fontSize: '2.5rem', filter: 'grayscale(0.3)' }}>🗺</div>
              <h3>No groups yet</h3>
              <p style={{ maxWidth: 280, textAlign: 'center', fontSize: 'var(--text-sm)' }}>
                Create a trip group or a shared house to start tracking expenses.
              </p>
              <div style={{ display: 'flex', gap: 'var(--sp-3)' }}>
                <button className="btn-secondary" onClick={() => setShowJoinGroup(true)}>
                  <LogIn size={15} /> Join with code
                </button>
                <button className="btn-primary" onClick={() => setShowCreateGroup(true)}>
                  <Plus size={15} /> Create group
                </button>
              </div>
            </div>
          ) : (
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(272px, 1fr))',
              gap: 'var(--sp-4)',
            }}>
              {groups.map((group, i) => (
                <GroupTile key={group._id} group={group} index={i} />
              ))}

              {/* Add group card */}
              <button
                onClick={() => setShowCreateGroup(true)}
                style={{
                  background: 'transparent',
                  border: '1px dashed var(--border-light)',
                  borderRadius: 'var(--r-xl)',
                  padding: 'var(--sp-5)',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 'var(--sp-3)',
                  color: 'var(--ink-muted)',
                  transition: 'all var(--duration-fast)',
                  minHeight: 120,
                  fontFamily: 'var(--font-ui)',
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.borderColor = 'var(--moss-border)';
                  e.currentTarget.style.color = 'var(--moss)';
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.borderColor = 'var(--border-light)';
                  e.currentTarget.style.color = 'var(--ink-muted)';
                }}
              >
                <Plus size={26} />
                <span style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>New group</span>
              </button>
            </div>
          )}
        </div>
      </main>

      {/* ── Create Group Modal ──────────────────────────────────── */}
      {showCreateGroup && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-group-title"
          onClick={() => { setShowCreateGroup(false); setMemberSearchQuery(''); setSelectedMembers([]); }}
        >
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
            <h2 id="create-group-title" style={{
              marginBottom: 'var(--sp-2)', fontSize: 'var(--text-xl)',
              fontWeight: 700, letterSpacing: '-0.02em',
            }}>
              New Group
            </h2>
            <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)', marginBottom: 'var(--sp-5)' }}>
              Create a group for a trip or a shared apartment/house.
            </p>

            <form onSubmit={handleCreateGroup}>
              {/* Group Type Selector */}
              <div className="input-group">
                <label>Group Type</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-2)' }}>
                  <button
                    type="button"
                    onClick={() => setNewGroupType('ONE_TIME')}
                    style={{
                      padding: '10px 14px',
                      borderRadius: 'var(--r-md)',
                      border: `1.5px solid ${newGroupType === 'ONE_TIME' || newGroupType === 'TRIP' ? 'var(--moss)' : 'var(--border-light)'}`,
                      background: newGroupType === 'ONE_TIME' || newGroupType === 'TRIP' ? 'var(--moss-dim)' : 'var(--paper-1)',
                      color: newGroupType === 'ONE_TIME' || newGroupType === 'TRIP' ? 'var(--moss)' : 'var(--ink-muted)',
                      fontWeight: 700,
                      fontSize: 'var(--text-xs)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                      cursor: 'pointer', transition: 'all 0.15s',
                    }}
                  >
                    <Compass size={16} /> One-Time Event / Trip
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewGroupType('FOREVER')}
                    style={{
                      padding: '10px 14px',
                      borderRadius: 'var(--r-md)',
                      border: `1.5px solid ${newGroupType === 'FOREVER' || newGroupType === 'HOUSE' ? 'var(--moss)' : 'var(--border-light)'}`,
                      background: newGroupType === 'FOREVER' || newGroupType === 'HOUSE' ? 'var(--moss-dim)' : 'var(--paper-1)',
                      color: newGroupType === 'FOREVER' || newGroupType === 'HOUSE' ? 'var(--moss)' : 'var(--ink-muted)',
                      fontWeight: 700,
                      fontSize: 'var(--text-xs)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                      cursor: 'pointer', transition: 'all 0.15s',
                    }}
                  >
                    <Home size={16} /> Forever Group
                  </button>
                </div>
              </div>

              <div className="input-group">
                <label htmlFor="new-group-name">Group name</label>
                <input
                  id="new-group-name"
                  type="text"
                  value={newGroupName}
                  onChange={e => setNewGroupName(e.target.value)}
                  placeholder={(newGroupType === 'FOREVER' || newGroupType === 'HOUSE') ? "Flat 3B Roommates, House Expenses" : "Goa Trip 2026, Beach Party"}
                  required autoFocus
                />
              </div>

              {/* Renewal Day (if Forever Group) */}
              {(newGroupType === 'FOREVER' || newGroupType === 'HOUSE') && (
                <div className="input-group">
                  <label htmlFor="renewal-day-input">Monthly Renewal Day (1st - 28th)</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
                    <input
                      id="renewal-day-input"
                      type="number"
                      min="1"
                      max="28"
                      value={newRenewalDay}
                      onChange={e => setNewRenewalDay(Math.min(28, Math.max(1, Number(e.target.value))))}
                      style={{ width: 90 }}
                    />
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
                      Renews monthly on day {newRenewalDay}
                    </span>
                  </div>
                </div>
              )}

              <div className="input-group">
                <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span>Add members</span>
                  {selectedMembers.length > 0 && (
                    <span style={{ fontSize: 'var(--text-xs)', color: 'var(--moss)', fontWeight: 700 }}>
                      {selectedMembers.length} selected
                    </span>
                  )}
                </label>

                <input
                  type="text"
                  placeholder="Search by name or email…"
                  value={memberSearchQuery}
                  onChange={e => setMemberSearchQuery(e.target.value)}
                  style={{
                    width: '100%', padding: '10px var(--sp-3)',
                    borderRadius: 'var(--r-md)',
                    background: 'var(--paper-1)',
                    border: '1px solid var(--border-light)',
                    color: 'var(--ink)',
                    fontSize: 'var(--text-sm)',
                    marginBottom: 'var(--sp-2)',
                    fontFamily: 'var(--font-ui)',
                    outline: 'none',
                  }}
                />

                <div style={{
                  maxHeight: 180, overflowY: 'auto',
                  background: 'var(--paper-1)',
                  borderRadius: 'var(--r-md)',
                  padding: 'var(--sp-2)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex', flexDirection: 'column', gap: 2,
                }}>
                  {searchLoading ? (
                    <div style={{ textAlign: 'center', padding: 'var(--sp-4)', color: 'var(--ink-muted)', fontSize: 'var(--text-sm)' }}>
                      Searching…
                    </div>
                  ) : memberListSource.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: 'var(--sp-4)', color: 'var(--ink-muted)', fontSize: 'var(--text-sm)' }}>
                      {memberSearchQuery.trim() ? 'No profiles found' : 'No friends yet. Add friends in People!'}
                    </div>
                  ) : (
                    memberListSource.map(u => {
                      const isSelected = selectedMembers.includes(u._id);
                      return (
                        <div
                          key={u._id}
                          role="checkbox"
                          aria-checked={isSelected}
                          tabIndex={0}
                          onClick={() => toggleMember(u._id)}
                          onKeyDown={e => e.key === 'Enter' && toggleMember(u._id)}
                          style={{
                            display: 'flex', alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: 'var(--sp-2) var(--sp-3)',
                            cursor: 'pointer', borderRadius: 'var(--r-sm)',
                            background: isSelected ? 'var(--moss-dim)' : 'transparent',
                            transition: 'all var(--duration-fast)',
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' }}>
                            {u.avatar ? (
                              <img src={u.avatar} alt={u.name} style={{ width: 30, height: 30, borderRadius: '50%', objectFit: 'cover' }} />
                            ) : (
                              <div style={{
                                width: 30, height: 30, borderRadius: '50%',
                                background: 'var(--paper-2)', color: 'var(--ink-secondary)',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                fontSize: 11, fontWeight: 700,
                              }}>
                                {getInitials(u.name)}
                              </div>
                            )}
                            <div>
                              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>{u.name}</div>
                              <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>{u.email}</div>
                            </div>
                          </div>
                          <div style={{
                            width: 18, height: 18, borderRadius: 4,
                            border: `2px solid ${isSelected ? 'var(--moss)' : 'var(--border-light)'}`,
                            background: isSelected ? 'var(--moss)' : 'transparent',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            flexShrink: 0,
                          }}>
                            {isSelected && <Check size={11} color="#0E1F14" />}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 'var(--sp-3)', marginTop: 'var(--sp-6)' }}>
                <button type="button" className="btn-secondary full-width" onClick={() => {
                  setShowCreateGroup(false); setMemberSearchQuery(''); setSelectedMembers([]);
                }}>Cancel</button>
                <button type="submit" id="btn-create-group" className="btn-primary full-width">
                  <Plus size={15} /> Create group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Join Group Modal ────────────────────────────────────── */}
      {showJoinGroup && (
        <div
          className="modal-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="join-group-title"
          onClick={() => setShowJoinGroup(false)}
        >
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h2 id="join-group-title" style={{
              marginBottom: 'var(--sp-2)', fontSize: 'var(--text-xl)',
              fontWeight: 700, letterSpacing: '-0.02em',
            }}>
              Join a Group
            </h2>
            <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)', marginBottom: 'var(--sp-6)' }}>
              Enter the invite code shared by your group admin.
            </p>

            {joinError && <div className="error-message" role="alert">{joinError}</div>}

            <form onSubmit={handleJoinGroup}>
              <div className="input-group">
                <label htmlFor="invite-code-input">Invite code</label>
                <input
                  id="invite-code-input"
                  type="text"
                  value={inviteCode}
                  onChange={e => setInviteCode(e.target.value)}
                  placeholder="e.g. jB_8aLkP"
                  autoFocus required
                />
              </div>

              <div style={{ display: 'flex', gap: 'var(--sp-3)', marginTop: 'var(--sp-6)' }}>
                <button type="button" className="btn-secondary full-width" onClick={() => {
                  setShowJoinGroup(false); setJoinError(''); setInviteCode('');
                }}>Cancel</button>
                <button type="submit" id="btn-join-group-submit" className="btn-primary full-width">
                  <LogIn size={15} /> Join group
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
};

export default Dashboard;
