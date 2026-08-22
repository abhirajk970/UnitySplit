import { useState, useContext, useRef } from 'react';
import { AuthContext } from '../context/AuthContext';
import axios from 'axios';
import AppShell from '../components/AppShell';
import { Camera, Save, Loader2, KeyRound, Check, AlertCircle, User } from 'lucide-react';

const ProfilePage = () => {
  const { user, updateUser } = useContext(AuthContext);
  const fileInputRef = useRef(null);

  // Profile fields state
  const [name, setName] = useState(user.name || '');
  const [bio, setBio] = useState(user.bio || '');
  const [currency, setCurrency] = useState(user.currencyPreference || 'INR');
  const [timezone, setTimezone] = useState(user.timezone || 'Asia/Kolkata');
  const [isPublic, setIsPublic] = useState(user.isProfilePublic !== false);
  const [avatarPreview, setAvatarPreview] = useState(user.avatar || null);
  const [selectedFile, setSelectedFile] = useState(null);

  // Password fields state
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Status/Loading states
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [profileSuccess, setProfileSuccess] = useState(false);

  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState(false);

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setProfileError('Only image files are allowed');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setProfileError('Image size must be less than 5MB');
        return;
      }
      setSelectedFile(file);
      setAvatarPreview(URL.createObjectURL(file));
      setProfileError('');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileError('');
    setProfileSuccess(false);

    try {
      const formData = new FormData();
      formData.append('name', name.trim());
      formData.append('bio', bio.trim());
      formData.append('currencyPreference', currency);
      formData.append('timezone', timezone);
      formData.append('isProfilePublic', isPublic);
      if (selectedFile) {
        formData.append('avatar', selectedFile);
      }

      const res = await axios.put('/api/auth/me', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (res.data.success) {
        // Strip the success key from response
        const { success, ...updatedUser } = res.data;
        updateUser(updatedUser);
        setProfileSuccess(true);
        setSelectedFile(null);
        setTimeout(() => setProfileSuccess(false), 3000);
      }
    } catch (err) {
      console.error(err);
      setProfileError(err.response?.data?.message || 'Failed to update profile');
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters long');
      return;
    }

    setPasswordSaving(true);
    setPasswordError('');
    setPasswordSuccess(false);

    try {
      const res = await axios.put('/api/change-password', {
        oldPassword,
        newPassword,
      });

      if (res.data.success) {
        setPasswordSuccess(true);
        setOldPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setTimeout(() => setPasswordSuccess(false), 3000);
      }
    } catch (err) {
      console.error(err);
      setPasswordError(err.response?.data?.message || 'Failed to change password');
    } finally {
      setPasswordSaving(false);
    }
  };

  const getInitials = (n) => {
    if (!n) return 'U';
    return n.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2);
  };

  return (
    <AppShell>
      <main className="main-content" style={{ maxWidth: '960px', margin: '0 auto' }}>
        <div style={{ marginBottom: 'var(--sp-6)' }}>
          <h1 style={{ fontSize: 'var(--text-2xl)', fontWeight: 800, letterSpacing: '-0.03em', display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'var(--ink)' }}>
            <User size={22} style={{ color: 'var(--moss)' }} />
            Account &amp; Settings
          </h1>
          <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)', marginTop: 2 }}>Manage your identity and preferences</p>
        </div>

        <div className="dashboard-grid" style={{ gridTemplateColumns: '1fr' }}>
          
          {/* Profile settings panel */}
          <div className="glass-panel" style={{ padding: '2rem', marginBottom: '2rem' }}>
            <h2 className="section-title" style={{ marginBottom: '1.5rem' }}>Personal Info</h2>

            {profileError && (
              <div className="error-message" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertCircle size={18} />
                {profileError}
              </div>
            )}

            {profileSuccess && (
              <div className="success-message" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(34, 197, 94, 0.15)', color: '#22c55e', padding: '0.75rem', borderRadius: '8px', border: '1px solid rgba(34, 197, 94, 0.3)' }}>
                <Check size={18} />
                Profile updated successfully!
              </div>
            )}

            <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              
              {/* Avatar Selector */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', flexWrap: 'wrap' }}>
                <div 
                  onClick={handleAvatarClick}
                  style={{ 
                    position: 'relative', 
                    cursor: 'pointer',
                    width: '100px',
                    height: '100px',
                    borderRadius: '50%'
                  }}
                  title="Click to upload profile photo"
                >
                  {avatarPreview ? (
                    <img 
                      src={avatarPreview} 
                      alt={name} 
                      style={{ 
                        width: '100px', 
                        height: '100px', 
                        borderRadius: '50%', 
                        objectFit: 'cover',
                        border: '3px solid var(--primary)'
                      }} 
                    />
                  ) : (
                    <div 
                      style={{ 
                        width: '100px', 
                        height: '100px', 
                        borderRadius: '50%', 
                        background: 'rgba(59, 130, 246, 0.15)', 
                        color: 'var(--primary)', 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'center',
                        fontWeight: '700',
                        fontSize: '2rem',
                        border: '3px solid var(--primary)'
                      }}
                    >
                      {getInitials(name)}
                    </div>
                  )}
                  <div 
                    style={{
                      position: 'absolute',
                      right: 0,
                      bottom: 0,
                      background: 'var(--primary)',
                      color: 'white',
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.3)'
                    }}
                  >
                    <Camera size={14} />
                  </div>
                  <input 
                    ref={fileInputRef}
                    type="file" 
                    accept="image/*"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />
                </div>

                <div>
                  <h3 style={{ margin: '0 0 0.5rem 0' }}>Profile Picture</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', margin: 0 }}>
                    Click photo to upload. Square aspect ratio is auto-cropped.<br />
                    PNG, JPG, WebP formats supported. Max size 5MB.
                  </p>
                </div>
              </div>

              {/* Text Fields */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
                <div className="input-group">
                  <label htmlFor="profile-name">Display Name</label>
                  <input
                    id="profile-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>

                <div className="input-group">
                  <label htmlFor="profile-currency">Preferred Currency</label>
                  <select
                    id="profile-currency"
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.75rem',
                      borderRadius: '8px',
                      background: 'rgba(15, 23, 42, 0.8)',
                      border: '1px solid var(--border-light)',
                      color: 'white',
                      cursor: 'pointer'
                    }}
                  >
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                    <option value="EUR">EUR (€)</option>
                    <option value="GBP">GBP (£)</option>
                    <option value="JPY">JPY (¥)</option>
                    <option value="AUD">AUD ($)</option>
                    <option value="CAD">CAD ($)</option>
                  </select>
                </div>

                <div className="input-group" style={{ gridColumn: 'span 1' }}>
                  <label htmlFor="profile-timezone">Timezone</label>
                  <input
                    id="profile-timezone"
                    type="text"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                  />
                </div>

                <div className="input-group" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '0.75rem', marginTop: '1.75rem' }}>
                  <input
                    id="profile-public"
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                    style={{ width: '20px', height: '20px', cursor: 'pointer' }}
                  />
                  <label htmlFor="profile-public" style={{ margin: 0, cursor: 'pointer' }}>
                    Show profile in search (public search)
                  </label>
                </div>
              </div>

              <div className="input-group">
                <label htmlFor="profile-bio">Bio (Status)</label>
                <textarea
                  id="profile-bio"
                  value={bio}
                  onChange={(e) => setBio(e.target.value.slice(0, 160))}
                  placeholder="e.g. Always splitting everything fairly"
                  rows={2}
                  style={{
                    width: '100%',
                    padding: '0.75rem',
                    borderRadius: '8px',
                    background: 'rgba(15, 23, 42, 0.8)',
                    border: '1px solid var(--border-light)',
                    color: 'white',
                    resize: 'none'
                  }}
                />
                <div style={{ textAlign: 'right', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                  {bio.length}/160
                </div>
              </div>

              <button
                type="submit"
                className="btn-primary"
                disabled={profileSaving}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', alignSelf: 'flex-start', minWidth: '150px' }}
              >
                {profileSaving ? (
                  <>
                    <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save size={16} />
                    Save Settings
                  </>
                )}
              </button>

            </form>
          </div>

          {/* Change Password settings panel */}
          <div className="glass-panel" style={{ padding: '2rem' }}>
            <h2 className="section-title" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <KeyRound size={20} color="var(--primary)" />
              Security
            </h2>

            {passwordError && (
              <div className="error-message" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertCircle size={18} />
                {passwordError}
              </div>
            )}

            {passwordSuccess && (
              <div className="success-message" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(34, 197, 94, 0.15)', color: '#22c55e', padding: '0.75rem', borderRadius: '8px', border: '1px solid rgba(34, 197, 94, 0.3)' }}>
                <Check size={18} />
                Password changed successfully!
              </div>
            )}

            <form onSubmit={handlePasswordChange} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
              
              <div className="input-group">
                <label htmlFor="old-password">Current Password</label>
                <input
                  id="old-password"
                  type="password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem' }}>
                <div className="input-group">
                  <label htmlFor="new-password">New Password</label>
                  <input
                    id="new-password"
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </div>

                <div className="input-group">
                  <label htmlFor="confirm-password">Confirm New Password</label>
                  <input
                    id="confirm-password"
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="btn-primary"
                disabled={passwordSaving}
                style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', alignSelf: 'flex-start', minWidth: '180px' }}
              >
                {passwordSaving ? (
                  <>
                    <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} />
                    Updating...
                  </>
                ) : (
                  'Change Password'
                )}
              </button>

            </form>
          </div>

        </div>
      </main>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </AppShell>
  );
};

export default ProfilePage;
