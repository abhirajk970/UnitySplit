import { useState, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, Eye, EyeOff, Receipt, Users, TrendingUp, Loader2 } from 'lucide-react';
import { AuthLockup } from '../components/brand/UnitySplitMark';
import { OAuthButtons } from '../components/auth/OAuthButtons';

const Register = () => {
  const [name, setName]         = useState('');
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw]     = useState(false);
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);
  const { register }            = useContext(AuthContext);
  const navigate                = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await register(name, email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const pwStrength = password.length === 0 ? null : password.length < 6 ? 'weak' : password.length < 10 ? 'ok' : 'strong';
  const strengthColor = { weak: 'var(--clay)', ok: 'var(--marigold)', strong: 'var(--moss)' };
  const strengthLabel = { weak: 'Too short', ok: 'Fair', strong: 'Strong' };

  const proofPoints = [
    { icon: <Receipt size={15} />,    text: 'Upload receipts, extract splits automatically' },
    { icon: <Users size={15} />,      text: 'Add expenses across groups and friends' },
    { icon: <TrendingUp size={15} />, text: 'Settle up with minimal transfers' },
  ];

  return (
    <div className="auth-split">
      {/* Left — editorial panel */}
      <div className="auth-panel-left">
        <AuthLockup />

        <p className="auth-editorial-tagline">
          The shared ledger that gets your group back to <em>even</em>.
        </p>

        <div className="auth-proof-points">
          {proofPoints.map((pt, i) => (
            <div key={i} className="auth-proof-point">
              <div className="auth-proof-icon">{pt.icon}</div>
              <span>{pt.text}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Right — form panel */}
      <div className="auth-panel-right">
        <div style={{ width: '100%', maxWidth: 400, animation: 'slideUp 0.4s ease-out' }}>

          <h1 style={{
            fontFamily: 'var(--font-display)',
            fontSize: 'var(--text-3xl)',
            fontWeight: 400,
            color: 'var(--ink)',
            marginBottom: 'var(--sp-1)',
          }}>
            Create account
          </h1>
          <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)', marginBottom: 'var(--sp-8)' }}>
            Free forever. No credit card required.
          </p>

          {error && (
            <div className="error-message" role="alert">{error}</div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="input-group">
              <label htmlFor="reg-name">Full name</label>
              <input
                id="reg-name"
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Alex Traveller"
                autoComplete="name"
                required
                autoFocus
              />
            </div>

            <div className="input-group">
              <label htmlFor="reg-email">Email address</label>
              <input
                id="reg-email"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />
            </div>

            <div className="input-group">
              <label htmlFor="reg-password">Password</label>
              <div style={{ position: 'relative' }}>
                <input
                  id="reg-password"
                  type={showPw ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  required
                  style={{ paddingRight: 44 }}
                />
                <button
                  type="button"
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPw(v => !v)}
                  style={{
                    position: 'absolute', right: 12, top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none', border: 'none',
                    color: 'var(--ink-muted)', cursor: 'pointer',
                    display: 'flex', alignItems: 'center', padding: 4,
                  }}
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              {/* Strength bar */}
              {pwStrength && (
                <div style={{ marginTop: 'var(--sp-2)' }}>
                  <div style={{ display: 'flex', gap: 4, marginBottom: 4 }}>
                    {['weak', 'ok', 'strong'].map((s, i) => (
                      <div key={s} style={{
                        flex: 1, height: 3, borderRadius: 2,
                        background: ['weak', 'ok', 'strong'].indexOf(pwStrength) >= i
                          ? strengthColor[s]
                          : 'var(--paper-2)',
                        transition: 'background 0.3s',
                      }} />
                    ))}
                  </div>
                  <span style={{ fontSize: 'var(--text-xs)', color: strengthColor[pwStrength], fontWeight: 600 }}>
                    {strengthLabel[pwStrength]}
                  </span>
                </div>
              )}
            </div>

            <button
              type="submit"
              id="btn-create-account"
              className="btn-primary full-width"
              disabled={loading}
              style={{ marginTop: 'var(--sp-2)', justifyContent: 'center' }}
            >
              {loading
                ? <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Creating account…</>
                : <><UserPlus size={16} /> Create account</>}
            </button>
          </form>

          {/* OAuth Social Logins */}
          <OAuthButtons mode="register" />

          {/* Divider */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', margin: 'var(--sp-4) 0' }}>
            <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
            <span style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)', fontWeight: 700, letterSpacing: '0.1em' }}>OR</span>
            <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
          </div>

          <p style={{ textAlign: 'center', marginTop: 'var(--sp-6)', fontSize: 'var(--text-sm)', color: 'var(--ink-muted)' }}>
            Already have an account?{' '}
            <Link to="/login" style={{ color: 'var(--moss)', fontWeight: 600 }}>Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Register;