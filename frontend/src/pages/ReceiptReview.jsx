import { useState, useEffect, useContext, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import AppShell from '../components/AppShell';
import { AuthContext } from '../context/AuthContext';
import {
  ArrowLeft, CheckCircle2, AlertTriangle, RefreshCw,
  Receipt, Users, Loader2, Edit3, Check, X,
  ChevronRight, Sparkles,
} from 'lucide-react';

// ── Helpers ───────────────────────────────────────────────────
const formatAmount = (minor, symbol = '₹') =>
  minor != null
    ? `${symbol}${(minor / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : '—';

const getInitials = (name = '') =>
  name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2) || '?';

// ── Confidence Badge ──────────────────────────────────────────
const ConfidenceBadge = ({ level }) => {
  const map = {
    HIGH:   { cls: 'confidence-high',   label: '✓ Ready to review' },
    MEDIUM: { cls: 'confidence-medium', label: '⚠ Needs a quick check' },
    LOW:    { cls: 'confidence-low',    label: '✗ Couldn\'t read enough' },
  };
  const c = map[level] || map.LOW;
  return <span className={`confidence-badge ${c.cls}`}>{c.label}</span>;
};

// ── Field Row ─────────────────────────────────────────────────
const FieldRow = ({ label, value, highlight }) => (
  <div style={{
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: 'var(--sp-3) var(--sp-4)',
    background: highlight ? 'var(--indigo-dim)' : 'var(--surface-2)',
    borderRadius: 'var(--r-md)',
    border: highlight ? '1px solid var(--indigo-border)' : '1px solid var(--border-subtle)',
  }}>
    <span style={{ fontSize: 'var(--text-sm)', color: 'var(--text-muted)', fontWeight: 500 }}>{label}</span>
    <span style={{ fontWeight: 600, color: highlight ? 'var(--indigo)' : 'var(--text-parchment)' }}>{value}</span>
  </div>
);

// ── Receipt Review ────────────────────────────────────────────
const ReceiptReview = () => {
  const { id }   = useParams();
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  const [receipt, setReceipt]               = useState(null);
  const [loading, setLoading]               = useState(true);
  const [polling, setPolling]               = useState(false);
  const [error, setError]                   = useState('');
  const [submitError, setSubmitError]       = useState('');
  const [submitting, setSubmitting]         = useState(false);

  const [splitMode, setSplitMode]           = useState('ONE_EXPENSE');
  const [confirmedTotal, setConfirmedTotal] = useState('');
  const [description, setDescription]       = useState('');
  const [participants, setParticipants]     = useState([]);
  const [groupMembers, setGroupMembers]     = useState([]);
  const [itemAssignments, setItemAssignments] = useState({});
  const [editingTotal, setEditingTotal]     = useState(false);

  const fetchReceipt = useCallback(async () => {
    try {
      const res = await axios.get(`/api/receipts/${id}`);
      const r = res.data.receiptImport;
      setReceipt(r);

      if (r.status === 'REVIEW') {
        setConfirmedTotal(r.totalMinor != null ? (r.totalMinor / 100).toFixed(2) : '');
        setDescription(r.merchant || '');
        const groupRes = await axios.get(`/api/groups/${r.groupId}`);
        const members  = groupRes.data.group?.members || [];
        setGroupMembers(members);
        setParticipants(members.map(m => m._id));
        if (r.items?.length) {
          const init = {};
          r.items.forEach((_, idx) => { init[idx] = new Set(members.map(m => m._id)); });
          setItemAssignments(init);
        }
        setPolling(false);
      } else if (r.status === 'PROCESSING') {
        setPolling(true);
      }
      setLoading(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load receipt import');
      setLoading(false);
      setPolling(false);
    }
  }, [id]);

  useEffect(() => { fetchReceipt(); }, [fetchReceipt]);
  useEffect(() => {
    if (!polling) return;
    const interval = setInterval(fetchReceipt, 3000);
    return () => clearInterval(interval);
  }, [polling, fetchReceipt]);

  const toggleParticipant = userId => {
    setParticipants(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const toggleItemMember = (itemIdx, userId) => {
    setItemAssignments(prev => {
      const set = new Set(prev[itemIdx] || []);
      set.has(userId) ? set.delete(userId) : set.add(userId);
      return { ...prev, [itemIdx]: set };
    });
  };

  const handleConfirm = async () => {
    setSubmitError(''); setSubmitting(true);
    try {
      const totalMinor = Math.round(parseFloat(confirmedTotal) * 100);
      if (!totalMinor || totalMinor < 1) throw new Error('Please enter a valid total amount');

      const corrections = {};
      if (receipt.totalMinor !== totalMinor) corrections.total = true;
      if (description !== receipt.merchant) corrections.merchant = true;

      const body = { splitMode, description, totalMinor, corrections };

      if (splitMode === 'ONE_EXPENSE') {
        if (participants.length === 0) throw new Error('Select at least one participant');
        body.participants = participants;
      } else {
        body.items = (receipt.items || []).map((item, idx) => ({
          description: item.description,
          amountMinor: item.amountMinor,
          assignedTo: [...(itemAssignments[idx] || [])],
        })).filter(item => item.assignedTo.length > 0);
        if (body.items.length === 0) throw new Error('Assign at least one item to participants');
      }

      await axios.post(`/api/receipts/${id}/confirm`, body);
      navigate(`/group/${receipt.groupId}`);
    } catch (err) {
      setSubmitError(err.response?.data?.message || err.message || 'Failed to confirm receipt');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Loading states ────────────────────────────────────────
  if (loading) return (
    <AppShell>
      <main className="main-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div style={{ textAlign: 'center' }}>
          <Loader2 size={48} style={{ animation: 'spin 1s linear infinite', color: 'var(--indigo)', margin: '0 auto var(--sp-4)', display: 'block' }} />
          <p style={{ color: 'var(--text-muted)' }}>Loading receipt…</p>
        </div>
      </main>
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </AppShell>
  );

  if (error) return (
    <AppShell>
      <main className="main-content">
        <div className="error-message">{error}</div>
      </main>
    </AppShell>
  );

  if (receipt?.status === 'PROCESSING') return (
    <AppShell>
      <main className="main-content" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div className="glass-panel" style={{ padding: 'var(--sp-12)', textAlign: 'center', maxWidth: 420 }}>
          <div style={{
            width: 72, height: 72, borderRadius: '50%',
            background: 'var(--indigo-dim)', border: '1px solid var(--indigo-border)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            margin: '0 auto var(--sp-5)',
          }}>
            <RefreshCw size={32} style={{ animation: 'spin 2s linear infinite', color: 'var(--indigo)' }} />
          </div>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', marginBottom: 'var(--sp-3)' }}>
            Processing Receipt
          </h2>
          <p style={{ color: 'var(--text-muted)', lineHeight: 1.6 }}>
            Our OCR engine is reading your receipt. This usually takes 5–15 seconds.
          </p>
          <div style={{ marginTop: 'var(--sp-6)', display: 'flex', gap: 8, justifyContent: 'center' }}>
            {[...Array(3)].map((_, i) => (
              <div key={i} style={{
                width: 8, height: 8, borderRadius: '50%', background: 'var(--indigo)',
                animation: 'pulse 1.4s ease-in-out infinite',
                animationDelay: `${i * 0.3}s`,
                opacity: 0.6,
              }} />
            ))}
          </div>
        </div>
      </main>
      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes pulse { 0%, 100% { opacity: 0.3; transform: scale(1); } 50% { opacity: 1; transform: scale(1.3); } }
      `}</style>
    </AppShell>
  );

  if (receipt?.status === 'FAILED') return (
    <AppShell>
      <main className="main-content">
        <div className="glass-panel" style={{ padding: 'var(--sp-10)', maxWidth: 500, margin: 'var(--sp-8) auto', textAlign: 'center' }}>
          <AlertTriangle size={48} style={{ color: 'var(--coral)', marginBottom: 'var(--sp-4)' }} />
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', marginBottom: 'var(--sp-3)' }}>
            OCR Processing Failed
          </h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 'var(--sp-6)', lineHeight: 1.6 }}>
            {receipt.errorMessage || 'An error occurred during receipt processing.'}
          </p>
          <button className="btn-secondary" onClick={() => navigate(-1)}>
            <ArrowLeft size={16} /> Go Back
          </button>
        </div>
      </main>
    </AppShell>
  );

  if (receipt?.status === 'CONFIRMED') return (
    <AppShell>
      <main className="main-content">
        <div className="glass-panel" style={{ padding: 'var(--sp-10)', maxWidth: 500, margin: 'var(--sp-8) auto', textAlign: 'center' }}>
          <CheckCircle2 size={48} style={{ color: 'var(--mint)', marginBottom: 'var(--sp-4)', display: 'block', margin: '0 auto var(--sp-4)' }} />
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', marginBottom: 'var(--sp-3)' }}>
            Already Confirmed
          </h2>
          <p style={{ color: 'var(--text-muted)', marginBottom: 'var(--sp-6)' }}>
            This receipt has already been converted to expenses.
          </p>
          <button className="btn-primary" onClick={() => navigate(`/group/${receipt.groupId}`)}>
            View Group →
          </button>
        </div>
      </main>
    </AppShell>
  );

  // ── Main REVIEW state ─────────────────────────────────────
  const perPersonAmount = confirmedTotal && participants.length > 0 && splitMode === 'ONE_EXPENSE'
    ? formatAmount(Math.round(parseFloat(confirmedTotal) * 100 / participants.length))
    : null;

  return (
    <AppShell>
      <main className="main-content">
        {/* Header */}
        <div style={{ marginBottom: 'var(--sp-6)' }}>
          <button
            className="btn-ghost"
            onClick={() => navigate(-1)}
            style={{ marginBottom: 'var(--sp-4)', padding: 'var(--sp-1) 0' }}
          >
            <ArrowLeft size={16} /> Back
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
            <div style={{
              width: 48, height: 48, borderRadius: 'var(--r-lg)',
              background: 'var(--gold-dim)', border: '1px solid var(--gold-border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Receipt size={24} style={{ color: 'var(--gold)' }} />
            </div>
            <div>
              <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-2xl)', color: 'var(--text-parchment)' }}>
                Receipt Workbench
              </h1>
              <p style={{ color: 'var(--text-muted)', fontSize: 'var(--text-sm)' }}>
                Verify the extracted data before creating expenses.
              </p>
            </div>
            {receipt.confidence && (
              <div style={{ marginLeft: 'auto' }}>
                <ConfidenceBadge level={receipt.confidence} />
              </div>
            )}
          </div>
        </div>

        {/* Split canvas: left = extracted data, right = split config */}
        <div className="receipt-workbench">
          {/* Left: Extracted Data */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-4)' }}>

            {/* Warnings */}
            {receipt.extractionWarnings?.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
                {receipt.extractionWarnings.map((w, i) => (
                  <div key={i} style={{
                    display: 'flex', gap: 'var(--sp-3)', alignItems: 'flex-start',
                    padding: 'var(--sp-3) var(--sp-4)',
                    background: 'var(--gold-dim)', border: '1px solid var(--gold-border)',
                    borderRadius: 'var(--r-md)',
                  }}>
                    <AlertTriangle size={16} style={{ color: 'var(--gold)', flexShrink: 0, marginTop: 2 }} />
                    <p style={{ color: 'var(--gold)', fontSize: 'var(--text-sm)', margin: 0 }}>{w}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Extracted fields */}
            <div className="glass-panel" style={{ padding: 'var(--sp-5)' }}>
              <div className="section-title" style={{ marginBottom: 'var(--sp-4)' }}>
                <Sparkles size={16} style={{ color: 'var(--gold)' }} />
                Extracted Data
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
                <FieldRow label="Merchant" value={receipt.merchant || '—'} />
                <FieldRow
                  label="Date"
                  value={receipt.receiptDate
                    ? new Date(receipt.receiptDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
                    : '—'}
                />
                {receipt.subtotalMinor != null && (
                  <FieldRow label="Subtotal" value={formatAmount(receipt.subtotalMinor)} />
                )}
                {receipt.taxMinor != null && (
                  <FieldRow label="Tax / GST" value={formatAmount(receipt.taxMinor)} />
                )}
                {receipt.discountMinor != null && (
                  <FieldRow label="Discount" value={`-${formatAmount(receipt.discountMinor)}`} />
                )}

                {/* Total — editable */}
                <div style={{
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  padding: 'var(--sp-4)',
                  background: 'var(--indigo-dim)', border: '1px solid var(--indigo-border)',
                  borderRadius: 'var(--r-lg)',
                }}>
                  <div>
                    <div style={{ fontWeight: 700, color: 'var(--indigo)', fontSize: 'var(--text-sm)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                      Total
                    </div>
                    <div style={{ marginTop: 4 }}>
                      <ConfidenceBadge level={receipt.confidence} />
                    </div>
                  </div>
                  {editingTotal ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
                      <input
                        type="number" value={confirmedTotal}
                        onChange={e => setConfirmedTotal(e.target.value)}
                        step="0.01" min="0.01"
                        style={{
                          width: 120, textAlign: 'right', padding: 'var(--sp-2) var(--sp-3)',
                          borderRadius: 'var(--r-md)',
                          background: 'rgba(10,14,28,0.8)', border: '1px solid var(--indigo)',
                          color: 'var(--text-main)', fontSize: 'var(--text-lg)',
                          fontVariantNumeric: 'tabular-nums', fontFamily: 'var(--font-ui)', outline: 'none',
                        }}
                      />
                      <button onClick={() => setEditingTotal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--mint)' }}>
                        <Check size={20} />
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
                      <span style={{ fontSize: 'var(--text-2xl)', fontWeight: 800, color: 'var(--mint)', fontVariantNumeric: 'tabular-nums' }}>
                        {confirmedTotal ? `₹${parseFloat(confirmedTotal).toFixed(2)}` : '—'}
                      </span>
                      <button onClick={() => setEditingTotal(true)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                        <Edit3 size={16} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Line items */}
            {receipt.items?.length > 0 && (
              <div className="glass-panel" style={{ padding: 'var(--sp-5)' }}>
                <div className="section-title" style={{ marginBottom: 'var(--sp-4)' }}>
                  Line Items
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
                  {receipt.items.map((item, idx) => (
                    <div key={idx} style={{
                      padding: 'var(--sp-3) var(--sp-4)',
                      background: 'var(--surface-1)',
                      borderRadius: 'var(--r-md)',
                      border: '1px solid var(--border-subtle)',
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: splitMode === 'ITEM_SPLIT' ? 'var(--sp-3)' : 0 }}>
                        <span style={{ fontWeight: 500 }}>{item.description}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
                          <ConfidenceBadge level={item.confidence} />
                          <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                            {formatAmount(item.amountMinor)}
                          </span>
                        </div>
                      </div>

                      {splitMode === 'ITEM_SPLIT' && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--sp-2)' }}>
                          {groupMembers.map(m => {
                            const assigned = itemAssignments[idx]?.has(m._id);
                            return (
                              <button
                                key={m._id}
                                onClick={() => toggleItemMember(idx, m._id)}
                                style={{
                                  padding: '4px 12px', borderRadius: 'var(--r-full)',
                                  border: `1px solid ${assigned ? 'var(--indigo)' : 'var(--border-light)'}`,
                                  background: assigned ? 'var(--indigo-dim)' : 'transparent',
                                  color: assigned ? 'var(--indigo)' : 'var(--text-muted)',
                                  cursor: 'pointer', fontSize: 'var(--text-xs)', fontWeight: 600,
                                  display: 'flex', alignItems: 'center', gap: 4,
                                  transition: 'all var(--duration-fast)',
                                }}
                              >
                                {assigned && <Check size={11} />}
                                {m._id === user._id ? 'You' : m.name}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right: Split configuration (sticky) */}
          <div>
            <div className="glass-panel" style={{ padding: 'var(--sp-5)', position: 'sticky', top: 24 }}>
              <div className="section-title" style={{ marginBottom: 'var(--sp-5)' }}>
                Confirm &amp; Split
              </div>

              {/* Description */}
              <div className="input-group">
                <label htmlFor="receipt-desc">Expense Description</label>
                <input
                  id="receipt-desc" type="text"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="e.g. Dinner at Barbeque Nation"
                />
              </div>

              {/* Split Mode */}
              <div style={{ marginBottom: 'var(--sp-5)' }}>
                <label style={{ display: 'block', marginBottom: 'var(--sp-3)', color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                  How do you want to split?
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-2)' }}>
                  {[
                    { value: 'ONE_EXPENSE', label: 'Quick split', desc: 'One total expense', icon: '💰' },
                    { value: 'ITEM_SPLIT',  label: 'By item',    desc: 'Assign each item', icon: '🍕' },
                  ].map(mode => (
                    <button
                      key={mode.value}
                      onClick={() => setSplitMode(mode.value)}
                      style={{
                        padding: 'var(--sp-4)', borderRadius: 'var(--r-lg)',
                        border: `2px solid ${splitMode === mode.value ? 'var(--indigo)' : 'var(--border-subtle)'}`,
                        background: splitMode === mode.value ? 'var(--indigo-dim)' : 'transparent',
                        cursor: 'pointer', textAlign: 'center',
                        transition: 'all var(--duration-fast)',
                      }}
                    >
                      <div style={{ fontSize: '1.5rem', marginBottom: 4 }}>{mode.icon}</div>
                      <div style={{ fontWeight: 700, fontSize: 'var(--text-sm)', color: splitMode === mode.value ? 'var(--indigo)' : 'var(--text-secondary)' }}>
                        {mode.label}
                      </div>
                      <div style={{ fontSize: 'var(--text-xs)', color: 'var(--text-muted)', marginTop: 2 }}>
                        {mode.desc}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Participants (ONE_EXPENSE) */}
              {splitMode === 'ONE_EXPENSE' && (
                <div style={{ marginBottom: 'var(--sp-5)' }}>
                  <label style={{ display: 'block', marginBottom: 'var(--sp-3)', color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                    <Users size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                    Split between
                  </label>
                  <div style={{
                    maxHeight: 180, overflowY: 'auto',
                    background: 'rgba(10,14,28,0.4)', borderRadius: 'var(--r-md)',
                    padding: 'var(--sp-2)', border: '1px solid var(--border-subtle)',
                  }}>
                    {groupMembers.map(m => {
                      const checked = participants.includes(m._id);
                      return (
                        <div
                          key={m._id}
                          onClick={() => toggleParticipant(m._id)}
                          style={{
                            display: 'flex', alignItems: 'center', gap: 'var(--sp-3)',
                            padding: 'var(--sp-2) var(--sp-3)', cursor: 'pointer',
                            borderRadius: 'var(--r-sm)', transition: 'background var(--duration-fast)',
                          }}
                        >
                          <div style={{
                            width: 18, height: 18, borderRadius: 4,
                            border: `2px solid ${checked ? 'var(--indigo)' : 'var(--border-light)'}`,
                            background: checked ? 'var(--indigo)' : 'transparent',
                            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
                          }}>
                            {checked && <Check size={11} color="white" />}
                          </div>
                          <span style={{ fontSize: 'var(--text-sm)' }}>
                            {m._id === user._id ? 'You' : m.name}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Per-person summary */}
              {perPersonAmount && (
                <div style={{
                  padding: 'var(--sp-3) var(--sp-4)',
                  background: 'var(--mint-dim)', border: '1px solid var(--mint-border)',
                  borderRadius: 'var(--r-md)', marginBottom: 'var(--sp-5)',
                  textAlign: 'center',
                }}>
                  <p style={{ color: 'var(--mint)', fontSize: 'var(--text-sm)', fontWeight: 600 }}>
                    Each person pays ~{perPersonAmount}
                  </p>
                  <p style={{ color: 'var(--text-muted)', fontSize: 'var(--text-xs)', marginTop: 2 }}>
                    Split equally among {participants.length} people
                  </p>
                </div>
              )}

              {submitError && (
                <div className="error-message" style={{ marginBottom: 'var(--sp-4)' }}>{submitError}</div>
              )}

              <button
                id="btn-confirm-receipt"
                className="btn-primary full-width"
                onClick={handleConfirm}
                disabled={submitting}
                style={{ justifyContent: 'center', marginBottom: 'var(--sp-2)' }}
              >
                {submitting
                  ? <><Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Creating Expenses…</>
                  : <><CheckCircle2 size={16} /> Confirm &amp; Create Expense</>}
              </button>

              <button
                className="btn-secondary full-width"
                onClick={() => navigate(-1)}
                style={{ justifyContent: 'center' }}
              >
                <X size={16} /> Cancel
              </button>
            </div>
          </div>
        </div>
      </main>
      <style>{`@keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
    </AppShell>
  );
};

export default ReceiptReview;
