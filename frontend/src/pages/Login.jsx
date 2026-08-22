import { useState, useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, Compass, Loader2, Eye, EyeOff, Receipt, Users, TrendingUp } from 'lucide-react';
import { AuthLockup } from '../components/brand/UnitySplitMark';
import { OAuthButtons } from '../components/auth/OAuthButtons';

const Login = () => {
  const [email, setEmail]               = useState('');
  const [password, setPassword]         = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError]               = useState('');

  const [showDemoModal, setShowDemoModal] = useState(false);
  const [demoName, setDemoName]           = useState('');
  const [demoLoading, setDemoLoading]     = useState(false);
  const [demoError, setDemoError]         = useState('');
  const [loading, setLoading]             = useState(false);

  const { login, startDemo } = useContext(AuthContext);
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleStartDemo = async (e) => {
    e.preventDefault();
    if (!demoName.trim()) return;
    setDemoLoading(true);
    setDemoError('');
    try {
      await startDemo(demoName.trim());
      setShowDemoModal(false);
      navigate('/');
    } catch (err) {
      setDemoError(err.response?.data?.message || 'Failed to start demo workspace');
    } finally {
      setDemoLoading(false);
    }
  };

  const proofPoints = [
    { icon: <Receipt size={15} />, text: 'Upload receipts, extract splits automatically' },
    { icon: <Users size={15} />,   text: 'Add expenses across groups and friends' },
    { icon: <TrendingUp size={15} />, text: 'Settle up with minimal transfers' },
  ];

  return (
    <>
      {/* Split layout */}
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
              Welcome back
            </h1>
            <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)', marginBottom: 'var(--sp-8)' }}>
              Sign in to your account to continue.
            </p>

            {error && (
              <div className="error-message" role="alert">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div className="input-group">
                <label htmlFor="login-email">Email address</label>
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </div>

              <div className="input-group">
                <label htmlFor="login-password">Password</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    required
                    style={{ paddingRight: 44 }}
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword(v => !v)}
                    style={{
                      position: 'absolute', right: 12, top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none', border: 'none',
                      color: 'var(--ink-muted)', cursor: 'pointer',
                      display: 'flex', alignItems: 'center', padding: 4,
                    }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                id="btn-sign-in"
                className="btn-primary full-width"
                disabled={loading}
                style={{ justifyContent: 'center', marginTop: 'var(--sp-2)' }}
              >
                {loading
                  ? <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Signing in…</>
                  : <><LogIn size={16} /> Sign in</>}
              </button>
            </form>

            {/* OAuth Social Logins */}
            <OAuthButtons mode="login" />

            {/* Divider */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', margin: 'var(--sp-4) 0' }}>
              <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)', fontWeight: 700, letterSpacing: '0.1em' }}>OR</span>
              <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
            </div>

            {/* Demo entry — bordered secondary */}
            <button
              id="btn-explore-demo"
              onClick={() => setShowDemoModal(true)}
              className="btn-secondary full-width"
              style={{
                justifyContent: 'center',
                border: '1px solid var(--marigold-border)',
                color: 'var(--marigold)',
              }}
            >
              <Compass size={16} /> Explore a demo group
            </button>

            <p style={{ textAlign: 'center', marginTop: 'var(--sp-6)', fontSize: 'var(--text-sm)', color: 'var(--ink-muted)' }}>
              Don't have an account?{' '}
              <Link to="/register" style={{ color: 'var(--moss)', fontWeight: 600 }}>Create one</Link>
            </p>
          </div>
        </div>
      </div>

      {/* Demo modal */}
      {showDemoModal && (
        <div
          className="modal-overlay"
          onClick={() => { setShowDemoModal(false); setDemoError(''); }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-modal-title"
        >
          <div
            className="modal-content"
            onClick={e => e.stopPropagation()}
          >
            <h2
              id="demo-modal-title"
              style={{
                fontSize: 'var(--text-xl)',
                fontWeight: 700,
                marginBottom: 'var(--sp-2)',
                display: 'flex', alignItems: 'center', gap: 'var(--sp-2)',
                color: 'var(--marigold)',
                letterSpacing: '-0.02em',
              }}
            >
              <Compass size={20} /> Explore a Demo Group
            </h2>
            <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)', marginBottom: 'var(--sp-6)', lineHeight: 1.6 }}>
              Enter your name to launch a temporary workspace pre-seeded with friends, expenses, receipts, and chats.
            </p>

            <div
              style={{
                background: 'var(--marigold-dim)',
                border: '1px solid var(--marigold-border)',
                borderRadius: 'var(--r-md)',
                padding: '10px var(--sp-4)',
                fontSize: 'var(--text-xs)',
                color: 'var(--marigold)',
                fontWeight: 600,
                marginBottom: 'var(--sp-5)',
                letterSpacing: '0.01em',
              }}
            >
              ⚠ Demo workspace — data is seeded and not your real finances.
            </div>

            {demoError && <div className="error-message" role="alert">{demoError}</div>}

            <form onSubmit={handleStartDemo}>
              <div className="input-group">
                <label htmlFor="guest-name-input">Your name</label>
                <input
                  id="guest-name-input"
                  type="text"
                  value={demoName}
                  onChange={e => setDemoName(e.target.value)}
                  placeholder="e.g. Alex Traveller"
                  autoComplete="name"
                  required
                  autoFocus
                />
              </div>

              <div style={{ display: 'flex', gap: 'var(--sp-3)', marginTop: 'var(--sp-4)' }}>
                <button
                  type="button"
                  className="btn-secondary full-width"
                  onClick={() => { setShowDemoModal(false); setDemoError(''); }}
                  disabled={demoLoading}
                >
                  Cancel
                </button>
                <button
                  id="btn-start-demo"
                  type="submit"
                  className="btn-primary full-width"
                  disabled={demoLoading}
                  style={{ justifyContent: 'center' }}
                >
                  {demoLoading
                    ? <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Loading…</>
                    : 'Start Demo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

export default Login;
