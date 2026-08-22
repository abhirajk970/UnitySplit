import { useState, useEffect, useContext, useCallback, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import AppShell from '../components/AppShell';
import { AuthContext } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import {
  ArrowLeft, Plus, Users, ArrowRight, CheckCircle2, Copy, Check,
  Upload, Loader2, MessageCircle, Send, Smile, X,
  TrendingUp, TrendingDown, Receipt, Calendar,
  ShoppingCart, CreditCard, Zap, Sparkles, Scale, ShieldCheck,
  Home, Compass, Repeat, Edit3, Settings, AlertCircle, RefreshCw, FileText,
} from 'lucide-react';
import StickerPicker from '../components/StickerPicker';
import GroupArtifactsModal from '../components/GroupArtifactsModal';
import ExpenseDetailModal from '../components/ExpenseDetailModal';

// ── Helpers ───────────────────────────────────────────────────
const formatAmount = (minorUnits, symbol = '₹') => {
  if (minorUnits == null) return `${symbol}0.00`;
  return `${symbol}${(Math.abs(minorUnits) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  })}`;
};

const getInitials = (name = '') =>
  name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2) || '?';

const formatDate = (date) => {
  const d = new Date(date);
  const now = new Date();
  const diff = Math.floor((now - d) / 86400000);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return d.toLocaleDateString('en-IN', { weekday: 'long' });
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const getCategoryEmoji = (desc = '') => {
  const d = desc.toLowerCase();
  if (d.match(/food|dinner|lunch|breakfast|eat|cafe|restaurant|pizza|burger|coffee/)) return '🍽';
  if (d.match(/taxi|uber|ola|cab|auto|metro|bus|transport|travel|flight/)) return '🚗';
  if (d.match(/hotel|stay|airbnb|room|accommodation/)) return '🏨';
  if (d.match(/shop|market|grocery|mall|clothes|apparel/)) return '🛍';
  if (d.match(/movie|cinema|concert|show|event|ticket/)) return '🎬';
  if (d.match(/party|celebration|birthday|fun/)) return '🎉';
  if (d.match(/beach|pool|swim|water/)) return '🏖';
  if (d.match(/trek|hike|mountain|camp|adventure/)) return '🏔';
  if (d.match(/bar|beer|drink|alcohol|pub/)) return '🍺';
  if (d.match(/rent|apartment|flat|house/)) return '🏠';
  if (d.match(/wifi|internet|airtel|broadband|electricity|power|maid|cook|water/)) return '⚡';
  return '💳';
};

// ── Member Avatar ─────────────────────────────────────────────
const MemberAvatar = ({ member, size = 28 }) => {
  const initials = getInitials(member.name);
  if (member.avatar) {
    return (
      <img
        src={member.avatar} alt={member.name} title={member.name}
        style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--border-subtle)' }}
      />
    );
  }
  return (
    <div title={member.name} style={{
      width: size, height: size, borderRadius: '50%',
      background: 'var(--moss-dim)', color: 'var(--moss)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.35, fontWeight: 700,
      border: '1px solid var(--moss-border)', flexShrink: 0,
    }}>
      {initials}
    </div>
  );
};

// ── Activity Card ─────────────────────────────────────────────
const ActivityCard = ({ transaction, user, members, onClick }) => {
  const emoji = getCategoryEmoji(transaction.description);
  const paidByMe = transaction.paidBy?._id === user._id;
  const myShare = transaction.splits?.find(s => s.user?._id === user._id);

  return (
    <div className="activity-card" onClick={() => onClick(transaction)}>
      <div className="activity-card-icon">
        {emoji}
      </div>

      <div className="activity-card-body">
        <div className="activity-card-title">{transaction.description}</div>
        <div className="activity-card-meta">
          <span>
            {paidByMe
              ? <span style={{ color: 'var(--moss)', fontWeight: 700 }}>You paid</span>
              : <><span style={{ color: 'var(--lavender)', fontWeight: 600 }}>{transaction.paidBy?.name}</span> paid</>}
          </span>
          <span>•</span>
          <span>Split {transaction.splits?.length || 0} ways</span>
          {myShare && (
            <>
              <span>•</span>
              <span className={paidByMe ? 'amount-positive' : 'amount-negative'}>
                {paidByMe
                  ? `You lent ${formatAmount(transaction.amountMinor - myShare.amountMinor)}`
                  : `Your share ${formatAmount(myShare.amountMinor)}`}
              </span>
            </>
          )}
        </div>
      </div>

      <div className="activity-card-amount">
        {formatAmount(transaction.amountMinor)}
      </div>
    </div>
  );
};

// ── Timeline with date dividers ───────────────────────────────
const groupByDate = (transactions) => {
  const groups = {};
  transactions.forEach(t => {
    const dateKey = formatDate(t.expenseDate || t.createdAt);
    if (!groups[dateKey]) groups[dateKey] = [];
    groups[dateKey].push(t);
  });
  return groups;
};

