/**
 * Application Bootstrap, Navigation Router, Event Bindings & Language Switcher
 */
window.App = {
  VALID_VIEWS: ["home", "catalogue", "recommendations", "combos", "payment", "receipt", "history", "admin"],

  async init() {
    applyStaticTranslations();
    this.bindEvents();

    if (APP_CONFIG.TRY_LIVE_BACKEND) {
      await this.connectToBackend(false);
    } else {
      window.AppState.backendMode = "demo";
      this.updateBackendStatusIndicator();
    }

    const initialHash = window.location.hash.replace("#", "");
    const startView = this.VALID_VIEWS.includes(initialHash) ? initialHash : "home";
    this.navigateTo(startView, false);
    await this.refreshAll();
  },

  async connectToBackend(showFeedback = true) {
    const statusText = document.getElementById("backendStatusText");
    const btn = document.getElementById("connectBackendBtn");
    if (statusText) statusText.textContent = t("statusConnecting");
    if (btn) btn.disabled = true;

    try {
      await ApiService.checkHealth();
      APP_CONFIG.TRY_LIVE_BACKEND = true;
      window.AppState.backendMode = "live";
      await ApiService.getProducts();
      await ApiService.getTransactions();
      await this.refreshAll();
      if (showFeedback) {
        this.showToast(t("statusLiveMode"));
      }
    } catch (_) {
      APP_CONFIG.TRY_LIVE_BACKEND = false;
      window.AppState.backendMode = "fallback";
      await this.refreshAll();
      if (showFeedback) {
        this.showToast(t("statusFallbackMode"), true);
      }
    } finally {
      if (btn) btn.disabled = false;
    }
  },

  async refreshAll() {
    CustomerModule.renderAll();
    await AdminModule.renderAll();
    this.updateBackendStatusIndicator();
  },

  updateBackendStatusIndicator() {
    const statusText = document.getElementById("backendStatusText");
    const dot = document.getElementById("backendStatusDot");
    const badge = document.getElementById("backendStatusBadge");
    const btn = document.getElementById("connectBackendBtn");
    if (!statusText) return;

    const mode = window.AppState.backendMode;
    if (dot) {
      dot.classList.toggle("live", mode === "live");
      dot.classList.toggle("offline", mode === "fallback");
    }

    if (mode === "live") {
      statusText.textContent = t("statusLiveMode");
      if (badge) {
        badge.textContent = t("badgeConnected");
        badge.className = "pill pill-success";
      }
      if (btn) {
        btn.textContent = t("disconnectBackendBtn");
        btn.className = "btn btn-outline btn-sm";
      }
    } else if (mode === "fallback") {
      statusText.textContent = t("statusFallbackMode");
      if (badge) {
        badge.textContent = t("badgeOffline");
        badge.className = "pill pill-danger";
      }
      if (btn) {
        btn.textContent = t("connectBackendBtn");
        btn.className = "btn btn-sage btn-sm";
      }
    } else {
      statusText.textContent = t("statusDemoMode");
      if (badge) {
        badge.textContent = t("badgeDemo");
        badge.className = "pill pill-coffee";
      }
      if (btn) {
        btn.textContent = t("connectBackendBtn");
        btn.className = "btn btn-sage btn-sm";
      }
    }
  },

  navigateTo(viewName, updateHash = true) {
    const target = this.VALID_VIEWS.includes(viewName) ? viewName : "home";
    window.AppState.currentView = target;

    document.querySelectorAll(".view-section").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `view-${target}`);
    });

    document.querySelectorAll(".main-nav .nav-link").forEach((link) => {
      link.classList.toggle("active", link.dataset.nav === target);
    });

    // Close mobile menu drawer
    document.getElementById("mainNav")?.classList.remove("open");
    document.getElementById("menuToggle")?.setAttribute("aria-expanded", "false");

    if (target !== "payment") {
      CustomerModule.stopQrCountdown();
    } else {
      CustomerModule.renderPayment();
    }

    if (updateHash) {
      history.replaceState(null, "", `#${target}`);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  },

  setLanguage(lang) {
    window.AppState.lang = lang === "ta" ? "ta" : "en";
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.lang === window.AppState.lang);
    });
    applyStaticTranslations();
    this.refreshAll();
  },

  showToast(message, isError = false) {
    const container = document.getElementById("toastContainer");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = `toast ${isError ? "error" : ""}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3200);
  },

  bindEvents() {
    // Global nav links
    document.querySelectorAll("[data-nav]").forEach((el) => {
      el.addEventListener("click", (e) => {
        e.preventDefault();
        this.navigateTo(el.dataset.nav);
      });
    });

    window.addEventListener("hashchange", () => {
      const hashView = window.location.hash.replace("#", "");
      if (this.VALID_VIEWS.includes(hashView)) {
        this.navigateTo(hashView, false);
      }
    });

    // Mobile drawer toggle
    const menuToggle = document.getElementById("menuToggle");
    const mainNav = document.getElementById("mainNav");
    if (menuToggle && mainNav) {
      menuToggle.addEventListener("click", () => {
        const isOpen = mainNav.classList.toggle("open");
        menuToggle.setAttribute("aria-expanded", String(isOpen));
      });
    }

    // Tamil / English Language Switch
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => this.setLanguage(btn.dataset.lang));
    });

    // Connect / Disconnect Spring Boot Backend (http://localhost:8080)
    document.getElementById("connectBackendBtn")?.addEventListener("click", async () => {
      if (window.AppState.backendMode === "live") {
        APP_CONFIG.TRY_LIVE_BACKEND = false;
        window.AppState.backendMode = "demo";
        await this.refreshAll();
        this.showToast(t("statusDemoMode"));
      } else {
        await this.connectToBackend(true);
      }
    });

    // Home quick budget jump
    document.querySelectorAll(".quick-budget-jump").forEach((btn) => {
      btn.addEventListener("click", () => {
        const budgetInput = document.getElementById("budgetInput");
        if (budgetInput) budgetInput.value = btn.dataset.budget;
        CustomerModule.runBudgetRecommendation();
        this.navigateTo("recommendations");
      });
    });

    // Catalogue Search, Sort, Availability & Reset
    document.getElementById("catalogueSearch")?.addEventListener("input", (e) => {
      window.AppState.catalogueSearch = e.target.value;
      CustomerModule.renderCatalogue();
    });
    document.getElementById("catalogueSort")?.addEventListener("change", (e) => {
      window.AppState.catalogueSort = e.target.value;
      CustomerModule.renderCatalogue();
    });
    document.getElementById("availableOnlyToggle")?.addEventListener("change", (e) => {
      window.AppState.availableOnly = e.target.checked;
      CustomerModule.renderCatalogue();
    });
    document.getElementById("resetCatalogueFilters")?.addEventListener("click", () => {
      window.AppState.catalogueSearch = "";
      window.AppState.catalogueCategory = "All";
      window.AppState.catalogueSort = "slot";
      window.AppState.availableOnly = false;
      document.getElementById("catalogueSearch").value = "";
      document.getElementById("catalogueSort").value = "slot";
      document.getElementById("availableOnlyToggle").checked = false;
      CustomerModule.renderCategoryChips();
      CustomerModule.renderCatalogue();
    });

    // Budget & Alternative Recommendations
    document.getElementById("budgetForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      CustomerModule.runBudgetRecommendation();
    });
    document.querySelectorAll(".budget-preset").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("budgetInput").value = btn.dataset.amount;
        CustomerModule.runBudgetRecommendation();
      });
    });
    document.getElementById("budgetCategorySelect")?.addEventListener("change", () => {
      CustomerModule.runBudgetRecommendation();
    });
    document.getElementById("altSourceSelect")?.addEventListener("change", () => {
      CustomerModule.runAlternativeFinder();
    });

    // Payment Quantity Steppers
    document.getElementById("qtyMinus")?.addEventListener("click", () => {
      if (window.AppState.selectedCheckout && window.AppState.selectedCheckout.qty > 1) {
        window.AppState.selectedCheckout.qty -= 1;
        CustomerModule.renderPayment();
      }
    });
    document.getElementById("qtyPlus")?.addEventListener("click", () => {
      const details = CustomerModule.getCheckoutDetails();
      if (details && window.AppState.selectedCheckout.qty < details.maxQty) {
        window.AppState.selectedCheckout.qty += 1;
        CustomerModule.renderPayment();
      }
    });

    // Payment Tabs (Coin Simulation vs QR Demo)
    document.querySelectorAll(".pay-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.payTab;
        document.querySelectorAll(".pay-tab").forEach((b) => b.classList.toggle("active", b === tab));
        document.getElementById("payPanelCoin").classList.toggle("hidden", target !== "coin");
        document.getElementById("payPanelQr").classList.toggle("hidden", target !== "qr");
        if (target === "qr") CustomerModule.startQrCountdown();
        else CustomerModule.stopQrCountdown();
      });
    });

    // Coin Pad & Manual Coin Insert
    document.querySelectorAll(".coin-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.AppState.insertedCoins.push(Number(btn.dataset.coin));
        CustomerModule.clearCoinFeedback();
        CustomerModule.renderPayment();
      });
    });

    document.getElementById("addManualCoinBtn")?.addEventListener("click", () => {
      const input = document.getElementById("manualCoinInput");
      const val = Number(input.value);
      if (val > 0) {
        window.AppState.manualCoinTotal += Math.round(val);
        input.value = "";
        CustomerModule.clearCoinFeedback();
        CustomerModule.renderPayment();
      }
    });

    document.getElementById("clearCoinsBtn")?.addEventListener("click", () => {
      const refunded = CustomerModule.getTotalInserted();
      window.AppState.insertedCoins = [];
      window.AppState.manualCoinTotal = 0;
      CustomerModule.renderPayment();
      if (refunded > 0) {
        CustomerModule.showCoinFeedback(
          window.AppState.lang === "ta"
            ? `திரும்பப் பெறப்பட்ட நாணயங்கள்: ${formatCurrency(refunded)}`
            : `Coins returned: ${formatCurrency(refunded)}`
        );
      }
    });

    document.getElementById("confirmCoinPayBtn")?.addEventListener("click", () => {
      CustomerModule.processPayment("COIN");
    });

    // QR Demo Simulation Controls
    document.getElementById("simulateQrSuccessBtn")?.addEventListener("click", () => {
      CustomerModule.processPayment("QR_DEMO");
    });
    document.getElementById("simulateQrFailBtn")?.addEventListener("click", () => {
      CustomerModule.showQrFeedback(
        window.AppState.lang === "ta"
          ? "டெமோ கட்டணம் ரத்து செய்யப்பட்டது அல்லது தோல்வியடைந்தது. மீண்டும் முயற்சிக்கவும்."
          : "Demo QR payment cancelled/failed. No amount charged — please retry or use coin simulation.",
        true
      );
    });
    document.getElementById("backToCoinBtn")?.addEventListener("click", () => {
      document.querySelector('.pay-tab[data-pay-tab="coin"]')?.click();
    });

    // Receipt Print & History Filters
    document.getElementById("printReceiptBtn")?.addEventListener("click", () => window.print());
    document.getElementById("historySearch")?.addEventListener("input", () => CustomerModule.renderHistory());
    document.getElementById("historyMethodFilter")?.addEventListener("change", () => CustomerModule.renderHistory());

    // Admin Sub-Tabs
    document.querySelectorAll(".admin-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.adminTab;
        window.AppState.adminTab = target;
        document.querySelectorAll(".admin-tab").forEach((tEl) => tEl.classList.toggle("active", tEl === tab));
        document.getElementById("adminPanelProducts").classList.toggle("hidden", target !== "products");
        document.getElementById("adminPanelLowstock").classList.toggle("hidden", target !== "lowstock");
        document.getElementById("adminPanelExpiry").classList.toggle("hidden", target !== "expiry");
        document.getElementById("adminPanelAnalytics").classList.toggle("hidden", target !== "analytics");
      });
    });

    document.getElementById("adminProductSearch")?.addEventListener("input", () => AdminModule.renderProductTable());
    document.getElementById("lowStockThresholdInput")?.addEventListener("change", (e) => {
      window.AppState.lowStockThreshold = Math.max(1, Number(e.target.value) || 5);
      this.refreshAll();
    });
    document.getElementById("expiryWindowInput")?.addEventListener("change", (e) => {
      window.AppState.expiryWarningDays = Math.max(1, Number(e.target.value) || 7);
      this.refreshAll();
    });

    // Modals
    document.getElementById("openAddProductBtn")?.addEventListener("click", () => AdminModule.openProductModal(null));
    document.getElementById("closeProductModal")?.addEventListener("click", () => {
      document.getElementById("productModal").classList.add("hidden");
    });
    document.getElementById("cancelProductModal")?.addEventListener("click", () => {
      document.getElementById("productModal").classList.add("hidden");
    });
    document.getElementById("productForm")?.addEventListener("submit", (e) => AdminModule.saveProductForm(e));

    document.getElementById("closeAltModal")?.addEventListener("click", () => {
      document.getElementById("alternativeModal").classList.add("hidden");
    });

    // Backdrop click closes modals
    ["alternativeModal", "productModal"].forEach((id) => {
      const modal = document.getElementById(id);
      modal?.addEventListener("click", (e) => {
        if (e.target === modal) modal.classList.add("hidden");
      });
    });
  }
};

document.addEventListener("DOMContentLoaded", () => {
  window.App.init();
});
