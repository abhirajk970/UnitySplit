const PDFDocument = require('pdfkit');
const { Parser } = require('json2csv');

/**
 * CSV Exporter for Group Financial History
 */
function generateCsvExport(group, transactions) {
  const data = transactions.map(t => ({
    Date: new Date(t.expenseDate || t.createdAt).toISOString().split('T')[0],
    Description: t.description,
    Category: t.category || 'Other',
    Currency: t.currency || 'INR',
    PaidBy: t.paidBy?.name || 'Unknown',
    'Total Amount': (t.amountMinor / 100).toFixed(2),
    'Participants Count': t.splits?.length || 0,
  }));

  const json2csvParser = new Parser({
    fields: ['Date', 'Description', 'Category', 'Currency', 'PaidBy', 'Total Amount', 'Participants Count'],
  });

  return json2csvParser.parse(data);
}

/**
 * PDF Audit Statement Generator using PDFKit
 */
function streamPdfReport(group, transactions, settlement, res) {
  const doc = new PDFDocument({ margin: 40, size: 'A4' });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${group.name.replace(/[^a-z0-9]/gi, '_')}_Financial_Audit.pdf"`);

  doc.pipe(res);

  // ── Header Banner ──────────────────────────────────────────────────────────
  doc
    .fillColor('#2F6B4F')
    .fontSize(22)
    .font('Helvetica-Bold')
    .text('UnitySplit', 40, 40);

  doc
    .fillColor('#111827')
    .fontSize(15)
    .font('Helvetica-Bold')
    .text(`Group Financial Audit: ${group.name}`, 40, 70);

  doc
    .fillColor('#6b7280')
    .fontSize(9)
    .font('Helvetica')
    .text(`Generated on ${new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} · Ledger v${group.ledgerVersion || 1}`, 40, 92);

  doc.moveTo(40, 110).lineTo(550, 110).strokeColor('#e5e7eb').stroke();

  // ── Summary Cards ──────────────────────────────────────────────────────────
  const totalVolumeMinor = transactions.reduce((sum, t) => sum + (t.amountMinor || 0), 0);

  doc
    .fillColor('#111827')
    .fontSize(11)
    .font('Helvetica-Bold')
    .text('SUMMARY STATISTICS', 40, 125);

  doc
    .fontSize(9)
    .font('Helvetica')
    .fillColor('#374151')
    .text(`Total Group Expenses: ${transactions.length}`, 40, 143)
    .text(`Total Volume Spent: INR ${(totalVolumeMinor / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 40, 157)
    .text(`Group Members Count: ${group.members.length}`, 40, 171)
    .text(`Pending Transfers Needed: ${settlement.length}`, 40, 185);

  doc.moveTo(40, 205).lineTo(550, 205).strokeColor('#e5e7eb').stroke();

  // ── Debt Simplification Section ───────────────────────────────────────────
  let currentY = 220;

  doc
    .fillColor('#111827')
    .fontSize(11)
    .font('Helvetica-Bold')
    .text('RECOMMENDED SETTLEMENT TRANSFERS', 40, currentY);

  currentY += 20;

  if (settlement.length === 0) {
    doc.fillColor('#2F6B4F').fontSize(9).font('Helvetica-Bold').text('All balances are fully settled up!', 40, currentY);
    currentY += 20;
  } else {
    const memberMap = {};
    group.members.forEach(m => { memberMap[m._id.toString()] = m.name; });

    settlement.forEach((edge, idx) => {
      const fromName = memberMap[edge.from] || edge.from;
      const toName   = memberMap[edge.to]   || edge.to;
      const amtStr   = `INR ${(edge.amountMinor / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

      doc
        .fillColor('#374151')
        .fontSize(9)
        .font('Helvetica')
        .text(`${idx + 1}. ${fromName}  -->  ${toName}`, 40, currentY, { width: 350, lineBreak: false });

      doc
        .fillColor('#2F6B4F')
        .font('Helvetica-Bold')
        .text(amtStr, 420, currentY, { width: 130, align: 'right' });

      currentY += 16;
    });
    currentY += 8;
  }

  doc.moveTo(40, currentY).lineTo(550, currentY).strokeColor('#e5e7eb').stroke();
  currentY += 15;

  // ── Transaction Ledger Table ──────────────────────────────────────────────
  doc
    .fillColor('#111827')
    .fontSize(11)
    .font('Helvetica-Bold')
    .text('ITEMIZED EXPENSE LEDGER', 40, currentY);

  currentY += 20;

  transactions.forEach((t, i) => {
    if (currentY > 740) {
      doc.addPage();
      currentY = 40;
    }

    const dateStr = new Date(t.expenseDate || t.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    const amtStr  = `INR ${(t.amountMinor / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
    const payerName = t.paidBy?.name || 'Unknown';
    const category  = t.category || 'Other';

    // Expense description & category left-aligned
    doc
      .fillColor('#1f2937')
      .fontSize(9)
      .font('Helvetica-Bold')
      .text(`${i + 1}. ${t.description} (${category})`, 40, currentY, { width: 380, lineBreak: false });

    // Amount right-aligned at explicit position (no overlap!)
    doc
      .fillColor('#111827')
      .fontSize(9)
      .font('Helvetica-Bold')
      .text(amtStr, 420, currentY, { width: 130, align: 'right' });

    currentY += 13;

    // Subtitle meta line
    doc
      .fillColor('#6b7280')
      .fontSize(8)
      .font('Helvetica')
      .text(`Paid by ${payerName} on ${dateStr} · Split equally among ${t.splits?.length || 0} members`, 40, currentY);

    currentY += 18;
  });

  // Footer on bottom of current page
  doc.fontSize(8).fillColor('#9ca3af').text('UnitySplit Financial Engine · Automated Audit Report', 40, 780, { align: 'center' });

  doc.end();
}

module.exports = { generateCsvExport, streamPdfReport };