// ── Balance Pulse widget ──────────────────────────────────────
const BalancePulse = ({ settlement, group, user, id }) => {
  const myOwed = settlement.filter(e => e.from === user._id).reduce((s, e) => s + (e.amountMinor || 0), 0);
  const owedToMe = settlement.filter(e => e.to === user._id).reduce((s, e) => s + (e.amountMinor || 0), 0);

  return (
    <div className="ledger-surface" style={{ padding: 'var(--sp-6)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--sp-5)' }}>
        <div className="section-title" style={{ margin: 0, color: 'var(--ink)' }}>
          <CheckCircle2 size={16} style={{ color: 'var(--moss)' }} />
          Balance Pulse
        </div>
        <Link
          to={`/group/${id}/settle`}
          className="badge badge-moss"
          style={{
            fontSize: 'var(--text-xs)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            textTransform: 'none',
            padding: '5px 12px',
            cursor: 'pointer',
            fontWeight: 700,
            letterSpacing: '0.01em',
          }}
        >
          Settlement Room <ArrowRight size={12} />
        </Link>
      </div>

      {/* My balances */}
      {(myOwed > 0 || owedToMe > 0) && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)', marginBottom: 'var(--sp-5)' }}>
          {myOwed > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-muted)' }}>You owe</span>
              <span className="amount-negative" style={{ fontSize: 'var(--text-xl)' }}>
                {formatAmount(myOwed)}
              </span>
            </div>
          )}
          {owedToMe > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 'var(--text-sm)', color: 'var(--ink-muted)' }}>You are owed</span>
              <span className="amount-positive" style={{ fontSize: 'var(--text-xl)' }}>
                {formatAmount(owedToMe)}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Transfers preview */}
      {settlement.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 'var(--sp-6) 0' }}>
          <CheckCircle2 size={36} style={{ color: 'var(--moss)', opacity: 0.8, margin: '0 auto var(--sp-3)' }} />
          <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)' }}>All settled up in this group!</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
          {settlement.map((edge, i) => {
            const from = group.members.find(m => m._id === edge.from);
            const to   = group.members.find(m => m._id === edge.to);
            const fromName = from?._id === user._id ? 'You' : from?.name || 'Unknown';
            const toName   = to?._id === user._id   ? 'You' : to?.name   || 'Unknown';
            const isMine = edge.from === user._id;

            return (
              <div key={i} className={`transfer-card ${isMine ? 'mine' : ''}`}>
                <span style={{ fontSize: 'var(--text-sm)', fontWeight: 700 }}>{fromName}</span>
                <ArrowRight size={14} className="transfer-card-arrow" />
                <span style={{ fontSize: 'var(--text-sm)', fontWeight: 700 }}>{toName}</span>
                <span className="transfer-card-amount" style={{ fontSize: 'var(--text-base)' }}>
                  {formatAmount(edge.amountMinor)}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* PROMINENT SETTLEMENT ROOM CTA BUTTON */}
      <Link
        to={`/group/${id}/settle`}
        id="btn-settlement-room-main"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 'var(--sp-4) var(--sp-5)',
          marginTop: 'var(--sp-5)',
          borderRadius: 'var(--r-xl)',
          background: 'linear-gradient(135deg, rgba(141,212,168,0.2) 0%, rgba(47,107,79,0.35) 100%)',
          border: '1.5px solid var(--moss-border)',
          color: 'var(--moss)',
          fontWeight: 700,
          textDecoration: 'none',
          transition: 'all 0.2s var(--ease-bounce)',
          boxShadow: '0 4px 20px rgba(141,212,168,0.12)',
        }}
        onMouseEnter={e => {
          e.currentTarget.style.transform = 'translateY(-2px)';
          e.currentTarget.style.boxShadow = '0 8px 28px rgba(141,212,168,0.28)';
          e.currentTarget.style.borderColor = 'var(--moss)';
        }}
        onMouseLeave={e => {
          e.currentTarget.style.transform = 'translateY(0)';
          e.currentTarget.style.boxShadow = '0 4px 20px rgba(141,212,168,0.12)';
          e.currentTarget.style.borderColor = 'var(--moss-border)';
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' }}>
          <div style={{
            width: 38, height: 38, borderRadius: 'var(--r-md)',
            background: 'var(--moss)', color: '#0E1F14',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0, boxShadow: '0 2px 8px rgba(141,212,168,0.4)',
          }}>
            <Zap size={20} />
          </div>
          <div>
            <div style={{ fontSize: 'var(--text-base)', color: 'var(--ink)', fontWeight: 800, letterSpacing: '-0.02em' }}>
              Open Settlement Room
            </div>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)', fontWeight: 500 }}>
              Versioned plans &amp; payment tracking
            </div>
          </div>
        </div>
        <div style={{
          display: 'flex', alignItems: 'center', gap: 4,
          fontSize: 'var(--text-sm)', color: 'var(--moss)', fontWeight: 800,
        }}>
          <ArrowRight size={18} />
        </div>
      </Link>
    </div>
  );
};

