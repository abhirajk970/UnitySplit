/**
 * OCR.space Receipt Extraction Service.
 *
 * Utilizes the free OCR.space REST API to parse raw text from receipt images,
 * and processes it using regex heuristic rules to extract merchant, totals, and line items.
 *
 * Falls back to public API key 'helloworld' if OCR_SPACE_API_KEY is not defined.
 */

/**
 * Parse a decimal number to integer minor units (paise).
 */
function toMinorUnits(val) {
  if (val == null || isNaN(Number(val))) return null;
  return Math.round(Number(val) * 100);
}

/**
 * Process a receipt from a Cloudinary URL using the OCR.space API.
 *
 * @param {string} cloudinaryUrl - Public URL of the uploaded receipt image/PDF
 */
async function processReceiptFromUrl(cloudinaryUrl) {
  try {
    const apikey = process.env.OCR_SPACE_API_KEY || 'helloworld';

    const params = new URLSearchParams();
    params.append('apikey', apikey);
    params.append('url', cloudinaryUrl);
    params.append('isOverlayRequired', 'false');
    params.append('language', 'eng');
    params.append('isTable', 'true');

    const res = await fetch('https://api.ocr.space/parse/image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params
    });

    if (!res.ok) {
      throw new Error(`OCR.space API responded with status ${res.status}`);
    }

    const data = await res.json();

    if (data.IsErroredOnProcessing || !data.ParsedResults || data.ParsedResults.length === 0) {
      const errMsg = data.ErrorMessage ? data.ErrorMessage.join(', ') : 'Unknown error during OCR processing';
      throw new Error(errMsg);
    }

    const parsedText = data.ParsedResults[0].ParsedText || '';
    const lines = parsedText
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(line => line.length > 0);

    if (lines.length === 0) {
      throw new Error('No text detected in receipt image.');
    }

    // Heuristics 1: Merchant Name (usually the first line)
    const merchant = lines[0] || 'Unknown Merchant';

    // Heuristics 2: Date
    let receiptDate = new Date();
    const datePattern = /\b(\d{1,2})[\/\.-](\d{1,2})[\/\.-](\d{2,4})\b/;
    const isoDatePattern = /\b(\d{4})[-](\d{2})[-](\d{2})\b/;

    for (const line of lines) {
      let match = isoDatePattern.exec(line);
      if (match) {
        receiptDate = new Date(match[0]);
        break;
      }
      match = datePattern.exec(line);
      if (match) {
        receiptDate = new Date(match[0]);
        if (isNaN(receiptDate.getTime())) {
          receiptDate = new Date();
        } else {
          break;
        }
      }
    }

    // Heuristics 3: Totals
    let totalDecimal = null;
    let taxDecimal = null;
    let subtotalDecimal = null;
    const decimalRegex = /(\d+[\.,]\d{2})\b/;

    for (const line of lines) {
      const lower = line.toLowerCase();
      const match = decimalRegex.exec(line);
      if (match) {
        const val = parseFloat(match[1].replace(',', '.'));
        if (lower.includes('grand total') || (lower.includes('total') && !lower.includes('subtotal') && !lower.includes('items'))) {
          totalDecimal = val;
        } else if (lower.includes('tax') || lower.includes('gst') || lower.includes('vat')) {
          taxDecimal = val;
        } else if (lower.includes('subtotal') || lower.includes('sub-total')) {
          subtotalDecimal = val;
        }
      }
    }

    // Fallback: If no explicit total found, grab the largest decimal number
    if (totalDecimal === null) {
      let maxVal = 0;
      for (const line of lines) {
        const match = decimalRegex.exec(line);
        if (match) {
          const val = parseFloat(match[1].replace(',', '.'));
          if (val > maxVal) maxVal = val;
        }
      }
      totalDecimal = maxVal > 0 ? maxVal : null;
    }

    if (subtotalDecimal === null && totalDecimal !== null) {
      subtotalDecimal = totalDecimal - (taxDecimal || 0);
    }

    // Heuristics 4: Line Items
    const items = [];
    const ignoreKeywords = [
      'total', 'tax', 'vat', 'gst', 'subtotal', 'discount', 'cash', 'card',
      'change', 'balance', 'items', 'qty', 'date', 'time', 'tel', 'phone',
      'gpay', 'merchant', 'visa', 'mastercard', 'payment', 'invoice', 'bill'
    ];

    for (const line of lines) {
      const lower = line.toLowerCase();
      if (ignoreKeywords.some(kw => lower.includes(kw))) continue;

      const itemMatch = /^(.+?)\s+(\d+[\.,]\d{2})\s*$/.exec(line);
      if (itemMatch) {
        const desc = itemMatch[1].trim();
        const val = parseFloat(itemMatch[2].replace(',', '.'));
        if (val > 0 && desc.length > 2) {
          items.push({
            description: desc,
            amountMinor: Math.round(val * 100),
            confidence: 'MEDIUM',
            assignedTo: []
          });
        }
      }
    }

    const warnings = [];
    if (!totalDecimal) {
      warnings.push('Could not extract a reliable total. Please enter the amount manually.');
    }

    return {
      merchant,
      receiptDate,
      currency: 'INR',
      subtotalMinor: toMinorUnits(subtotalDecimal),
      taxMinor: toMinorUnits(taxDecimal),
      discountMinor: 0,
      totalMinor: toMinorUnits(totalDecimal),
      confidence: totalDecimal ? 'MEDIUM' : 'LOW',
      extractionWarnings: warnings,
      items,
      rawMindeeResponse: data, // mapped to match standard schema expectation
    };

  } catch (error) {
    console.error('OCR.space extraction error:', error);
    // Fallback: return default/empty structured object so the user can enter details manually on review page
    return {
      merchant: 'Unknown Merchant',
      receiptDate: new Date(),
      currency: 'INR',
      subtotalMinor: 0,
      taxMinor: 0,
      discountMinor: 0,
      totalMinor: 0,
      confidence: 'LOW',
      extractionWarnings: [`OCR parsing failed: ${error.message || 'Unknown error'}. Please enter details manually.`],
      items: [],
      rawMindeeResponse: {},
    };
  }
}

module.exports = { processReceiptFromUrl };
