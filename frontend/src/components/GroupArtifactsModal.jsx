import { useState, useEffect } from 'react';
import axios from 'axios';
import {
  X, FileText, Download, Receipt, FileSpreadsheet, Home,
  Calendar, CheckCircle2, Loader2, Sparkles, ExternalLink, ShieldCheck
} from 'lucide-react';

const formatAmount = (minorUnits, symbol = '₹') => {
  if (minorUnits == null) return `${symbol}0.00`;
  return `${symbol}${(Math.abs(minorUnits) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2, maximumFractionDigits: 2,
  })}`;
};

export default function GroupArtifactsModal({ group, onClose }) {
  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [csvDownloading, setCsvDownloading] = useState(false);

  useEffect(() => {
    async function fetchReceipts() {
      try {
        const res = await axios.get(`/api/groups/${group._id}/receipts`);
        setReceipts(res.data.receipts || []);
      } catch (err) {
        console.error('Failed to fetch group receipts:', err);
      } finally {
        setLoading(false);
      }
    }
    if (group?._id) fetchReceipts();
  }, [group?._id]);

  const handleDownloadPDF = async () => {
    setPdfDownloading(true);
    try {
      const res = await axios.get(`/api/groups/${group._id}/export/pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${group.name.replace(/[^a-z0-9]/gi, '_')}_Statement.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      alert('Failed to generate PDF statement');
    } finally {
      setPdfDownloading(false);
    }
  };

  const handleDownloadCSV = async () => {
    setCsvDownloading(true);
    try {
      const res = await axios.get(`/api/groups/${group._id}/export/csv`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `${group.name.replace(/[^a-z0-9]/gi, '_')}_Ledger.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      alert('Failed to export CSV ledger');
    } finally {
      setCsvDownloading(false);
    }
  };

  const currencySymbol = localStorage.getItem('unitysplit_currency') || (group.currency === 'INR' ? '₹' : '$');
  const isForever = group.groupType === 'FOREVER' || group.groupType === 'HOUSE';

  return (
    <div
      className="modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="artifacts-modal-title"
      onClick={onClose}
    >
      <div
        className="modal-content"
        onClick={e => e.stopPropagation()}
        style={{ maxWidth: 640, maxHeight: '88vh', overflowY: 'auto' }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--sp-5)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' }}>
            <div style={{
              width: 40, height: 40, borderRadius: 'var(--r-lg)',
              background: 'var(--moss-dim)', border: '1px solid var(--moss-border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: 'var(--moss)', flexShrink: 0,
            }}>
              <FileText size={20} />
            </div>
            <div>
              <h2 id="artifacts-modal-title" style={{ fontSize: 'var(--text-xl)', fontWeight: 800, color: 'var(--ink)', letterSpacing: '-0.02em' }}>
                Group Artifacts &amp; Documents
              </h2>
              <p style={{ color: 'var(--ink-muted)', fontSize: 'var(--text-xs)' }}>
                All receipts, PDF statements, CSV data, and house summary rules for {group.name}.
              </p>
            </div>
          </div>

          <button className="btn-ghost" onClick={onClose} style={{ padding: 6, borderRadius: 'var(--r-full)' }}>
            <X size={18} />
          </button>
        </div>

        {/* Section 1: Quick Export Actions */}
        <div style={{
          display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-3)',
          marginBottom: 'var(--sp-6)', background: 'var(--paper-1)',
          padding: 'var(--sp-4)', borderRadius: 'var(--r-xl)',
          border: '1px solid var(--border-light)',
        }}>
          <div>
            <div style={{ fontSize: 'var(--text-xs)', fontWeight: 800, color: 'var(--ink)', marginBottom: 2 }}>
              PDF Audit Statement
            </div>
            <div style={{ fontSize: '11px', color: 'var(--ink-muted)', marginBottom: 'var(--sp-3)' }}>
              Itemized ledger statement with settlement graph
            </div>
            <button
              className="btn-secondary full-width"
              onClick={handleDownloadPDF}
              disabled={pdfDownloading}
              style={{ fontSize: 'var(--text-xs)', padding: '8px 12px' }}
            >
              {pdfDownloading ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <FileText size={14} />}
              {pdfDownloading ? 'Generating…' : 'Export PDF'}
            </button>
          </div>

          <div>
            <div style={{ fontSize: 'var(--text-xs)', fontWeight: 800, color: 'var(--ink)', marginBottom: 2 }}>
              CSV Transaction Ledger
            </div>
            <div style={{ fontSize: '11px', color: 'var(--ink-muted)', marginBottom: 'var(--sp-3)' }}>
              Raw data spreadsheet for Excel or Google Sheets
            </div>
            <button
              className="btn-secondary full-width"
              onClick={handleDownloadCSV}
              disabled={csvDownloading}
              style={{ fontSize: 'var(--text-xs)', padding: '8px 12px' }}
            >
              {csvDownloading ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <FileSpreadsheet size={14} />}
              {csvDownloading ? 'Exporting…' : 'Export CSV'}
            </button>
          </div>
        </div>

        {/* Section 2: Group Summary Card */}
        <div style={{
          marginBottom: 'var(--sp-6)', background: 'var(--paper-1)',
          padding: 'var(--sp-4)', borderRadius: 'var(--r-xl)',
          border: '1px solid var(--border-light)',
        }}>
          <div style={{ fontSize: 'var(--text-xs)', fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 'var(--sp-3)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <ShieldCheck size={13} style={{ color: 'var(--moss)' }} /> Group Specification Artifact
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--sp-3)' }}>
            <div>
              <div style={{ fontSize: '10px', color: 'var(--ink-muted)', fontWeight: 700 }}>CLASSIFICATION</div>
              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 800, color: 'var(--moss)', marginTop: 2 }}>
                {isForever ? 'Forever Group ♾️' : 'One-Time Event 🏖'}
              </div>
            </div>
            {isForever && (
              <div>
                <div style={{ fontSize: '10px', color: 'var(--ink-muted)', fontWeight: 700 }}>BILLING RENEWAL</div>
                <div style={{ fontSize: 'var(--text-sm)', fontWeight: 800, color: 'var(--ink)', marginTop: 2 }}>
                  Day {group.renewalDay || 1} of month
                </div>
              </div>
            )}
            <div>
              <div style={{ fontSize: '10px', color: 'var(--ink-muted)', fontWeight: 700 }}>LEDGER VERSION</div>
              <div style={{ fontSize: 'var(--text-sm)', fontWeight: 800, color: 'var(--ink)', marginTop: 2 }}>
                v{group.ledgerVersion || 1}
              </div>
            </div>
          </div>
        </div>

        {/* Section 3: Uploaded Receipts Gallery */}
        <div>
          <div style={{ fontSize: 'var(--text-xs)', fontWeight: 800, color: 'var(--ink-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 'var(--sp-3)', display: 'flex', alignItems: 'center', gap: 6 }}>
            <Receipt size={13} style={{ color: 'var(--moss)' }} /> Uploaded Receipts Gallery ({receipts.length})
          </div>

          {loading ? (
            <div style={{ textAlign: 'center', padding: 'var(--sp-6)', color: 'var(--ink-muted)' }}>
              <Loader2 size={20} style={{ animation: 'spin 1s linear infinite', margin: '0 auto 8px' }} />
              Loading receipts…
            </div>
          ) : receipts.length === 0 ? (
            <div style={{
              textAlign: 'center', padding: 'var(--sp-8) var(--sp-4)',
              background: 'var(--paper-1)', borderRadius: 'var(--r-xl)',
              border: '1px dashed var(--border-light)', color: 'var(--ink-muted)',
              fontSize: 'var(--text-xs)',
            }}>
              No receipts uploaded yet. Use the <strong>Receipt</strong> button in Group View to scan bills!
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 'var(--sp-3)' }}>
              {receipts.map(r => (
                <div
                  key={r._id}
                  style={{
                    background: 'var(--paper-1)', border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--r-lg)', overflow: 'hidden',
                    display: 'flex', flexDirection: 'column',
                  }}
                >
                  <div style={{ height: 100, background: '#111', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                    {r.imageUrl ? (
                      <img src={r.imageUrl} alt={r.merchantName || 'Receipt'} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <Receipt size={32} style={{ color: 'var(--ink-muted)', opacity: 0.5 }} />
                    )}
                  </div>
                  <div style={{ padding: 'var(--sp-2) var(--sp-3)', flex: 1 }}>
                    <div style={{ fontSize: 'var(--text-xs)', fontWeight: 800, color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {r.merchantName || 'Receipt'}
                    </div>
                    <div style={{ fontSize: 'var(--text-sm)', fontWeight: 800, color: 'var(--moss)', marginTop: 2 }}>
                      {formatAmount(r.totalMinor, currencySymbol)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
