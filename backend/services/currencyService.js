/**
 * Currency & Foreign Exchange Service
 *
 * Utilizes the free, open-source Frankfurter API (https://api.frankfurter.app)
 * to fetch live daily exchange rates with zero API key requirements.
 * Caches rates in-memory for 24 hours.
 */

const SUPPORTED_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD'];
let rateCache = null;
let lastFetchedAt = 0;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// Fallback rates against EUR if network request fails
const FALLBACK_RATES = {
  EUR: 1,
  USD: 1.08,
  INR: 90.5,
  GBP: 0.85,
  JPY: 165.0,
  AUD: 1.62,
  CAD: 1.46,
};

async function fetchLatestRates() {
  const now = Date.now();
  if (rateCache && now - lastFetchedAt < CACHE_TTL_MS) {
    return rateCache;
  }

  try {
    const res = await fetch('https://api.frankfurter.app/latest?from=EUR');
    if (res.ok) {
      const data = await res.json();
      if (data && data.rates) {
        rateCache = { EUR: 1, ...data.rates };
        lastFetchedAt = now;
        return rateCache;
      }
    }
  } catch (error) {
    console.warn('⚠️ Currency FX API unreachable, using cached/fallback rates:', error.message);
  }

  rateCache = rateCache || FALLBACK_RATES;
  return rateCache;
}

/**
 * Convert minor units from one currency to another base currency.
 * @param {number} amountMinor - Amount in minor units (e.g. 1000 = $10.00)
 * @param {string} fromCurrency - e.g. 'USD'
 * @param {string} toCurrency - e.g. 'INR'
 * @returns {Promise<{ convertedMinor: number, exchangeRate: number }>}
 */
async function convertCurrency(amountMinor, fromCurrency = 'INR', toCurrency = 'INR') {
  if (fromCurrency === toCurrency || !amountMinor) {
    return { convertedMinor: amountMinor, exchangeRate: 1.0 };
  }

  const rates = await fetchLatestRates();
  const fromRate = rates[fromCurrency] || 1;
  const toRate = rates[toCurrency] || 1;

  // Rate ratio from -> to
  const exchangeRate = toRate / fromRate;
  const convertedMinor = Math.round(amountMinor * exchangeRate);

  return { convertedMinor, exchangeRate };
}

module.exports = {
  SUPPORTED_CURRENCIES,
  convertCurrency,
  fetchLatestRates,
};
