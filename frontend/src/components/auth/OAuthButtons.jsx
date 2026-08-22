import { useState, useEffect, useContext, useRef } from 'react';
import { AuthContext } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';

export function OAuthButtons({ mode = 'login' }) {
  const { googleLogin } = useContext(AuthContext);
  const navigate = useNavigate();
  const googleBtnContainerRef = useRef(null);

  const [errorMsg, setErrorMsg] = useState('');
  const [showConfigModal, setShowConfigModal] = useState(false);

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

  const handleGoogleResponse = async (response) => {
    if (!response?.credential) return;
    setErrorMsg('');
    try {
      await googleLogin(response.credential);
      navigate('/');
    } catch (err) {
      console.error('Google login error:', err);
      setErrorMsg(err.response?.data?.message || err.message || 'Google authentication failed.');
    }
  };

  useEffect(() => {
    if (!googleClientId) return;

    const initAndRender = () => {
      if (window.google?.accounts?.id && googleBtnContainerRef.current) {
        try {
          window.google.accounts.id.initialize({
            client_id: googleClientId,
            callback: handleGoogleResponse,
            auto_select: false,
          });

          googleBtnContainerRef.current.innerHTML = '';
          window.google.accounts.id.renderButton(googleBtnContainerRef.current, {
            type: 'standard',
            theme: 'outline',
            size: 'large',
            text: mode === 'register' ? 'signup_with' : 'continue_with',
            shape: 'rectangular',
            logo_alignment: 'left',
            width: Math.min(googleBtnContainerRef.current.clientWidth || 360, 400),
          });
        } catch (err) {
          console.error('Failed to render Google button:', err);
        }
      }
    };

    if (!window.google?.accounts?.id) {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      script.onload = initAndRender;
      document.body.appendChild(script);
    } else {
      initAndRender();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [googleClientId, mode]);

  return (
    <div className="oauth-container" style={{ width: '100%', marginTop: 'var(--sp-4)', marginBottom: 'var(--sp-4)' }}>
      {errorMsg && (
        <div className="error-message" role="alert" style={{ marginBottom: 'var(--sp-3)', wordBreak: 'break-word' }}>
          {errorMsg}
        </div>
      )}

      {/* Google official button container */}
      {googleClientId ? (
        <div
          ref={googleBtnContainerRef}
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
            minHeight: 44,
          }}
        />
      ) : (
        <button
          type="button"
          onClick={() => setShowConfigModal(true)}
          className="btn-secondary full-width"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 'var(--sp-3)',
            padding: '11px 16px',
            fontSize: 'var(--text-sm)',
            fontWeight: 600,
            borderRadius: 'var(--r-md)',
            border: '1px solid var(--border-subtle)',
            background: 'var(--surface-elevated)',
            color: 'var(--ink)',
            cursor: 'pointer',
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" style={{ display: 'block' }}>
            <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.29v3.15C3.26 21.3 7.31 24 12 24z" />
            <path fill="#FBBC05" d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.29C.47 8.2.0 10.04.0 12s.47 3.8 1.29 5.42l3.99-3.15z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.58l3.99 3.15c.95-2.83 3.6-4.98 6.72-4.98z" />
          </svg>
          <span>{mode === 'register' ? 'Sign up with Google' : 'Continue with Google'}</span>
        </button>
      )}

      {/* Helper Modal for Unconfigured Credentials */}
      {showConfigModal && (
        <div
          className="modal-overlay"
          onClick={() => setShowConfigModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            style={{ maxWidth: 420 }}
          >
            <h3 style={{ fontSize: 'var(--text-lg)', fontWeight: 700, color: 'var(--ink)', marginBottom: 'var(--sp-2)', display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
              <AlertCircle size={20} color="var(--marigold)" />
              Google Client ID Missing
            </h3>
            <p style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-muted)', lineHeight: 1.6, marginBottom: 'var(--sp-4)' }}>
              To enable Google sign-in, add your Client ID to your environment variables:
            </p>
            <div style={{ background: 'var(--surface-elevated)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-md)', padding: 'var(--sp-3)', fontFamily: 'monospace', fontSize: 'var(--text-xs)', color: 'var(--moss)', wordBreak: 'break-all', marginBottom: 'var(--sp-5)' }}>
              VITE_GOOGLE_CLIENT_ID=your-google-client-id.apps.googleusercontent.com
            </div>
            <button type="button" className="btn-primary full-width" onClick={() => setShowConfigModal(false)} style={{ justifyContent: 'center' }}>
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
