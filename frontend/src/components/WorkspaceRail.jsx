import { useContext, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import {
  LayoutDashboard, Users, User, LogOut,
  ChevronDown, ChevronUp, Plus, Sliders,
} from 'lucide-react';
import { SharedLoopMark } from './brand/UnitySplitMark';

// ── Compact avatar ────────────────────────────────────────────
const Avatar = ({ user, size = 30 }) => {
  const initials = user?.name
    ? user.name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  if (user?.avatar) {
    return (
      <img
        src={user.avatar}
        alt={user.name}
        style={{
          width: size, height: size, borderRadius: '50%',
          objectFit: 'cover', border: '2px solid var(--moss-border)',
          flexShrink: 0,
        }}
      />
    );
  }

  // Stable color from name hash
  const hue = user?.name
    ? [...user.name].reduce((a, c) => a + c.charCodeAt(0), 0) % 360
    : 200;

  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: `hsl(${hue} 30% 22%)`,
      color: `hsl(${hue} 60% 75%)`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontWeight: 700, fontSize: size * 0.36,
      border: `2px solid hsl(${hue} 40% 32%)`,
      flexShrink: 0,
    }}>
      {initials}
    </div>
  );
};

// ── Group color palette ───────────────────────────────────────
const GROUP_COLORS = [
  'var(--moss)',     'var(--lake)',   'var(--marigold)',
  'var(--clay)',     'var(--lavender)',
];

// ── Desktop workspace rail ────────────────────────────────────
export const WorkspaceRail = ({ groups = [], onCreateGroup, onOpenSettings }) => {
  const { user, logout } = useContext(AuthContext);
  const location = useLocation();
  const navigate = useNavigate();
  const [showUserMenu, setShowUserMenu] = useState(false);

  const isActive = (path) => location.pathname === path;
  const isFriendsActive = location.pathname === '/friends' &&
    !new URLSearchParams(location.search).get('tab');

  const navItems = [
    { to: '/',        icon: <LayoutDashboard size={17} />, label: 'Home',    active: isActive('/') },
    { to: '/friends', icon: <Users size={17} />,           label: 'People',  active: isFriendsActive },
  ];

  const handleLogout = () => {
    setShowUserMenu(false);
    logout();
    navigate('/login');
  };

  return (
    <nav className="workspace-rail" aria-label="Main navigation">
      {/* Brand */}
      <Link to="/" className="rail-brand" aria-label="UnitySplit home">
        <div className="rail-brand-mark">
          <SharedLoopMark size={28} aria-hidden={false} />
        </div>
        <span className="rail-brand-name">UnitySplit</span>
      </Link>

      {/* Main nav */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {navItems.map(item => (
          <Link
            key={item.to}
            to={item.to}
            className={`rail-nav-item ${item.active ? 'active' : ''}`}
          >
            {item.icon}
            <span>{item.label}</span>
          </Link>
        ))}
      </div>

      {/* Pinned groups */}
      {groups.length > 0 && (
        <>
          <div className="rail-section-label">Groups</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {groups.slice(0, 6).map((g, i) => {
              const color = GROUP_COLORS[i % GROUP_COLORS.length];
              const active = location.pathname === `/group/${g._id}`;
              return (
                <Link
                  key={g._id}
                  to={`/group/${g._id}`}
                  className="rail-group-item"
                  style={{
                    background: active ? 'var(--paper-2)' : 'transparent',
                    color: active ? 'var(--ink)' : undefined,
                  }}
                >
                  <div className="rail-group-dot" style={{ background: color }} />
                  <span className="rail-group-name">{g.name}</span>
                </Link>
              );
            })}
          </div>
        </>
      )}

      {/* New group shortcut */}
      {onCreateGroup && (
        <button
          onClick={onCreateGroup}
          className="rail-nav-item"
          style={{ marginTop: 4, color: 'var(--ink-muted)' }}
        >
          <Plus size={15} />
          <span style={{ fontSize: 13 }}>New group</span>
        </button>
      )}

      {/* User section */}
      <div className="rail-footer">
        <button
          className="rail-user-row"
          onClick={() => setShowUserMenu(v => !v)}
          aria-expanded={showUserMenu}
          aria-haspopup="menu"
        >
          <Avatar user={user} size={28} />
          <div className="rail-user-info">
            <div className="rail-user-name">{user?.name}</div>
            <div className="rail-user-email">{user?.email}</div>
          </div>
          {showUserMenu
            ? <ChevronUp size={13} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
            : <ChevronDown size={13} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />}
        </button>

        {showUserMenu && (
          <div
            role="menu"
            style={{
              background: 'var(--paper-1)',
              border: '1px solid var(--border-light)',
              borderRadius: 'var(--r-lg)',
              padding: '6px',
              marginTop: 6,
              display: 'flex',
              flexDirection: 'column',
              gap: 2,
              boxShadow: 'var(--shadow-md)',
            }}
          >
            <button
              className="dropdown-item"
              role="menuitem"
              onClick={() => { setShowUserMenu(false); onOpenSettings && onOpenSettings(); }}
              style={{ width: '100%', border: 'none', background: 'none', cursor: 'pointer', textAlign: 'left' }}
            >
              <Sliders size={14} /> Settings &amp; View
            </button>
            <Link
              to="/profile"
              className="dropdown-item"
              role="menuitem"
              onClick={() => setShowUserMenu(false)}
            >
              <User size={14} /> Edit Profile
            </Link>
            <Link
              to="/friends"
              className="dropdown-item"
              role="menuitem"
              onClick={() => setShowUserMenu(false)}
            >
              <Users size={14} /> People &amp; Requests
            </Link>
            <button
              className="dropdown-item"
              role="menuitem"
              onClick={handleLogout}
              style={{
                color: 'var(--clay)', width: '100%', border: 'none',
                background: 'none', cursor: 'pointer', textAlign: 'left',
              }}
            >
              <LogOut size={14} /> Sign out
            </button>
          </div>
        )}
      </div>
    </nav>
  );
};

// ── Mobile bottom dock ────────────────────────────────────────
export const MobileBottomNav = ({ onAdd }) => {
  const location = useLocation();
  const isActive = (path) => location.pathname === path;

  return (
    <div className="mobile-bottom-nav" role="navigation" aria-label="Mobile navigation">
      <div className="mobile-bottom-nav-inner">
        <Link to="/" className={`mobile-nav-item ${isActive('/') ? 'active' : ''}`}>
          <LayoutDashboard size={22} />
          <span>Home</span>
        </Link>
        <Link
          to="/friends"
          className={`mobile-nav-item ${isActive('/friends') && !new URLSearchParams(location.search).get('tab') ? 'active' : ''}`}
        >
          <Users size={22} />
          <span>People</span>
        </Link>
        {onAdd && (
          <button
            className="mobile-nav-item-add"
            onClick={onAdd}
            aria-label="New group"
            title="New group"
          >
            <Plus size={22} />
          </button>
        )}
        <Link to="/profile" className={`mobile-nav-item ${isActive('/profile') ? 'active' : ''}`}>
          <User size={22} />
          <span>You</span>
        </Link>
      </div>
    </div>
  );
};

export default WorkspaceRail;
