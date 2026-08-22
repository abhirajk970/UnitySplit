import { useState, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import axios from 'axios';
import {
  X, Check, Sparkles, Sliders, User, CreditCard, LayoutGrid, Palette, CheckCircle2, Globe, Shield
} from 'lucide-react';

const PRESET_AVATARS = [
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150',
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
  'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=150',
];

const THEME_PRESETS = [
  { id: 'moss', label: 'Forest Moss', color: '#8DD4A8', bg: '#161814' },
  { id: 'indigo', label: 'Deep Indigo', color: '#818CF8', bg: '#161824' },
  { id: 'lavender', label: 'Neon Lavender', color: '#C084FC', bg: '#1E1624' },
  { id: 'terracotta', label: 'Sunset Terracotta', color: '#FB923C', bg: '#241B16' },
];

export default function SettingsModal({ onClose }) {
  const { user, setUser } = useContext(AuthContext);

  // Local settings state
  const [theme, setTheme] = useState(localStorage.getItem('unitysplit_theme') || 'moss');
  const [density, setDensity] = useState(localStorage.getItem('unitysplit_density') || 'comfortable');
  const [currencySymbol, setCurrencySymbol] = useState(localStorage.getItem('unitysplit_currency') || '₹');

  // User profile state
  const [name, setName] = useState(user?.name || '');
  const [upiId, setUpiId] = useState(user?.upiId || '');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  const handleApplyTheme = (newTheme) => {
    setTheme(newTheme);
    localStorage.setItem('unitysplit_theme', newTheme);
    document.body.className = document.body.className.replace(/theme-\w+/g, '');
    document.body.classList.add(`theme-${newTheme}`);
  };

  const handleApplyDensity = (newDensity) => {
    setDensity(newDensity);
    localStorage.setItem('unitysplit_density', newDensity);
    if (newDensity === 'compact') {
      document.body.classList.add('density-compact');
    } else {
      document.body.classList.remove('density-compact');
    }
  };

  const handleApplyCurrency = (sym) => {
    setCurrencySymbol(sym);
    localStorage.setItem('unitysplit_currency', sym);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSuccessMsg('');
    try {
      const res = await axios.put('/api/auth/profile', {
        name,
        upiId,
        avatar,
      });
      if (res.data.user) {
        setUser(res.data.user);
      }
      setSuccessMsg('Profile and settings updated!');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      onClick={onClose}
    >
      <div
        className="modal-content"
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: 540, maxHeight: '88vh', overflowY: 'auto' }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--sp-5)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' }}>
            <div style={{
              width: 36, height: 36, borderRadius: 'var(--r-md)',
              background: 'var(--moss-dim)', border: '1px solid var(--moss-border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--moss)', flexShrink: 0,
            }}>
              <Sliders size={18} />
            </div>
            <div>
              <h2 id="settings-title" style={{ fontSize: 'var(--text-xl)', fontWeight: 800, color: 'var(--ink)', letterSpacing: '-0.02em' }}>
                Settings &amp; App View
              </h2>
              <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-xs)' }}>
                Customize theme accent, view density, avatar, and currency preferences.
              </p>
            </div>
          </div>

          <button className="btn-ghost" onClick={onClose} style={{ padding: 6, borderRadius: 'var(--r-full)' }}>
            <X size={18} />
          </button>
        </div>

        {successMsg && (
          <div style={{
            background: 'var(--moss-dim)', border: '1px solid var(--moss-border)',
            color: 'var(--moss)', padding: '10px 14px', borderRadius: 'var(--r-md)',
            fontSize: 'var(--text-sm)', fontWeight: 700, marginBottom: 'var(--sp-4)',
            display: 'flex', alignItems: 'center', gap: 6,
          }}>
            <CheckCircle2 size={16} /> {successMsg}
          </div>
        )}

        {/* Section 1: Theme Accent */}
        <div style={{ marginBottom: 'var(--sp-6)' }}>
          <div style={{ fontSize: 'var(--text-xs)', fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 'var(--sp-3)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Palette size={13} style={{ color: 'var(--moss)' }} /> Theme Accent Preset
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-2)' }}>
            {THEME_PRESETS.map(t => {
              const selected = theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleApplyTheme(t.id)}
                  style={{
                    padding: '10px 14px',
                    borderRadius: 'var(--r-md)',
                    border: `1.5px solid ${selected ? t.color : 'var(--border-light)'}`,
                    background: selected ? 'var(--paper-1)' : 'var(--paper)',
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    cursor: 'pointer', transition: 'all 0.15s',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 14, height: 14, borderRadius: '50%', background: t.color }} />
                    <span style={{ fontSize: 'var(--text-xs)', fontWeight: selected ? 800 : 500, color: 'var(--ink)' }}>
                      {t.label}
                    </span>
                  </div>
                  {selected && <Check size={14} style={{ color: t.color }} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 2: View Density */}
        <div style={{ marginBottom: 'var(--sp-6)' }}>
          <div style={{ fontSize: 'var(--text-xs)', fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 'var(--sp-3)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <LayoutGrid size={13} style={{ color: 'var(--moss)' }} /> View Density
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-2)' }}>
            {[
              { id: 'comfortable', label: 'Comfortable', desc: 'Spacious & editorial padding' },
              { id: 'compact', label: 'Compact', desc: 'Higher data density & smaller cards' },
            ].map(d => {
              const selected = density === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => handleApplyDensity(d.id)}
                  style={{
                    padding: '10px 14px',
                    borderRadius: 'var(--r-md)',
                    border: `1.5px solid ${selected ? 'var(--moss)' : 'var(--border-light)'}`,
                    background: selected ? 'var(--moss-dim)' : 'var(--paper)',
                    color: selected ? 'var(--moss)' : 'var(--ink)',
                    textAlign: 'left', cursor: 'pointer', transition: 'all 0.15s',
                  }}
                >
                  <div style={{ fontSize: 'var(--text-xs)', fontWeight: 800 }}>{d.label}</div>
                  <div style={{ fontSize: '10px', color: 'var(--ink-muted)', marginTop: 2 }}>{d.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 3: Currency Preference */}
        <div style={{ marginBottom: 'var(--sp-6)' }}>
          <div style={{ fontSize: 'var(--text-xs)', fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 'var(--sp-3)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Globe size={13} style={{ color: 'var(--moss)' }} /> Currency Symbol Preference
          </div>
          <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
            {['₹', '$', '€', '£'].map(sym => {
              const selected = currencySymbol === sym;
              return (
                <button
                  key={sym}
                  type="button"
                  onClick={() => handleApplyCurrency(sym)}
                  style={{
                    flex: 1, padding: '8px 12px',
                    borderRadius: 'var(--r-md)',
                    border: `1.5px solid ${selected ? 'var(--moss)' : 'var(--border-light)'}`,
                    background: selected ? 'var(--moss-dim)' : 'var(--paper)',
                    color: selected ? 'var(--moss)' : 'var(--ink)',
                    fontWeight: 800, fontSize: 'var(--text-sm)',
                    cursor: 'pointer', transition: 'all 0.15s',
                  }}
                >
                  {sym}
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 4: User Profile & Avatar */}
        <form onSubmit={handleSaveProfile}>
          <div style={{ fontSize: 'var(--text-xs)', fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 'var(--sp-3)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <User size={13} style={{ color: 'var(--moss)' }} /> Avatar &amp; Profile Details
          </div>

          {/* Avatar Presets */}
          <div className="input-group">
            <label style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>Choose Preset Avatar or Paste URL</label>
            <div style={{ display: 'flex', gap: 10, marginBottom: 'var(--sp-3)', flexWrap: 'wrap' }}>
              {PRESET_AVATARS.map((url, i) => {
                const selected = avatar === url;
                return (
                  <img
                    key={i}
                    src={url}
                    alt="Preset avatar"
                    onClick={() => setAvatar(url)}
                    style={{
                      width: 40, height: 40, borderRadius: '50%',
                      objectFit: 'cover', cursor: 'pointer',
                      border: `2px solid ${selected ? 'var(--moss)' : 'transparent'}`,
                      opacity: selected ? 1 : 0.65,
                      transition: 'all 0.15s',
                    }}
                  />
                );
              })}
            </div>

            <input
              type="text"
              value={avatar}
              onChange={e => setAvatar(e.target.value)}
              placeholder="Or paste custom image URL…"
              style={{
                width: '100%', padding: '9px 12px', borderRadius: 'var(--r-md)',
                background: 'var(--paper-1)', border: '1px solid var(--border-light)',
                color: 'var(--ink)', fontSize: 'var(--text-xs)', outline: 'none',
              }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-3)' }}>
            <div className="input-group">
              <label htmlFor="profile-name">Display Name</label>
              <input
                id="profile-name"
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Your Name"
                required
              />
            </div>

            <div className="input-group">
              <label htmlFor="profile-upi">UPI VPA (Payment Address)</label>
              <input
                id="profile-upi"
                type="text"
                value={upiId}
                onChange={e => setUpiId(e.target.value)}
                placeholder="name@upi"
              />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 'var(--sp-3)', marginTop: 'var(--sp-6)' }}>
            <button type="button" className="btn-secondary full-width" onClick={onClose}>
              Close
            </button>
            <button type="submit" className="btn-primary full-width" disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
