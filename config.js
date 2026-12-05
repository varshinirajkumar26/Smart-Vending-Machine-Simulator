/**
 * Application Configuration & Shared Formatters
 * Prepared for future Java Spring Boot REST API integration.
 */
const APP_CONFIG = {
  API_BASE_URL: "http://localhost:8080/api",
  TRY_LIVE_BACKEND: true, // Automatically connects to Spring Boot at localhost:8080 when running
  USE_MOCK_FALLBACK: true,
  REQUEST_TIMEOUT_MS: 2500,
  CURRENCY_SYMBOL: "₹",
  DEFAULT_LOW_STOCK_THRESHOLD: 5,
  DEFAULT_EXPIRY_WARNING_DAYS: 7,
  ENDPOINTS: {
    HEALTH: "/health",
    PRODUCTS: "/products",
    SLOTS: "/slots",
    COMBOS: "/combos",
    BUDGET_RECOMMEND: "/recommendations/budget",
    BUDGET_BASKET: "/recommendations/budget/basket",
    ALTERNATIVES: "/recommendations/alternatives",
    COIN_CALCULATE: "/payments/coin/calculate",
    QR_DEMO: "/payments/qr-demo",
    CHECKOUT: "/transactions/checkout",
    TRANSACTIONS: "/transactions",
    ADMIN_ALERTS: "/admin/alerts",
    ADMIN_ANALYTICS: "/admin/analytics"
  }
};

function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return `${APP_CONFIG.CURRENCY_SYMBOL}${num.toFixed(0)}`;
}

function addDaysISO(daysOffset) {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return date.toISOString().split("T")[0];
}

function daysUntilExpiry(expiryDateStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(expiryDateStr + "T00:00:00");
  return Math.ceil((target - today) / (1000 * 60 * 60 * 24));
}

function formatDateTime(isoString) {
  const d = new Date(isoString);
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
