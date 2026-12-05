/**
 * API Communication Layer (fetch() ready for Java Spring Boot REST API)
 * Falls back cleanly to in-memory AppState until the Java backend is connected.
 */
const ApiService = {
  async request(endpoint, options = {}, mockHandler) {
    if (APP_CONFIG.TRY_LIVE_BACKEND) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), APP_CONFIG.REQUEST_TIMEOUT_MS);

      try {
        const response = await fetch(`${APP_CONFIG.API_BASE_URL}${endpoint}`, {
          headers: { "Content-Type": "application/json", ...(options.headers || {}) },
          signal: controller.signal,
          ...options
        });
        clearTimeout(timeoutId);
        window.AppState.backendMode = "live";

        if (!response.ok) {
          const errText = await response.text();
          let errMsg = errText || `HTTP ${response.status}`;
          try {
            const parsed = JSON.parse(errText);
            const lang = window.AppState ? window.AppState.lang : "en";
            errMsg = (lang === "ta" && parsed.messageTa) ? parsed.messageTa : (parsed.message || errMsg);
          } catch (_) {
            // Non-JSON error response; keep errText
          }
          throw new Error(errMsg);
        }
        window.AppState.backendMode = "live";
        return response.status === 204 ? null : await response.json();
      } catch (err) {
        clearTimeout(timeoutId);
        // Only fall back on network/timeout errors, not explicit server 4xx/5xx validation errors
        if (window.AppState.backendMode === "live" || !APP_CONFIG.USE_MOCK_FALLBACK) throw err;
        window.AppState.backendMode = "fallback";
      }
    } else if (window.AppState.backendMode !== "fallback") {
      window.AppState.backendMode = "demo";
    }

    return mockHandler();
  },

  async checkHealth() {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), APP_CONFIG.REQUEST_TIMEOUT_MS);
    try {
      const response = await fetch(`${APP_CONFIG.API_BASE_URL}${APP_CONFIG.ENDPOINTS.HEALTH}`, {
        method: "GET",
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (err) {
      clearTimeout(timeoutId);
      throw err;
    }
  },

  async getProducts() {
    const list = await this.request(APP_CONFIG.ENDPOINTS.PRODUCTS, { method: "GET" }, () => {
      return [...window.AppState.products];
    });
    if (window.AppState.backendMode === "live" && Array.isArray(list)) {
      window.AppState.products = list;
    }
    return list;
  },

  async createProduct(productData) {
    const created = await this.request(
      APP_CONFIG.ENDPOINTS.PRODUCTS,
      { method: "POST", body: JSON.stringify(productData) },
      () => {
        const nextId = window.AppState.products.reduce((max, p) => Math.max(max, p.id), 0) + 1;
        const item = { id: nextId, ...productData };
        window.AppState.products.push(item);
        return item;
      }
    );
    if (window.AppState.backendMode === "live" && created) {
      window.AppState.products.push(created);
    }
    return created;
  },

  async updateProduct(id, productData) {
    const updated = await this.request(
      `${APP_CONFIG.ENDPOINTS.PRODUCTS}/${id}`,
      { method: "PUT", body: JSON.stringify(productData) },
      () => {
        const idx = window.AppState.products.findIndex((p) => p.id === id);
        if (idx === -1) throw new Error("Product not found");
        window.AppState.products[idx] = { ...window.AppState.products[idx], ...productData, id };
        return window.AppState.products[idx];
      }
    );
    if (window.AppState.backendMode === "live" && updated) {
      const idx = window.AppState.products.findIndex((p) => p.id === id);
      if (idx !== -1) window.AppState.products[idx] = updated;
    }
    return updated;
  },

  async deleteProduct(id) {
    await this.request(
      `${APP_CONFIG.ENDPOINTS.PRODUCTS}/${id}`,
      { method: "DELETE" },
      () => {
        window.AppState.products = window.AppState.products.filter((p) => p.id !== id);
        return true;
      }
    );
    if (window.AppState.backendMode === "live") {
      window.AppState.products = window.AppState.products.filter((p) => p.id !== id);
    }
    return true;
  },

  async getBudgetRecommendations(budget, category = "All") {
    const query = `?amount=${encodeURIComponent(budget)}&category=${encodeURIComponent(category)}`;
    return this.request(
      `${APP_CONFIG.ENDPOINTS.BUDGET_RECOMMEND}${query}`,
      { method: "GET" },
      () => {
        return window.AppState.products
          .filter((p) => isProductAvailable(p) && p.price <= budget && (category === "All" || p.category === category))
          .sort((a, b) => b.price - a.price);
      }
    );
  },

  async getAlternatives(productId) {
    return this.request(
      `${APP_CONFIG.ENDPOINTS.ALTERNATIVES}/${productId}`,
      { method: "GET" },
      () => {
        const source = window.AppState.products.find((p) => p.id === Number(productId));
        if (!source) return [];
        return window.AppState.products
          .filter((p) => p.id !== source.id && isProductAvailable(p))
          .map((p) => {
            const sameCategoryBoost = p.category === source.category ? 0 : 100;
            const priceDiff = Math.abs(p.price - source.price);
            return { product: p, score: sameCategoryBoost + priceDiff };
          })
          .sort((a, b) => a.score - b.score)
          .slice(0, 4)
          .map((entry) => entry.product);
      }
    );
  },

  async getCombos() {
    const combos = await this.request(APP_CONFIG.ENDPOINTS.COMBOS, { method: "GET" }, () => {
      return window.AppState.combos.map((combo) => {
        const items = combo.productIds
          .map((pid) => window.AppState.products.find((p) => p.id === pid))
          .filter(Boolean);
        const originalPrice = items.reduce((sum, item) => sum + item.price, 0);
        const comboPrice = Math.max(1, originalPrice - combo.discountAmount);
        const maxAvailable = items.length === combo.productIds.length && items.every(isProductAvailable)
          ? Math.min(...items.map((item) => item.stock))
          : 0;
        return { ...combo, items, originalPrice, comboPrice, maxAvailable };
      });
    });
    if (window.AppState.backendMode === "live" && Array.isArray(combos)) {
      window.AppState.combos = combos;
    }
    return combos;
  },

  async simulateQrDemo(payload) {
    return this.request(
      APP_CONFIG.ENDPOINTS.QR_DEMO,
      { method: "POST", body: JSON.stringify(payload) },
      () => ({
        qrReference: `QR-DEMO-${Date.now().toString().slice(-6)}`,
        upiDemoId: "smartvend.demo@upi",
        amount: payload.amount,
        status: payload.simulateSuccess ? "SUCCESS" : "FAILED",
        demoOnly: true
      })
    );
  },

  async calculateCoins(payload) {
    return this.request(
      APP_CONFIG.ENDPOINTS.COIN_CALCULATE,
      { method: "POST", body: JSON.stringify(payload) },
      () => {
        const totalInserted = (payload.insertedCoins || []).reduce((s, v) => s + v, 0);
        const sufficient = totalInserted >= payload.amountDue;
        return {
          amountDue: payload.amountDue,
          totalInserted,
          remaining: sufficient ? 0 : payload.amountDue - totalInserted,
          changeReturned: sufficient ? totalInserted - payload.amountDue : 0,
          sufficient
        };
      }
    );
  },

  async getSlots() {
    return this.request(APP_CONFIG.ENDPOINTS.SLOTS, { method: "GET" }, () => {
      return window.AppState.products.map((p) => ({
        slotCode: p.slot,
        productId: p.id,
        productNameEn: p.nameEn,
        productNameTa: p.nameTa,
        price: p.price,
        availableQuantity: p.stock,
        available: isProductAvailable(p),
        expired: isProductExpired(p)
      }));
    });
  },

  async getOptimalBudgetBasket(amount) {
    return this.request(
      `${APP_CONFIG.ENDPOINTS.BUDGET_BASKET}?amount=${encodeURIComponent(amount)}`,
      { method: "GET" },
      () => ({ budget: amount, recommendedItems: [], totalPrice: 0, remainingBalance: amount })
    );
  },

  async getReceiptByTxnId(txnId) {
    return this.request(
      `${APP_CONFIG.ENDPOINTS.TRANSACTIONS}/${encodeURIComponent(txnId)}/receipt`,
      { method: "GET" },
      () => window.AppState.transactions.find((tx) => tx.txnId === txnId) || null
    );
  },

  async checkout(payload) {
    const receipt = await this.request(
      APP_CONFIG.ENDPOINTS.CHECKOUT,
      { method: "POST", body: JSON.stringify(payload) },
      () => {
        const { type, id, quantity, amountPaid, paymentMethod } = payload;

        if (type === "product") {
          const product = window.AppState.products.find((p) => p.id === id);
          if (!product) throw new Error("Selected product no longer exists.");
          if (isProductExpired(product)) throw new Error("OutOfStock / Expired: Item cannot be vended.");
          if (product.stock < quantity) throw new Error("OutOfStockException: Insufficient stock.");

          const total = product.price * quantity;
          if (amountPaid < total) throw new Error("Insufficient payment amount inserted.");

          product.stock -= quantity;
          const localReceipt = {
            txnId: `TXN-${Date.now().toString().slice(-6)}`,
            itemId: product.id,
            itemType: "product",
            slot: product.slot,
            itemNameEn: product.nameEn,
            itemNameTa: product.nameTa,
            category: product.category,
            quantity,
            unitPrice: product.price,
            discount: 0,
            totalPrice: total,
            amountPaid,
            changeReturned: amountPaid - total,
            paymentMethod,
            timestamp: new Date().toISOString()
          };
          window.AppState.transactions.unshift(localReceipt);
          return localReceipt;
        }

        // Combo checkout
        const combos = window.AppState.combos;
        const combo = combos.find((c) => c.id === id);
        if (!combo) throw new Error("Combo not found.");

        const items = combo.productIds.map((pid) => window.AppState.products.find((p) => p.id === pid));
        if (items.some((item) => !item || !isProductAvailable(item) || item.stock < quantity)) {
          throw new Error("One or more combo items are out of stock or expired.");
        }

        const originalUnit = items.reduce((s, i) => s + i.price, 0);
        const unitPrice = Math.max(1, originalUnit - combo.discountAmount);
        const total = unitPrice * quantity;
        if (amountPaid < total) throw new Error("Insufficient payment amount inserted.");

        items.forEach((item) => {
          item.stock -= quantity;
        });

        const localReceipt = {
          txnId: `TXN-${Date.now().toString().slice(-6)}`,
          itemId: combo.id,
          itemType: "combo",
          slot: items.map((i) => i.slot).join("+"),
          itemNameEn: combo.nameEn,
          itemNameTa: combo.nameTa,
          category: "Combos",
          quantity,
          unitPrice: originalUnit,
          discount: combo.discountAmount * quantity,
          totalPrice: total,
          amountPaid,
          changeReturned: amountPaid - total,
          paymentMethod,
          timestamp: new Date().toISOString()
        };
        window.AppState.transactions.unshift(localReceipt);
        return localReceipt;
      }
    );
    if (window.AppState.backendMode === "live" && receipt) {
      await this.getProducts();
      await this.getTransactions();
    }
    return receipt;
  },

  async getTransactions() {
    const txns = await this.request(APP_CONFIG.ENDPOINTS.TRANSACTIONS, { method: "GET" }, () => {
      return [...window.AppState.transactions];
    });
    if (window.AppState.backendMode === "live" && Array.isArray(txns)) {
      window.AppState.transactions = txns;
    }
    return txns;
  },

  async getAlerts(lowStockThreshold, expiryWarningDays) {
    return this.request(
      `${APP_CONFIG.ENDPOINTS.ADMIN_ALERTS}?lowStock=${lowStockThreshold}&expiryDays=${expiryWarningDays}`,
      { method: "GET" },
      () => {
        const products = window.AppState.products;
        const lowStock = products.filter((p) => p.stock <= lowStockThreshold);
        const expiryAlerts = products
          .map((p) => ({ product: p, daysLeft: daysUntilExpiry(p.expiryDate) }))
          .filter((entry) => entry.daysLeft <= expiryWarningDays)
          .sort((a, b) => a.daysLeft - b.daysLeft);
        return { lowStock, expiryAlerts };
      }
    );
  },

  async getAnalytics() {
    return this.request(APP_CONFIG.ENDPOINTS.ADMIN_ANALYTICS, { method: "GET" }, () => {
      const txns = window.AppState.transactions;
      const totalRevenue = txns.reduce((sum, tx) => sum + tx.totalPrice, 0);
      const totalTransactions = txns.length;
      const totalUnitsSold = txns.reduce((sum, tx) => sum + tx.quantity, 0);
      const avgOrderValue = totalTransactions ? Math.round(totalRevenue / totalTransactions) : 0;

      const byProduct = {};
      const byCategory = {};
      let coinCount = 0;
      let qrCount = 0;

      txns.forEach((tx) => {
        const pKey = tx.itemNameEn;
        if (!byProduct[pKey]) {
          byProduct[pKey] = { nameEn: tx.itemNameEn, nameTa: tx.itemNameTa, units: 0, revenue: 0 };
        }
        byProduct[pKey].units += tx.quantity;
        byProduct[pKey].revenue += tx.totalPrice;

        const cKey = tx.category || "Other";
        if (!byCategory[cKey]) byCategory[cKey] = { category: cKey, revenue: 0, units: 0 };
        byCategory[cKey].revenue += tx.totalPrice;
        byCategory[cKey].units += tx.quantity;

        if (tx.paymentMethod === "QR_DEMO") qrCount += 1;
        else coinCount += 1;
      });

      const bestSellers = Object.values(byProduct).sort((a, b) => b.units - a.units || b.revenue - a.revenue);
      const categoryBreakdown = Object.values(byCategory).sort((a, b) => b.revenue - a.revenue);

      return {
        totalRevenue,
        totalTransactions,
        totalUnitsSold,
        avgOrderValue,
        bestSellers,
        categoryBreakdown,
        paymentSplit: { coinCount, qrCount }
      };
    });
  }
};
