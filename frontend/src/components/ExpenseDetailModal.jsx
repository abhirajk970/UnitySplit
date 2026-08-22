import { useState } from 'react';
import {
  X, Calendar, User, CreditCard, DollarSign, Receipt,
  CheckCircle2, Trash2, Tag, ShieldAlert, Sparkles
} from 'lucide-react';

const formatAmount = (minorUnits, symbol = '₹') => {
  if (minorUnits == null) return `${symbol}0.00`;
  return `${symbol}${(Math.abs(minorUnits) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  })}`;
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
  return '💸';
};

const MemberAvatar = ({ member, size = 32 }) => {
  const initials = member?.name
    ? member.name.split(' ').map(p => p[0]).join('').toUpperCase().slice(0, 2)
    : '?';

  if (member?.avatar) {
    return (
      <img
        src={member.avatar}
        alt={member.name}
        style={{
          width: size, height: size, borderRadius: '50%',
          objectFit: 'cover', border: '1.5px solid var(--moss-border)',
          flexShrink: 0,
        }}
      />
    );
  }

  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      background: 'var(--moss-dim)', color: 'var(--moss)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontWeight: 700, fontSize: size * 0.35,
      border: '1.5px solid var(--moss-border)', flexShrink: 0,
    }}>
      {initials}
    </div>
  );
};

export default function ExpenseDetailModal({ expense, user, onClose, onDelete }) {
  const currencySymbol = localStorage.getItem('unitysplit_currency') || '₹';
  const payer = expense?.paidBy || expense?.payer;
  const isPayer = payer?._id === user?._id || payer === user?._id;

  const createdDate = expense?.createdAt ? new Date(expense.createdAt).toLocaleDateString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
  }) : 'N/A';

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="expense-detail-title"
      onClick={onClose}
    >
      <div
        className="modal-content"
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: 520, maxHeight: '88vh', overflowY: 'auto' }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--sp-4)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' }}>
            <div style={{
              width: 44, height: 44, borderRadius: 'var(--r-lg)',
              background: 'var(--moss-dim)', border: '1px solid var(--moss-border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.4rem', flexShrink: 0,
            }}>
              {getCategoryEmoji(expense.description)}
            </div>
            <div>
              <h2 id="expense-detail-title" style={{ fontSize: 'var(--text-xl)', fontWeight: 800, color: 'var(--ink)', letterSpacing: '-0.02em' }}>
                {expense.description}
              </h2>
              <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-xs)', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                <Calendar size={12} /> {createdDate}
              </p>
            </div>
          </div>

          <button className="btn-ghost" onClick={onClose} style={{ padding: 6, borderRadius: 'var(--r-full)' }}>
            <X size={18} />
          </button>
        </div>

        {/* Amount Banner */}
        <div style={{
          background: 'var(--paper-1)', border: '1px solid var(--border-light)',
          padding: 'var(--sp-4) var(--sp-5)', borderRadius: 'var(--r-xl)',
          marginBottom: 'var(--sp-5)', display: 'flex', justifyContent: 'space-between',
          alignItems: 'center',
        }}>
          <div>
            <div style={{ fontSize: 'var(--text-xs)', color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}>
              TOTAL EXPENSE
            </div>
            <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--moss)', fontVariantNumeric: 'tabular-nums', marginTop: 2 }}>
              {formatAmount(expense.amountMinor, currencySymbol)}
            </div>
          </div>

          {/* Paid By info */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)', background: 'var(--paper-2)', padding: '8px 14px', borderRadius: 'var(--r-lg)' }}>
            <MemberAvatar member={payer} size={32} />
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: '10px', color: 'var(--ink-muted)', fontWeight: 700 }}>PAID BY</div>
              <div style={{ fontSize: 'var(--text-xs)', fontWeight: 800, color: 'var(--ink)' }}>
                {isPayer ? 'You' : (payer?.name || 'Group Member')}
              </div>
            </div>
          </div>
        </div>

        {/* Split Participants Breakdown */}
        <div style={{ marginBottom: 'var(--sp-5)' }}>
          <div style={{ fontSize: 'var(--text-xs)', fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 'var(--sp-3)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <User size={13} style={{ color: 'var(--moss)' }} /> Split Participant Breakdown ({expense.participants?.length || 0})
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-2)' }}>
            {expense.participants?.map((p, idx) => {
              const participantUser = p.user || p;
              const isSelf = participantUser?._id === user?._id;
              const shareMinor = p.shareMinor || Math.round((expense.amountMinor || 0) / (expense.participants.length || 1));

              return (
                <div
                  key={participantUser?._id || idx}
                  style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '10px 14px', background: 'var(--paper-1)',
                    border: '1px solid var(--border-subtle)', borderRadius: 'var(--r-md)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' }}>
                    <MemberAvatar member={participantUser} size={28} />
                    <span style={{ fontSize: 'var(--text-xs)', fontWeight: isSelf ? 800 : 500, color: 'var(--ink)' }}>
                      {participantUser?.name || 'Member'} {isSelf && '(You)'}
                    </span>
                  </div>
                  <div style={{ fontSize: 'var(--text-xs)', fontWeight: 800, color: 'var(--ink-muted)' }}>
                    {formatAmount(shareMinor, currencySymbol)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Receipt Attachment Image preview if available */}
        {expense.receiptUrl && (
          <div style={{ marginBottom: 'var(--sp-5)' }}>
            <div style={{ fontSize: 'var(--text-xs)', fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 'var(--sp-3)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Receipt size={13} style={{ color: 'var(--moss)' }} /> Receipt Document Attachment
            </div>
            <div style={{
              borderRadius: 'var(--r-lg)', overflow: 'hidden',
              border: '1px solid var(--border-light)', maxHeight: 220,
              background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center'
            }}>
              <img src={expense.receiptUrl} alt="Receipt attachment" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
          </div>
        )}

        {/* Actions */}
        <div style={{ display: 'flex', gap: 'var(--sp-3)', marginTop: 'var(--sp-6)' }}>
          <button type="button" className="btn-secondary full-width" onClick={onClose}>
            Close
          </button>
          {onDelete && isPayer && (
            <button
              type="button"
              className="btn-danger full-width"
              onClick={() => onDelete(expense._id)}
              style={{ background: 'rgba(255,155,124,0.12)', border: '1px solid rgba(255,155,124,0.28)', color: 'var(--clay)' }}
            >
              <Trash2 size={15} /> Delete Expense
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
