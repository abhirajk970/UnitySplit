import { useState, useEffect, useContext, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import axios from 'axios';
import AppShell from '../components/AppShell';
import { AuthContext } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import {
  ArrowLeft, CheckCircle2, ArrowRight, Clock, Users,
  AlertTriangle, Plus, RefreshCw, Bookmark, Zap,
  X, Check, QrCode, ExternalLink, Download, FileText,
} from 'lucide-react';

// ── Helpers ───────────────────────────────────────────────────
const formatAmount = (minor, symbol = '₹') =>
  minor != null
    ? `${symbol}${(Math.abs(minor) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : '—';

const getInitials = (name = '') =>
  name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2) || '?';

// ── Status Badge ──────────────────────────────────────────────
const StatusBadge = ({ status }) => {
  const variants = {
    ACTIVE:    { color: 'var(--mint)',   bg: 'var(--mint-dim)',   border: 'var(--mint-border)' },
    STALE:     { color: 'var(--gold)',   bg: 'var(--gold-dim)',   border: 'var(--gold-border)' },
    ARCHIVED:  { color: 'var(--text-muted)', bg: 'rgba(107,114,128,0.12)', border: 'rgba(107,114,128,0.3)' },
    PROPOSED:  { color: 'var(--indigo)', bg: 'var(--indigo-dim)', border: 'var(--indigo-border)' },
    CONFIRMED: { color: 'var(--mint)',   bg: 'var(--mint-dim)',   border: 'var(--mint-border)' },
    REJECTED:  { color: 'var(--coral)',  bg: 'var(--coral-dim)',  border: 'var(--coral-border)' },
  };
  const v = variants[status] || variants.STALE;
  return (
    <span style={{
      color: v.color, background: v.bg, border: `1px solid ${v.border}`,
      borderRadius: 'var(--r-full)', padding: '2px 10px',
      fontSize: 'var(--text-xs)', fontWeight: 700,
      display: 'inline-flex', alignItems: 'center', gap: 4,
    }}>
      {status}
    </span>
  );
};

// ── Member Avatar ─────────────────────────────────────────────
const MemberAvatar = ({ member, size = 36 }) => {
  const initials = getInitials(member?.name);
  if (member?.avatar) {
    return (
      <img src={member.avatar} alt={member.name}
        style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--indigo-border)', flexShrink: 0 }} />
    );
  }
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: 'var(--indigo-dim)', color: 'var(--indigo)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontWeight: 700, fontSize: size * 0.33,
      border: '2px solid var(--indigo-border)', flexShrink: 0,
    }}>
      {initials}
    </div>
  );
};

// ── Propose Payment Modal ─────────────────────────────────────
const ProposePaymentModal = ({ edge, memberMap, groupId, onClose, onSuccess }) => {
  const [amount, setAmount] = useState((edge.amountMinor / 100).toFixed(2));
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [upiPayload, setUpiPayload] = useState(null);
  const [showQr, setShowQr] = useState(false);
  const to = memberMap[edge.to];

  // Fetch UPI Payload (Deep Link & QR) whenever amount changes
  useEffect(() => {
    if (!edge.to || !amount || parseFloat(amount) <= 0) return;
    const fetchUpiPayload = async () => {
      try {
        const res = await axios.get(`/api/payments/upi-payload?toUserId=${edge.to}&amount=${amount}&note=${encodeURIComponent(note || 'UnitySplit Settlement')}`);
        setUpiPayload(res.data);
      } catch (err) {
        console.error('Failed to fetch UPI payload:', err);
      }
    };
    fetchUpiPayload();
  }, [edge.to, amount, note]);

  const handleSubmit = async e => {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      await axios.post('/api/payments', {
        groupId,
        toUserId: edge.to,
        amount: parseFloat(amount),
        note: note || (upiPayload ? `Paid via UPI (${upiPayload.upiId})` : ''),
      });
      onSuccess();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to propose payment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content glass-panel" onClick={e => e.stopPropagation()} style={{ maxWidth: 440 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--sp-5)' }}>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)' }}>Propose Payment</h3>
          <button className="btn-ghost" onClick={onClose}><X size={18} /></button>
        </div>

        <div style={{
          display: 'flex', alignItems: 'center', gap: 'var(--sp-3)',
          padding: 'var(--sp-4)', background: 'var(--indigo-dim)',
          border: '1px solid var(--indigo-border)', borderRadius: 'var(--r-lg)',
          marginBottom: 'var(--sp-5)',
        }}>
          <MemberAvatar member={to} />
          <div>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 2, textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>
              Paying to
            </div>
            <div style={{ fontWeight: 700, color: 'var(--text-parchment)' }}>{to?.name || 'Unknown'}</div>
          </div>
          <div style={{ marginLeft: 'auto', textAlign: 'right' }}>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 2, textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 600 }}>
              Suggested
            </div>
            <div style={{ fontWeight: 800, color: 'var(--mint)', fontSize: 'var(--text-xl)' }}>
              {formatAmount(edge.amountMinor)}
            </div>
          </div>
        </div>

        {/* Free Native UPI Options */}
        {upiPayload && (
          <div style={{
            background: 'var(--surface-1)', border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--r-lg)', padding: 'var(--sp-4)', marginBottom: 'var(--sp-5)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--sp-3)' }}>
              <span style={{ fontSize: 'var(--text-xs)', fontWeight: 700, color: 'var(--indigo)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Instant UPI Payment
              </span>
              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>
                VPA: <code style={{ color: 'var(--mint)', fontWeight: 700 }}>{upiPayload.upiId}</code>
              </span>
            </div>

            <div style={{ display: 'flex', gap: 'var(--sp-2)' }}>
              <a
                href={upiPayload.upiUri}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary"
                style={{ flex: 1, justifyContent: 'center', fontSize: 'var(--text-xs)', color: 'var(--mint)', borderColor: 'var(--mint-border)' }}
              >
                <ExternalLink size={13} /> Pay via GPay / PhonePe
              </a>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setShowQr(v => !v)}
                style={{ fontSize: 'var(--text-xs)' }}
              >
                <QrCode size={13} /> {showQr ? 'Hide QR' : 'Scan QR'}
              </button>
            </div>

            {showQr && upiPayload.qrDataUrl && (
              <div style={{ textAlign: 'center', marginTop: 'var(--sp-4)', padding: 'var(--sp-3)', background: '#ffffff', borderRadius: 'var(--r-md)' }}>
                <img src={upiPayload.qrDataUrl} alt="UPI QR Code" style={{ width: 180, height: 180, display: 'block', margin: '0 auto' }} />
                <p style={{ color: '#0c0f1a', fontSize: '0.75rem', fontWeight: 700, marginTop: 4, margin: 0 }}>
                  Scan with GPay / PhonePe / Paytm / BHIM
                </p>
              </div>
            )}
          </div>
        )}

        {error && <div className="error-message" style={{ marginBottom: 'var(--sp-4)' }}>{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label htmlFor="propose-amount">Amount (₹)</label>
            <input
              id="propose-amount" type="number"
              value={amount} onChange={e => setAmount(e.target.value)}
              min="0.01" step="0.01" required
            />
          </div>
          <div className="input-group">
            <label htmlFor="propose-note">Note / Reference (optional)</label>
            <input
              id="propose-note" type="text"
              value={note} onChange={e => setNote(e.target.value)}
              placeholder="e.g. Sent via GPay ref #998123"
            />
          </div>

          <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginBottom: 'var(--sp-5)', lineHeight: 1.5 }}>
            This submits a payment proposal. {to?.name} will receive a notification to verify and confirm receipt.
          </p>

          <div style={{ display: 'flex', gap: 'var(--sp-3)' }}>
            <button type="button" className="btn-secondary full-width" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn-primary full-width" disabled={loading}>
              {loading ? 'Submitting…' : <><Zap size={16} /> Submit Proposal</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ── Settlement Room ───────────────────────────────────────────
const SettlementRoom = () => {
  const { id }     = useParams();
  const { user }   = useContext(AuthContext);
  const { socket } = useSocket();

  const [group, setGroup]           = useState(null);
  const [liveSettlement, setLiveSettlement] = useState([]);
  const [plans, setPlans]           = useState([]);
  const [payments, setPayments]     = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [creating, setCreating]     = useState(false);
  const [planName, setPlanName]     = useState('');
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [ledgerVersion, setLedgerVersion] = useState(null);
  const [proposeEdge, setProposeEdge] = useState(null);

  const fetchAll = useCallback(async () => {
    try {
      const [groupRes, settleRes, plansRes, paymentsRes] = await Promise.all([
        axios.get(`/api/groups/${id}`),
        axios.get(`/api/groups/${id}/settle`),
        axios.get(`/api/groups/${id}/settlement-plans`),
        axios.get(`/api/groups/${id}/payments`),
      ]);
      setGroup(groupRes.data.group);
      setLiveSettlement(settleRes.data.settlement || []);
      setLedgerVersion(settleRes.data.ledgerVersion);
      setPlans(plansRes.data.plans || []);
      setPayments(paymentsRes.data.payments || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load settlement data');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  useEffect(() => {
    if (!socket) return;
    socket.emit('join-group', id);
    const refresh = () => fetchAll();
    ['payment-confirmed','payment-rejected','expense-added','expense-deleted'].forEach(ev => socket.on(ev, refresh));
    return () => {
      socket.emit('leave-group', id);
      ['payment-confirmed','payment-rejected','expense-added','expense-deleted'].forEach(ev => socket.off(ev, refresh));
    };
  }, [socket, id, fetchAll]);

  const handleSavePlan = async e => {
    e.preventDefault();
    if (!planName.trim()) return;
    setCreating(true);
    try {
      await axios.post(`/api/groups/${id}/settlement-plans`, { name: planName.trim() });
      setPlanName(''); setShowSaveModal(false); fetchAll();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create plan');
    } finally {
      setCreating(false);
    }
  };

  const handleConfirmPayment = async paymentId => {
    try { await axios.put(`/api/payments/${paymentId}/confirm`); fetchAll(); }
    catch (err) { alert(err.response?.data?.message || 'Failed to confirm payment'); }
  };

  const handleRejectPayment = async paymentId => {
    try { await axios.put(`/api/payments/${paymentId}/reject`); fetchAll(); }
    catch (err) { alert(err.response?.data?.message || 'Failed to reject payment'); }
  };

  if (loading) return (
    <div className="loading-screen">
      <RefreshCw size={24} style={{ animation: 'spin 1s linear infinite', color: 'var(--indigo)' }} />
      Loading settlement room…
    </div>
  );
  if (error) return <div className="loading-screen" style={{ color: 'var(--coral)' }}>{error}</div>;

  const memberMap = {};
  group?.members.forEach(m => { memberMap[m._id] = m; });

  const myOwed = liveSettlement.filter(e => e.from === user._id);
  const othersOwe = liveSettlement.filter(e => e.to === user._id);
  const isAllSettled = liveSettlement.length === 0;

  const pendingPayments = payments.filter(p => p.status === 'PROPOSED');
  const completedPayments = payments.filter(p => p.status !== 'PROPOSED');

  const handleExportAudit = async (format) => {
    try {
      const res = await axios.get(`/api/groups/${id}/export?format=${format}`, {
        responseType: 'blob',
      });
      const contentType = res.headers['content-type'] || (format === 'csv' ? 'text/csv' : 'application/pdf');
      const blob = new Blob([res.data], { type: contentType });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const cleanName = (group?.name || 'Group').replace(/[^a-z0-9]/gi, '_');
      link.download = format === 'csv' ? `${cleanName}_Ledger.csv` : `${cleanName}_Financial_Audit.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
      alert(err.response?.data?.message || `Failed to export ${format.toUpperCase()} report`);
    }
  };

  return (
    <AppShell>
      <main className="main-content">

        {/* Header */}
        <div style={{ marginBottom: 'var(--sp-6)' }}>
          <Link to={`/group/${id}`} style={{
            display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-2)',
            color: 'var(--text-muted)', fontSize: 'var(--text-sm)',
            marginBottom: 'var(--sp-4)',
          }}>
            <ArrowLeft size={16} /> Back to Group
          </Link>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 'var(--sp-4)' }}>
            <div>
              <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-3xl)', color: 'var(--text-parchment)', display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' }}>
                <CheckCircle2 size={28} style={{ color: 'var(--mint)' }} />
                Settlement Room
              </h1>
              <p style={{ color: 'var(--text-muted)', fontSize: 'var(--text-sm)', marginTop: 'var(--sp-2)' }}>
                {group?.name} · Ledger v{ledgerVersion} ·{' '}
                <Users size={13} style={{ verticalAlign: 'middle' }} /> {group?.members.length} members
              </p>
            </div>

            <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
              <button className="btn-secondary" onClick={() => handleExportAudit('pdf')} title="Download PDF Audit Report">
                <FileText size={15} /> PDF Report
              </button>
              <button className="btn-secondary" onClick={() => handleExportAudit('csv')} title="Download CSV Audit Spreadsheet">
                <Download size={15} /> CSV Export
              </button>
              <button className="btn-secondary" onClick={fetchAll}>
                <RefreshCw size={15} /> Refresh
              </button>
              <button id="btn-save-plan" className="btn-primary" onClick={() => setShowSaveModal(true)}>
                <Bookmark size={15} /> Save Plan
              </button>
            </div>
          </div>
        </div>

        {/* Balance summary bar */}
        {!isAllSettled && (
          <div className="balance-weather" style={{ marginBottom: 'var(--sp-6)', padding: 'var(--sp-5)' }}>
            <div className="balance-weather-row">
              {myOwed.length > 0 && (
                <div className="balance-stat">
                  <span className="balance-stat-label">You owe total</span>
                  <span className="balance-stat-value" style={{ color: 'var(--coral)' }}>
                    {formatAmount(myOwed.reduce((s, e) => s + e.amountMinor, 0))}
                  </span>
                </div>
              )}
              {othersOwe.length > 0 && (
                <div className="balance-stat">
                  <span className="balance-stat-label">Owed to you total</span>
                  <span className="balance-stat-value" style={{ color: 'var(--mint)' }}>
                    {formatAmount(othersOwe.reduce((s, e) => s + e.amountMinor, 0))}
                  </span>
                </div>
              )}
              <div className="balance-stat">
                <span className="balance-stat-label">Transfers needed</span>
                <span className="balance-stat-value" style={{ color: 'var(--text-secondary)' }}>
                  {liveSettlement.length}
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="dashboard-grid">
          {/* Left: Live settlement + pending payments */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-5)' }}>

            {/* Live Settlement Plan Canvas */}
            <div className="glass-panel" style={{ padding: 'var(--sp-5)' }}>
              <div className="section-title">
                <Zap size={16} style={{ color: 'var(--gold)' }} />
                Live Debt Summary
              </div>

              {isAllSettled ? (
                <div style={{ textAlign: 'center', padding: 'var(--sp-10) 0' }}>
                  <CheckCircle2 size={48} style={{ color: 'var(--mint)', margin: '0 auto var(--sp-4)', display: 'block', opacity: 0.8 }} />
                  <h3 style={{ color: 'var(--text-parchment)', marginBottom: 'var(--sp-2)' }}>All settled up!</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: 'var(--text-sm)' }}>
                    No outstanding balances in {group?.name}.
                  </p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
                  {liveSettlement.map((edge, i) => {
                    const from = memberMap[edge.from];
                    const to   = memberMap[edge.to];
                    const fromName = from?._id === user._id ? 'You' : from?.name || edge.from.slice(-4);
                    const toName   = to?._id   === user._id ? 'You' : to?.name   || edge.to.slice(-4);
                    const isMine   = edge.from === user._id;

                    return (
                      <div key={i} style={{
                        padding: 'var(--sp-4)',
                        borderRadius: 'var(--r-lg)',
                        border: `1px solid ${isMine ? 'var(--indigo-border)' : 'var(--border-subtle)'}`,
                        background: isMine ? 'var(--indigo-dim)' : 'var(--surface-1)',
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: isMine ? 'var(--sp-3)' : 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' }}>
                            <MemberAvatar member={from} size={32} />
                            <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>{fromName}</span>
                            <ArrowRight size={16} style={{ color: 'var(--indigo)' }} />
                            <MemberAvatar member={to} size={32} />
                            <span style={{ fontWeight: 600, fontSize: 'var(--text-sm)' }}>{toName}</span>
                          </div>
                          <span style={{ fontWeight: 800, fontSize: 'var(--text-xl)', color: isMine ? 'var(--coral)' : 'var(--mint)', fontVariantNumeric: 'tabular-nums' }}>
                            {formatAmount(edge.amountMinor)}
                          </span>
                        </div>

                        {isMine && (
                          <button
                            className="btn-primary"
                            onClick={() => setProposeEdge(edge)}
                            style={{ fontSize: 'var(--text-xs)', padding: '6px 14px' }}
                          >
                            <Plus size={13} /> Propose Payment
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Pending Payment Proposals */}
            {pendingPayments.length > 0 && (
              <div className="glass-panel" style={{ padding: 'var(--sp-5)', marginBottom: 'var(--sp-6)' }}>
                <div className="section-title">
                  <Clock size={16} style={{ color: 'var(--gold)' }} />
                  Pending Payment Proposals ({pendingPayments.length})
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
                  {pendingPayments.map(p => {
                    const fromName = p.fromUserId?._id === user._id ? 'You' : p.fromUserId?.name;
                    const toName   = p.toUserId?._id   === user._id ? 'You' : p.toUserId?.name;
                    const canAct   = p.toUserId?._id === user._id;

                    return (
                      <div key={p._id} style={{
                        padding: 'var(--sp-4)', borderRadius: 'var(--r-lg)',
                        background: 'var(--surface-1)', border: '1px solid var(--border-subtle)',
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 'var(--sp-2)' }}>
                          <div>
                            <p style={{ fontWeight: 600, marginBottom: 4, fontSize: 'var(--text-sm)' }}>
                              {fromName} → {toName}
                            </p>
                            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)' }}>{p.note || 'No note'}</p>
                          </div>
                          <div style={{ textAlign: 'right' }}>
                            <p style={{ fontWeight: 800, color: 'var(--mint)', fontVariantNumeric: 'tabular-nums', marginBottom: 4 }}>
                              {formatAmount(p.amountMinor)}
                            </p>
                            <StatusBadge status={p.status} />
                          </div>
                        </div>

                        {canAct && (
                          <div style={{ display: 'flex', gap: 'var(--sp-2)', marginTop: 'var(--sp-3)' }}>
                            <button
                              className="btn-success"
                              style={{ flex: 1, justifyContent: 'center', fontSize: 'var(--text-xs)' }}
                              onClick={() => handleConfirmPayment(p._id)}
                            >
                              <Check size={13} /> Confirm Received
                            </button>
                            <button
                              className="btn-danger"
                              style={{ flex: 1, justifyContent: 'center', fontSize: 'var(--text-xs)' }}
                              onClick={() => handleRejectPayment(p._id)}
                            >
                              <X size={13} /> Reject
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Confirmed Payment History */}
            <div className="glass-panel" style={{ padding: 'var(--sp-5)' }}>
              <div className="section-title">
                <CheckCircle2 size={16} style={{ color: 'var(--mint)' }} />
                Confirmed Payments History ({completedPayments.length})
              </div>

              {completedPayments.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 'var(--sp-6) 0', color: 'var(--text-muted)', fontSize: 'var(--text-sm)' }}>
                  No confirmed payments recorded yet.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
                  {completedPayments.map(p => {
                    const fromName = p.fromUserId?._id === user._id ? 'You' : p.fromUserId?.name;
                    const toName   = p.toUserId?._id   === user._id ? 'You' : p.toUserId?.name;

                    return (
                      <div key={p._id} style={{
                        padding: 'var(--sp-3) var(--sp-4)', borderRadius: 'var(--r-lg)',
                        background: 'var(--surface-1)', border: '1px solid var(--border-subtle)',
                        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                      }}>
                        <div>
                          <p style={{ fontWeight: 700, fontSize: 'var(--text-sm)', color: 'var(--text-parchment)' }}>
                            {fromName} paid {toName}
                          </p>
                          <p style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: 2 }}>
                            {p.note ? `${p.note} · ` : ''}{new Date(p.confirmedAt || p.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                          </p>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <p style={{ fontWeight: 800, color: 'var(--mint)', fontVariantNumeric: 'tabular-nums', marginBottom: 2 }}>
                            {formatAmount(p.amountMinor)}
                          </p>
                          <StatusBadge status={p.status} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right: Saved Plans */}
          <div>
            <div className="glass-panel" style={{ padding: 'var(--sp-5)', position: 'sticky', top: 24 }}>
              <div className="section-title">
                <Bookmark size={16} style={{ color: 'var(--violet)' }} />
                Saved Plans
              </div>

              {plans.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 'var(--sp-8) 0' }}>
                  <Bookmark size={36} style={{ color: 'var(--text-muted)', opacity: 0.3, margin: '0 auto var(--sp-3)', display: 'block' }} />
                  <p style={{ color: 'var(--text-muted)', fontSize: 'var(--text-sm)', lineHeight: 1.6 }}>
                    No plans saved yet. Save the current state to lock it as a named snapshot.
                  </p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)' }}>
                  {plans.map(plan => (
                    <div key={plan._id} style={{
                      padding: 'var(--sp-4)', borderRadius: 'var(--r-lg)',
                      background: 'var(--surface-1)', border: '1px solid var(--border-subtle)',
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 'var(--sp-2)' }}>
                        <div>
                          <p style={{ fontWeight: 700, marginBottom: 4 }}>{plan.name}</p>
                          <p style={{ color: 'var(--text-muted)', fontSize: 'var(--text-xs)' }}>
                            Ledger v{plan.ledgerVersion} · {plan.edges?.length || 0} transfers
                          </p>
                        </div>
                        <StatusBadge status={plan.status} />
                      </div>

                      {plan.status === 'STALE' && (
                        <div style={{
                          display: 'flex', alignItems: 'center', gap: 'var(--sp-2)',
                          fontSize: 'var(--text-xs)', color: 'var(--gold)',
                          padding: 'var(--sp-2) var(--sp-3)',
                          background: 'var(--gold-dim)', borderRadius: 'var(--r-sm)',
                          border: '1px solid var(--gold-border)',
                          marginTop: 'var(--sp-2)',
                        }}>
                          <AlertTriangle size={12} />
                          New activity — this plan may be outdated
                        </div>
                      )}

                      <p style={{ color: 'var(--text-muted)', fontSize: 'var(--text-xs)', marginTop: 'var(--sp-2)' }}>
                        By {plan.createdBy?.name} · {new Date(plan.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <button
                className="btn-secondary full-width"
                style={{ marginTop: 'var(--sp-4)', justifyContent: 'center' }}
                onClick={() => setShowSaveModal(true)}
              >
                <Bookmark size={15} /> Save current snapshot
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Save Plan Modal */}
      {showSaveModal && (
        <div className="modal-overlay" onClick={() => setShowSaveModal(false)}>
          <div className="modal-content glass-panel" onClick={e => e.stopPropagation()}>
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', marginBottom: 'var(--sp-2)' }}>
              Save Settlement Snapshot
            </h3>
            <p style={{ color: 'var(--text-muted)', marginBottom: 'var(--sp-6)', fontSize: 'var(--text-sm)', lineHeight: 1.6 }}>
              Creates a named, versioned snapshot of the current debt state. Plans become{' '}
              <span style={{ color: 'var(--gold)', fontWeight: 600 }}>STALE</span> if new expenses are added.
            </p>
            <form onSubmit={handleSavePlan}>
              <div className="input-group">
                <label htmlFor="plan-name">Plan Name</label>
                <input
                  id="plan-name" type="text"
                  value={planName} onChange={e => setPlanName(e.target.value)}
                  placeholder={`${group?.name} — Final Plan`}
                  required autoFocus
                />
              </div>
              <div style={{ display: 'flex', gap: 'var(--sp-3)', marginTop: 'var(--sp-4)' }}>
                <button type="button" className="btn-secondary full-width" onClick={() => setShowSaveModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary full-width" disabled={creating}>
                  {creating ? 'Saving…' : <><Bookmark size={16} /> Save Plan</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Propose Payment Modal */}
      {proposeEdge && (
        <ProposePaymentModal
          edge={proposeEdge}
          memberMap={memberMap}
          groupId={id}
          onClose={() => setProposeEdge(null)}
          onSuccess={fetchAll}
        />
      )}

      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </AppShell>
  );
};

export default SettlementRoom;