// ── Beautiful & Creative Chat Panel ───────────────────────────
const ChatPanel = ({ groupId, groupName, messages, onSend, onSticker, onClose, onlineUsers }) => {
  const { user } = useContext(AuthContext);
  const [chatInput, setChatInput] = useState('');
  const [showStickers, setShowStickers] = useState(false);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = (e) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    onSend(chatInput.trim());
    setChatInput('');
  };

  return (
    <div style={{
      position: 'fixed',
      bottom: 'var(--sp-6)',
      right: 'var(--sp-6)',
      width: 380,
      height: 520,
      background: 'rgba(22, 26, 20, 0.96)',
      backdropFilter: 'blur(24px)',
      WebkitBackdropFilter: 'blur(24px)',
      border: '1px solid var(--border-medium)',
      borderRadius: 'var(--r-2xl)',
      display: 'flex',
      flexDirection: 'column',
      zIndex: 1000,
      boxShadow: '0 20px 50px rgba(0,0,0,0.7), 0 0 32px rgba(141,212,168,0.1)',
      animation: 'slideUp var(--duration-normal) var(--ease-out)',
      overflow: 'hidden',
    }}>
      {/* Top Header */}
      <div style={{
        padding: 'var(--sp-4) var(--sp-5)',
        background: 'linear-gradient(180deg, var(--paper-1) 0%, rgba(30,34,26,0.6) 100%)',
        borderBottom: '1px solid var(--border-light)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' }}>
          <div style={{
            width: 36, height: 36, borderRadius: 'var(--r-md)',
            background: 'var(--moss-dim)', border: '1px solid var(--moss-border)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: 'var(--moss)', flexShrink: 0,
          }}>
            <MessageCircle size={18} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 'var(--text-sm)', color: 'var(--ink)', letterSpacing: '-0.02em' }}>
              {groupName} Lounge
            </div>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--moss)', display: 'flex', alignItems: 'center', gap: 5, marginTop: 1, fontWeight: 600 }}>
              <span className="presence-dot" style={{ width: 6, height: 6 }} />
              {onlineUsers.length > 0 ? `${onlineUsers.length} online` : 'Live group chat'}
            </div>
          </div>
        </div>

        <button
          className="btn-ghost"
          onClick={onClose}
          style={{ padding: 6, borderRadius: 'var(--r-full)', minHeight: 32, minWidth: 32 }}
          aria-label="Close chat"
        >
          <X size={16} />
        </button>
      </div>

      {/* Messages Feed */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: 'var(--sp-4) var(--sp-5)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--sp-3)',
      }}>
        {messages.length === 0 && (
          <div style={{
            textAlign: 'center', color: 'var(--ink-muted)',
            fontSize: 'var(--text-sm)', padding: 'var(--sp-12) var(--sp-4)',
            margin: 'auto 0',
          }}>
            <div style={{
              width: 52, height: 52, borderRadius: 'var(--r-xl)',
              background: 'var(--paper-1)', border: '1px solid var(--border-light)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto var(--sp-3)', color: 'var(--moss)',
            }}>
              <MessageCircle size={24} />
            </div>
            <h4 style={{ color: 'var(--ink)', fontWeight: 700, marginBottom: 4 }}>Group Lounge</h4>
            <p style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
              Send a note or sticker to everyone in {groupName}.
            </p>
          </div>
        )}

        {messages.map((msg, i) => {
          const isMe = msg.senderId?._id === user._id || msg.senderId === user._id;
          const isSticker = msg.text?.startsWith('[sticker:') && msg.text?.endsWith(']');
          const senderName = msg.senderId?.name || 'Member';

          return (
            <div key={i} style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: isMe ? 'flex-end' : 'flex-start',
              animation: 'fadeIn 0.2s ease-out',
            }}>
              {!isMe && (
                <span style={{
                  fontSize: '0.68rem',
                  fontWeight: 700,
                  color: 'var(--ink-muted)',
                  marginBottom: 3,
                  marginLeft: 4,
                  letterSpacing: '0.02em',
                }}>
                  {senderName}
                </span>
              )}
              <div style={{
                maxWidth: '82%',
                padding: isSticker ? 0 : '10px 14px',
                borderRadius: isMe ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                background: isSticker
                  ? 'transparent'
                  : isMe
                    ? 'linear-gradient(135deg, rgba(141,212,168,0.22) 0%, rgba(47,107,79,0.35) 100%)'
                    : 'var(--paper-1)',
                border: isSticker
                  ? 'none'
                  : `1px solid ${isMe ? 'var(--moss-border)' : 'var(--border-light)'}`,
                color: 'var(--ink)',
                fontSize: 'var(--text-sm)',
                lineHeight: 1.5,
                boxShadow: isSticker ? 'none' : 'var(--shadow-sm)',
              }}>
                {isSticker
                  ? <img src={msg.text.slice(9, -1)} alt="sticker" style={{ width: 80, height: 80, objectFit: 'contain', filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.3))' }} />
                  : msg.text}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Composer Input Bar */}
      <form onSubmit={handleSend} style={{
        padding: 'var(--sp-3) var(--sp-4)',
        background: 'var(--paper)',
        borderTop: '1px solid var(--border-light)',
        display: 'flex',
        gap: 'var(--sp-2)',
        alignItems: 'center',
        position: 'relative',
      }}>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => setShowStickers(v => !v)}
          style={{ padding: 8, borderRadius: 'var(--r-md)', flexShrink: 0, color: 'var(--ink-secondary)' }}
          title="Send sticker"
        >
          <Smile size={18} />
        </button>

        {showStickers && (
          <StickerPicker
            onSelectSticker={s => { onSticker(s); setShowStickers(false); }}
            onClose={() => setShowStickers(false)}
          />
        )}

        <input
          type="text"
          value={chatInput}
          onChange={e => setChatInput(e.target.value)}
          placeholder={`Message ${groupName}…`}
          style={{
            flex: 1,
            padding: '9px 14px',
            borderRadius: 'var(--r-full)',
            border: '1px solid var(--border-light)',
            background: 'var(--paper-1)',
            color: 'var(--ink)',
            fontSize: 'var(--text-sm)',
            fontFamily: 'var(--font-ui)',
            outline: 'none',
          }}
        />
        <button
          type="submit"
          className="btn-primary"
          style={{
            padding: '9px 14px',
            borderRadius: 'var(--r-full)',
            flexShrink: 0,
            minHeight: 36,
          }}
        >
          <Send size={15} />
        </button>
      </form>
    </div>
  );
};

// ── Main GroupView ────────────────────────────────────────────
const GroupView = () => {
  const { id }       = useParams();
  const { user }     = useContext(AuthContext);
  const { socket }   = useSocket();
  const navigate     = useNavigate();
  const fileInputRef = useRef(null);

  const [group, setGroup]             = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [settlement, setSettlement]   = useState([]);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expenseData, setExpenseData] = useState({ description: '', amount: '', expenseDate: '', currency: 'INR' });
  const [selectedParticipants, setSelectedParticipants] = useState([]);
  const [selectedExpense, setSelectedExpense] = useState(null);
  const [loading, setLoading]         = useState(true);
  const [copied, setCopied]           = useState(false);
  const [expenseError, setExpenseError] = useState('');
  const [uploading, setUploading]     = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [showUploadReceiptModal, setShowUploadReceiptModal] = useState(false);
  const [messages, setMessages]       = useState([]);
  const [showChat, setShowChat]       = useState(false);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [activeTab, setActiveTab]     = useState('story'); // 'story' | 'recurring' | 'members'

  // Monthly history state
  const [selectedMonth, setSelectedMonth]   = useState('');
  const [availableMonths, setAvailableMonths] = useState([]);
  const [recurringList, setRecurringList]   = useState([]);

  // Modals for Recurring Bills & Settings & Artifacts
  const [showAddRecurringModal, setShowAddRecurringModal]   = useState(false);
  const [showEditRenewalModal, setShowEditRenewalModal]     = useState(false);
  const [showArtifactsModal, setShowArtifactsModal]         = useState(false);
  const [overrideItem, setOverrideItem]                     = useState(null);
  const [overrideAmount, setOverrideAmount]                 = useState('');

  // Form states
  const [recDesc, setRecDesc]       = useState('');
  const [recAmount, setRecAmount]   = useState('');
  const [recCategory, setRecCategory] = useState('Utilities');
  const [recRenewalDay, setRecRenewalDay] = useState(1);
  const [recLoading, setRecLoading] = useState(false);
  const [renewalDayInput, setRenewalDayInput] = useState(1);

  const fetchGroupDetails = useCallback(async (month) => {
    try {
      const url = month ? `/api/groups/${id}?month=${month}` : `/api/groups/${id}`;
      const res = await axios.get(url);
      setGroup(res.data.group);
      setTransactions(res.data.transactions || []);
      setAvailableMonths(res.data.availableMonths || []);
      if (res.data.selectedMonth) setSelectedMonth(res.data.selectedMonth);

      if (res.data.group) {
        setSelectedParticipants(prev =>
          prev.length === 0 ? res.data.group.members.map(m => m._id) : prev
        );
        setRenewalDayInput(res.data.group.renewalDay || 1);
      }
    } catch (error) {
      console.error('fetchGroupDetails error:', error);
    } finally {
      setLoading(false);
    }
  }, [id]);

  const fetchSettlement = useCallback(async () => {
    try {
      const res = await axios.get(`/api/groups/${id}/settle`);
      setSettlement(res.data.settlement || []);
    } catch (error) {
      console.error('fetchSettlement error:', error);
    }
  }, [id]);

  const fetchRecurring = useCallback(async () => {
    try {
      const res = await axios.get(`/api/groups/${id}/recurring`);
      setRecurringList(res.data.recurring || []);
    } catch (err) {
      console.error('fetchRecurring error:', err);
    }
  }, [id]);

  useEffect(() => {
    fetchGroupDetails();
    fetchSettlement();
    fetchRecurring();
  }, [fetchGroupDetails, fetchSettlement, fetchRecurring]);

  // Socket.IO
  useEffect(() => {
    if (!socket || !id) return;
    socket.emit('join-group', id);
    socket.on('expense-added',   () => { fetchGroupDetails(selectedMonth); fetchSettlement(); });
    socket.on('expense-updated', () => { fetchGroupDetails(selectedMonth); fetchSettlement(); });
    socket.on('expense-deleted', () => { fetchGroupDetails(selectedMonth); fetchSettlement(); });
    socket.on('payment-confirmed', () => fetchSettlement());
    socket.on('chat-message', data => setMessages(prev => [...prev, data.message]));
    socket.on('presence-update', data => {
      if (data.groupId === id) setOnlineUsers(data.onlineUsers || []);
    });
    return () => {
      socket.emit('leave-group', id);
      ['expense-added','expense-updated','expense-deleted','payment-confirmed','chat-message','presence-update']
        .forEach(ev => socket.off(ev));
    };
  }, [socket, id, selectedMonth, fetchGroupDetails, fetchSettlement]);

  const fetchMessages = useCallback(async () => {
    try {
      const res = await axios.get(`/api/groups/${id}/messages`);
      setMessages(res.data.messages || []);
    } catch { /* silent */ }
  }, [id]);

  useEffect(() => {
    if (showChat) fetchMessages();
  }, [showChat, fetchMessages]);

  const handleReceiptUpload = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(''); setUploading(true);
    try {
      const formData = new FormData();
      formData.append('receipt', file);
      formData.append('groupId', id);
      const res = await axios.post('/api/receipts', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      const receiptId = res.data.receiptImport?._id;
      if (receiptId) navigate(`/receipts/${receiptId}/review`);
    } catch (err) {
      setUploadError(err.response?.data?.message || 'Upload failed');
    } finally {
      setUploading(false);
      setShowUploadReceiptModal(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDemoReceiptSelect = async receiptId => {
    setUploadError(''); setUploading(true);
    try {
      const res = await axios.post('/api/receipts/demo-upload', { groupId: id, receiptId });
      const importId = res.data.receiptImport?._id;
      if (importId) navigate(`/receipts/${importId}/review`);
    } catch (err) {
      setUploadError(err.response?.data?.message || 'Demo upload failed');
    } finally {
      setUploading(false);
      setShowUploadReceiptModal(false);
    }
  };

  const handleSendMessage = async (msg) => {
    if (!msg || !msg.trim()) return;
    try {
      // Send via HTTP REST API for guaranteed persistence & response
      const res = await axios.post(`/api/groups/${id}/messages`, { text: msg });
      if (res.data.message) {
        setMessages(prev => {
          if (prev.some(m => m._id === res.data.message._id)) return prev;
          return [...prev, res.data.message];
        });
      }
    } catch (err) {
      console.error('Failed to send message via HTTP, trying socket:', err);
      if (socket && socket.connected) {
        socket.emit('send-message', { groupId: id, text: msg });
      }
    }
  };

  const handleSendSticker = async (sticker) => {
    const text = `[sticker:${sticker.url}]`;
    try {
      const res = await axios.post(`/api/groups/${id}/messages`, { text });
      if (res.data.message) {
        setMessages(prev => {
          if (prev.some(m => m._id === res.data.message._id)) return prev;
          return [...prev, res.data.message];
        });
      }
    } catch (err) {
      console.error('Failed to send sticker via HTTP, trying socket:', err);
      if (socket && socket.connected) {
        socket.emit('send-message', { groupId: id, text });
      }
    }
  };

  const handleAddExpense = async e => {
    e.preventDefault();
    setExpenseError('');
    if (!expenseData.description || !expenseData.amount || selectedParticipants.length === 0) return;
    try {
      await axios.post(`/api/groups/${id}/expenses`, {
        description: expenseData.description,
        amount: Number(expenseData.amount),
        currency: expenseData.currency || 'INR',
        participants: selectedParticipants,
        expenseDate: expenseData.expenseDate || null,
      });
      setExpenseData({ description: '', amount: '', expenseDate: '', currency: 'INR' });
      setShowAddExpense(false);
      fetchGroupDetails(selectedMonth); fetchSettlement();
    } catch (error) {
      setExpenseError(error.response?.data?.message || 'Failed to add expense');
    }
  };

  const handleCreateRecurring = async e => {
    e.preventDefault();
    if (!recDesc.trim() || !recAmount) return;
    setRecLoading(true);
    try {
      await axios.post(`/api/groups/${id}/recurring`, {
        description: recDesc.trim(),
        amount: Number(recAmount),
        category: recCategory,
        renewalDay: recRenewalDay,
      });
      setRecDesc(''); setRecAmount(''); setShowAddRecurringModal(false);
      fetchRecurring();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create recurring bill');
    } finally {
      setRecLoading(false);
    }
  };

  const handleOverrideSubmit = async e => {
    e.preventDefault();
    if (!overrideItem || !overrideAmount) return;
    try {
      await axios.post(`/api/groups/${id}/recurring/${overrideItem._id}/override`, {
        month: selectedMonth || `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`,
        amount: Number(overrideAmount),
        status: 'APPROVED',
      });
      setOverrideItem(null); setOverrideAmount('');
      fetchRecurring(); fetchGroupDetails(selectedMonth);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to override bill amount');
    }
  };

  const handleUpdateRenewalDay = async e => {
    e.preventDefault();
    try {
      await axios.put(`/api/groups/${id}`, { renewalDay: Number(renewalDayInput) });
      setShowEditRenewalModal(false);
      fetchGroupDetails(selectedMonth);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update renewal day');
    }
  };

  const toggleParticipant = userId => {
    setSelectedParticipants(prev =>
      prev.includes(userId) ? prev.filter(id => id !== userId) : [...prev, userId]
    );
  };

  const handleCopyCode = () => {
    if (group?.inviteCode) {
      navigator.clipboard.writeText(group.inviteCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (loading) return (
    <div className="loading-screen">
      <Loader2 size={28} style={{ animation: 'spin 1s linear infinite', color: 'var(--moss)' }} />
      Loading group…
    </div>
  );

  if (!group) return <div className="loading-screen">Group not found</div>;

  const groupedTransactions = groupByDate(transactions);
  const isForever = group.groupType === 'FOREVER' || group.groupType === 'HOUSE';

  return (
    <AppShell>
      <main className="main-content">
        {/* Header */}
        <div style={{ marginBottom: 'var(--sp-6)' }}>
          <Link to="/" style={{
            display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-2)',
            color: 'var(--ink-muted)', fontSize: 'var(--text-sm)',
            marginBottom: 'var(--sp-4)', textDecoration: 'none',
          }}>
            <ArrowLeft size={16} /> Back to Home
          </Link>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 'var(--sp-4)' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', flexWrap: 'wrap' }}>
                <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--text-3xl)', color: 'var(--ink)', fontWeight: 400 }}>
                  {group.name}
                </h1>

                {/* Group Type Badge */}
                <span style={{
                  fontSize: 'var(--text-xs)',
                  background: isForever ? 'var(--moss-dim)' : 'var(--paper-1)',
                  border: `1px solid ${isForever ? 'var(--moss-border)' : 'var(--border-light)'}`,
                  color: isForever ? 'var(--moss)' : 'var(--ink-muted)',
                  padding: '4px 12px',
                  borderRadius: 'var(--r-full)',
                  fontWeight: 700,
                  display: 'inline-flex', alignItems: 'center', gap: 5,
                }}>
                  {isForever ? <><Home size={14} /> Forever Group ♾️</> : <><Compass size={14} /> One-Time Event 🏖</>}
                </span>

                {/* Renewal Day Badge for Forever Group */}
                {isForever && (
                  <button
                    onClick={() => setShowEditRenewalModal(true)}
                    style={{
                      fontSize: 'var(--text-xs)', background: 'var(--paper-1)',
                      border: '1px solid var(--border-light)', color: 'var(--ink-muted)',
                      padding: '4px 10px', borderRadius: 'var(--r-full)',
                      display: 'inline-flex', alignItems: 'center', gap: 4, cursor: 'pointer',
                      fontWeight: 600,
                    }}
                    title="Edit monthly renewal date"
                  >
                    <Calendar size={13} style={{ color: 'var(--moss)' }} />
                    Renews on day {group.renewalDay || 1}
                    <Edit3 size={11} />
                  </button>
                )}

                {group.inviteCode && (
                  <button
                    onClick={handleCopyCode}
                    style={{
                      fontSize: 'var(--text-xs)', background: 'var(--paper-1)',
                      padding: '4px 12px', borderRadius: 'var(--r-full)',
                      display: 'inline-flex', alignItems: 'center', gap: 'var(--sp-1)',
                      cursor: 'pointer', border: '1px solid var(--border-light)',
                      color: 'var(--ink-secondary)', fontWeight: 600,
                    }}
                    title="Copy invite code"
                  >
                    Code: {group.inviteCode}
                    {copied ? <Check size={12} style={{ color: 'var(--moss)' }} /> : <Copy size={12} />}
                  </button>
                )}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', marginTop: 'var(--sp-2)', color: 'var(--ink-muted)', fontSize: 'var(--text-sm)' }}>
                <Users size={14} /> {group.members.length} members
                {onlineUsers.length > 0 && (
                  <>
                    <span className="presence-dot" />
                    <span style={{ color: 'var(--moss)', fontWeight: 600 }}>{onlineUsers.length} online</span>
                  </>
                )}
              </div>
            </div>

            {/* TOP BAR ACTIONS */}
            <div style={{ display: 'flex', gap: 'var(--sp-2)', flexWrap: 'wrap' }}>
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,application/pdf" style={{ display: 'none' }} onChange={handleReceiptUpload} />
              <button id="btn-upload-receipt" className="btn-secondary" onClick={() => setShowUploadReceiptModal(true)} disabled={uploading}>
                {uploading ? <><Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} /> Uploading…</> : <><Upload size={15} /> Receipt</>}
              </button>

              <button id="btn-artifacts-toggle" className="btn-secondary" onClick={() => setShowArtifactsModal(true)}>
                <FileText size={15} /> Artifacts
              </button>

              <button id="btn-chat-toggle" className="btn-secondary" onClick={() => setShowChat(v => !v)}>
                <MessageCircle size={15} /> Chat
                {onlineUsers.length > 0 && (
                  <span style={{ background: 'var(--moss)', color: '#0E1F14', fontSize: 10, borderRadius: 'var(--r-full)', padding: '1px 6px', fontWeight: 800 }}>
                    {onlineUsers.length}
                  </span>
                )}
              </button>

              <Link
                to={`/group/${id}/settle`}
                id="btn-settle-up-top"
                className="btn-secondary"
                style={{
                  border: '1px solid var(--moss-border)',
                  color: 'var(--moss)',
                  background: 'var(--moss-dim)',
                }}
              >
                <Zap size={15} /> Settlement Room
              </Link>

              <button id="btn-add-expense" className="btn-primary" onClick={() => setShowAddExpense(true)}>
                <Plus size={16} /> Add Expense
              </button>
            </div>
          </div>
        </div>

        {uploadError && <div className="error-message" style={{ marginBottom: 'var(--sp-4)' }}>{uploadError}</div>}

        {/* Monthly History Carousel Bar (Only for Forever Groups) */}
        {isForever && availableMonths.length > 0 && (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 'var(--sp-2)',
            marginBottom: 'var(--sp-6)', background: 'var(--paper-1)',
            padding: '8px var(--sp-4)', borderRadius: 'var(--r-xl)',
            border: '1px solid var(--border-light)', overflowX: 'auto',
          }}>
            <Calendar size={16} style={{ color: 'var(--moss)', flexShrink: 0 }} />
            <span style={{ fontSize: 'var(--text-xs)', fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginRight: 4, flexShrink: 0 }}>
              Ledger History:
            </span>
            {availableMonths.map(mStr => {
              const [y, m] = mStr.split('-').map(Number);
              const dateObj = new Date(y, m - 1, 1);
              const label = dateObj.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
              const isSelected = selectedMonth === mStr;
              const isCurrent  = mStr === `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;

              return (
                <button
                  key={mStr}
                  onClick={() => { setSelectedMonth(mStr); fetchGroupDetails(mStr); }}
                  style={{
                    padding: '5px 14px',
                    borderRadius: 'var(--r-full)',
                    border: `1px solid ${isSelected ? 'var(--moss)' : 'var(--border-subtle)'}`,
                    background: isSelected ? 'var(--moss-dim)' : 'transparent',
                    color: isSelected ? 'var(--moss)' : 'var(--ink-muted)',
                    fontSize: 'var(--text-xs)',
                    fontWeight: isSelected ? 800 : 500,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.15s',
                    fontFamily: 'var(--font-ui)',
                  }}
                >
                  {label} {isCurrent && '(Current)'}
                </button>
              );
            })}
          </div>
        )}

        {/* Tab bar */}
        <div style={{ display: 'flex', gap: 'var(--sp-1)', marginBottom: 'var(--sp-6)', borderBottom: '1px solid var(--border-subtle)', paddingBottom: 0 }}>
          {[
            { key: 'story', label: 'Group Story' },
            ...(isForever ? [{ key: 'recurring', label: `Recurring Bills ${recurringList.length > 0 ? `(${recurringList.length})` : ''}` }] : []),
            { key: 'artifacts', label: 'Artifacts & Media 📁' },
            { key: 'members', label: 'Members' },
          ].map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              style={{
                background: 'none', border: 'none', cursor: 'pointer',
                padding: 'var(--sp-2) var(--sp-4)',
                fontSize: 'var(--text-sm)', fontWeight: 600,
                color: activeTab === tab.key ? 'var(--moss)' : 'var(--ink-muted)',
                borderBottom: activeTab === tab.key ? '2px solid var(--moss)' : '2px solid transparent',
                transition: 'all var(--duration-fast)',
                marginBottom: -1,
                fontFamily: 'var(--font-ui)',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Story Tab */}
        {activeTab === 'story' && (
          <div className="dashboard-grid">
            {/* Main feed */}
            <div>
              {transactions.length === 0 ? (
                <div className="empty-state">
                  <div style={{ fontSize: '2.5rem', opacity: 0.8 }}>🧾</div>
                  <h3>No expenses recorded for {selectedMonth || 'this month'}</h3>
                  <p style={{ maxWidth: 300, textAlign: 'center', fontSize: 'var(--text-sm)' }}>
                    Add an expense or upload a receipt to track cost splits for this period.
                  </p>
                  <button className="btn-primary" onClick={() => setShowAddExpense(true)}>
                    <Plus size={16} /> Add Expense
                  </button>
                </div>
              ) : (
                <div className="timeline">
                  {Object.entries(groupedTransactions).map(([dateLabel, items]) => (
                    <div key={dateLabel}>
                      <div className="timeline-divider">
                        <div className="timeline-divider-label">{dateLabel}</div>
                        <div className="timeline-divider-line" />
                      </div>
                      <div className="card-list">
                        {items.map(t => (
                          <ActivityCard
                            key={t._id}
                            transaction={t}
                            user={user}
                            members={group.members}
                            onClick={setSelectedExpense}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Right sidebar — Balance Pulse */}
            <div>
              <BalancePulse
                settlement={settlement}
                group={group}
                user={user}
                id={id}
              />
            </div>
          </div>
        )}

        {/* Recurring Bills Tab */}
        {activeTab === 'recurring' && (
          <div style={{ maxWidth: 760 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--sp-5)' }}>
              <div>
                <h3 style={{ fontSize: 'var(--text-lg)', fontWeight: 700, color: 'var(--ink)' }}>
                  Monthly Recurring Bills &amp; Subscriptions
                </h3>
                <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)', marginTop: 2 }}>
                  Bills auto-renew every month on day {group.renewalDay || 1}. Amounts can be adjusted for any month.
                </p>
              </div>

              <button className="btn-primary" onClick={() => setShowAddRecurringModal(true)}>
                <Plus size={15} /> Add Recurring Bill
              </button>
            </div>

            {recurringList.length === 0 ? (
              <div className="empty-state">
                <div style={{ fontSize: '2.5rem' }}>🔄</div>
                <h3>No recurring bills set up</h3>
                <p style={{ maxWidth: 320, textAlign: 'center', fontSize: 'var(--text-sm)' }}>
                  Add rent, WiFi, electricity, or maid expenses that repeat every month.
                </p>
                <button className="btn-primary" onClick={() => setShowAddRecurringModal(true)}>
                  <Plus size={16} /> Add First Bill
                </button>
              </div>
            ) : (
              <div className="card-list">
                {recurringList.map(rec => {
                  const override = rec.overrides?.find(o => o.month === selectedMonth);
                  const effectiveAmountMinor = override ? override.amountMinor : rec.amountMinor;

                  return (
                    <div key={rec._id} className="item-card" style={{ gap: 'var(--sp-4)', flexWrap: 'wrap' }}>
                      <div style={{
                        width: 42, height: 42, borderRadius: 'var(--r-lg)',
                        background: 'var(--moss-dim)', border: '1px solid var(--moss-border)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '1.25rem', flexShrink: 0,
                      }}>
                        {getCategoryEmoji(rec.description)}
                      </div>

                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 'var(--text-base)', color: 'var(--ink)' }}>
                          {rec.description}
                        </div>
                        <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)', marginTop: 3, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span>Paid by <strong style={{ color: 'var(--lavender)' }}>{rec.paidBy?.name}</strong></span>
                          <span>•</span>
                          <span>Renews on day {rec.renewalDay || group.renewalDay || 1}</span>
                          {override && (
                            <span style={{ background: 'var(--marigold-dim)', color: 'var(--marigold)', padding: '1px 7px', borderRadius: 8, fontWeight: 700 }}>
                              Adjusted for {selectedMonth}
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', flexShrink: 0 }}>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ fontSize: 'var(--text-lg)', fontWeight: 800, color: 'var(--moss)' }}>
                            {formatAmount(effectiveAmountMinor)}
                          </div>
                          {override && (
                            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)', textDecoration: 'line-through' }}>
                              Base {formatAmount(rec.amountMinor)}
                            </div>
                          )}
                        </div>

                        <button
                          className="btn-secondary"
                          style={{ padding: '6px 12px', fontSize: 'var(--text-xs)' }}
                          onClick={() => { setOverrideItem(rec); setOverrideAmount((effectiveAmountMinor / 100).toFixed(2)); }}
                        >
                          <Edit3 size={13} /> Adjust for {selectedMonth || 'Month'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Artifacts Tab */}
        {activeTab === 'artifacts' && (
          <GroupArtifactsModal
            group={group}
            onClose={() => setActiveTab('story')}
          />
        )}

        {/* Members Tab */}
        {activeTab === 'members' && (
          <div className="card-list" style={{ maxWidth: 600 }}>
            {group.members.map(m => (
              <div key={m._id} className="item-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' }}>
                  <MemberAvatar member={m} size={36} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 'var(--text-base)' }}>
                      {m.name} {m._id === user._id && '(You)'}
                    </div>
                    <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)' }}>
                      {m.email}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Standalone Group Artifacts Modal */}
      {showArtifactsModal && activeTab !== 'artifacts' && (
        <GroupArtifactsModal
          group={group}
          onClose={() => setShowArtifactsModal(false)}
        />
      )}

      {/* Floating Chat Panel */}
      {showChat && (
        <ChatPanel
          groupId={id}
          groupName={group.name}
          messages={messages}
          onSend={handleSendMessage}
          onSticker={handleSendSticker}
          onClose={() => setShowChat(false)}
          onlineUsers={onlineUsers}
        />
      )}

      {/* Expense Detail Modal */}
      {selectedExpense && (
        <ExpenseDetailModal
          expense={selectedExpense}
          user={user}
          onClose={() => setSelectedExpense(null)}
          onDelete={async (expenseId) => {
            if (!window.confirm('Are you sure you want to delete this expense?')) return;
            try {
              await axios.delete(`/api/groups/${id}/expenses/${expenseId}`);
              setSelectedExpense(null);
              fetchGroupDetails(selectedMonth);
            } catch (err) {
              alert(err.response?.data?.message || 'Failed to delete expense');
            }
          }}
        />
      )}

      {/* Add Expense Modal */}
      {showAddExpense && (
        <div className="modal-overlay" onClick={() => setShowAddExpense(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h3 style={{ marginBottom: 'var(--sp-2)', fontSize: 'var(--text-xl)', fontWeight: 700 }}>
              Add Expense
            </h3>
            <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)', marginBottom: 'var(--sp-6)' }}>
              Record a new expense for {group.name}.
            </p>

            {expenseError && <div className="error-message">{expenseError}</div>}

            <form onSubmit={handleAddExpense}>
              <div className="input-group">
                <label htmlFor="expense-desc">Description</label>
                <input
                  id="expense-desc"
                  type="text"
                  value={expenseData.description}
                  onChange={e => setExpenseData(prev => ({ ...prev, description: e.target.value }))}
                  placeholder="e.g. Living room rug, Plumber repair"
                  required autoFocus
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 'var(--sp-3)' }}>
                <div className="input-group">
                  <label htmlFor="expense-amount">Amount (₹)</label>
                  <input
                    id="expense-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={expenseData.amount}
                    onChange={e => setExpenseData(prev => ({ ...prev, amount: e.target.value }))}
                    placeholder="0.00"
                    required
                  />
                </div>
                <div className="input-group">
                  <label htmlFor="expense-date">Date</label>
                  <input
                    id="expense-date"
                    type="date"
                    value={expenseData.expenseDate}
                    onChange={e => setExpenseData(prev => ({ ...prev, expenseDate: e.target.value }))}
                  />
                </div>
              </div>

              <div className="input-group">
                <label>Split between members ({selectedParticipants.length} selected)</label>
                <div style={{
                  display: 'flex', flexDirection: 'column', gap: 6,
                  maxHeight: 180, overflowY: 'auto', padding: 'var(--sp-2)',
                  background: 'var(--paper-1)', border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--r-md)',
                }}>
                  {group.members.map(m => {
                    const selected = selectedParticipants.includes(m._id);
                    return (
                      <div
                        key={m._id}
                        onClick={() => toggleParticipant(m._id)}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                          padding: 'var(--sp-2) var(--sp-3)', borderRadius: 'var(--r-sm)',
                          cursor: 'pointer',
                          background: selected ? 'var(--moss-dim)' : 'transparent',
                          transition: 'all var(--duration-fast)',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)' }}>
                          <MemberAvatar member={m} size={24} />
                          <span style={{ fontSize: 'var(--text-sm)', fontWeight: selected ? 700 : 400 }}>
                            {m.name} {m._id === user._id && '(You)'}
                          </span>
                        </div>
                        <div style={{
                          width: 16, height: 16, borderRadius: 4,
                          border: `2px solid ${selected ? 'var(--moss)' : 'var(--border-light)'}`,
                          background: selected ? 'var(--moss)' : 'transparent',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          {selected && <Check size={10} color="#0E1F14" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 'var(--sp-3)', marginTop: 'var(--sp-6)' }}>
                <button type="button" className="btn-secondary full-width" onClick={() => setShowAddExpense(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary full-width">
                  <Plus size={16} /> Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Recurring Bill */}
      {showAddRecurringModal && (
        <div className="modal-overlay" onClick={() => setShowAddRecurringModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 440 }}>
            <h3 style={{ marginBottom: 'var(--sp-2)', fontSize: 'var(--text-xl)', fontWeight: 700 }}>
              New Monthly Recurring Bill
            </h3>
            <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)', marginBottom: 'var(--sp-6)' }}>
              Set up apartment rent, internet, or maid expenses that renew every month.
            </p>

            <form onSubmit={handleCreateRecurring}>
              <div className="input-group">
                <label htmlFor="rec-desc">Bill Description</label>
                <input
                  id="rec-desc"
                  type="text"
                  value={recDesc}
                  onChange={e => setRecDesc(e.target.value)}
                  placeholder="e.g. Monthly Rent, Fiber Internet, Cook Salary"
                  required autoFocus
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-3)' }}>
                <div className="input-group">
                  <label htmlFor="rec-amount">Default Amount (₹)</label>
                  <input
                    id="rec-amount"
                    type="number"
                    step="0.01"
                    value={recAmount}
                    onChange={e => setRecAmount(e.target.value)}
                    placeholder="45000.00"
                    required
                  />
                </div>

                <div className="input-group">
                  <label htmlFor="rec-renewal">Renewal Day (1-28)</label>
                  <input
                    id="rec-renewal"
                    type="number"
                    min="1"
                    max="28"
                    value={recRenewalDay}
                    onChange={e => setRecRenewalDay(Math.min(28, Math.max(1, Number(e.target.value))))}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: 'var(--sp-3)', marginTop: 'var(--sp-6)' }}>
                <button type="button" className="btn-secondary full-width" onClick={() => setShowAddRecurringModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary full-width" disabled={recLoading}>
                  {recLoading ? 'Saving…' : <><Repeat size={15} /> Save Recurring Bill</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Adjust Bill for Month */}
      {overrideItem && (
        <div className="modal-overlay" onClick={() => setOverrideItem(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <h3 style={{ marginBottom: 'var(--sp-2)', fontSize: 'var(--text-xl)', fontWeight: 700 }}>
              Adjust Bill for {selectedMonth || 'Month'}
            </h3>
            <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)', marginBottom: 'var(--sp-5)' }}>
              Set a specific amount for <strong>{overrideItem.description}</strong> for {selectedMonth}.
            </p>

            <form onSubmit={handleOverrideSubmit}>
              <div className="input-group">
                <label htmlFor="override-amount">Amount for {selectedMonth} (₹)</label>
                <input
                  id="override-amount"
                  type="number"
                  step="0.01"
                  value={overrideAmount}
                  onChange={e => setOverrideAmount(e.target.value)}
                  placeholder="0.00"
                  required autoFocus
                />
              </div>

              <div style={{ display: 'flex', gap: 'var(--sp-3)', marginTop: 'var(--sp-6)' }}>
                <button type="button" className="btn-secondary full-width" onClick={() => setOverrideItem(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary full-width">
                  Save Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Group Renewal Day */}
      {showEditRenewalModal && (
        <div className="modal-overlay" onClick={() => setShowEditRenewalModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 420 }}>
            <h3 style={{ marginBottom: 'var(--sp-2)', fontSize: 'var(--text-xl)', fontWeight: 700 }}>
              Monthly Billing Renewal Day
            </h3>
            <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)', marginBottom: 'var(--sp-5)' }}>
              Choose which day of the month house bills renew (1st to 28th).
            </p>

            <form onSubmit={handleUpdateRenewalDay}>
              <div className="input-group">
                <label htmlFor="edit-renewal-day">Day of Month (1 - 28)</label>
                <input
                  id="edit-renewal-day"
                  type="number"
                  min="1"
                  max="28"
                  value={renewalDayInput}
                  onChange={e => setRenewalDayInput(Math.min(28, Math.max(1, Number(e.target.value))))}
                  required autoFocus
                />
              </div>

              <div style={{ display: 'flex', gap: 'var(--sp-3)', marginTop: 'var(--sp-6)' }}>
                <button type="button" className="btn-secondary full-width" onClick={() => setShowEditRenewalModal(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary full-width">
                  Update Renewal Date
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload Receipt Modal */}
      {showUploadReceiptModal && (
        <div className="modal-overlay" onClick={() => setShowUploadReceiptModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: 460 }}>
            <h3 style={{ marginBottom: 'var(--sp-2)', fontSize: 'var(--text-xl)', fontWeight: 700 }}>
              Scan Receipt
            </h3>
            <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-sm)', marginBottom: 'var(--sp-6)' }}>
              Upload a receipt photo or choose from sample demo receipts.
            </p>

            <button
              className="btn-primary full-width"
              style={{ justifyContent: 'center', padding: '14px', marginBottom: 'var(--sp-5)' }}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={18} /> Upload Receipt Image or PDF
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', margin: 'var(--sp-4) 0' }}>
              <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
              <span style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)', fontWeight: 700 }}>OR TRY A DEMO RECEIPT</span>
              <div style={{ flex: 1, height: 1, background: 'var(--border-subtle)' }} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
              {[
                { id: 'demo-receipt-restaurant', label: 'Goa Beach Shack Bill', amount: '₹4,000.00' },
                { id: 'demo-receipt-scooter',    label: 'Scooter Rental Receipt', amount: '₹1,500.00' },
              ].map(demo => (
                <button
                  key={demo.id}
                  className="btn-secondary full-width"
                  style={{ justifyContent: 'space-between' }}
                  onClick={() => handleDemoReceiptSelect(demo.id)}
                >
                  <span>🧾 {demo.label}</span>
                  <span style={{ color: 'var(--moss)', fontWeight: 700 }}>{demo.amount}</span>
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 'var(--sp-6)' }}>
              <button className="btn-ghost" onClick={() => setShowUploadReceiptModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};

export default GroupView;
