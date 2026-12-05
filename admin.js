/**
 * Admin Dashboard: Product CRUD, Low Stock Alerts, Expiry Date Alerts & Sales Analytics
 */
const AdminModule = {
  async renderAll() {
    const alerts = await ApiService.getAlerts(
      window.AppState.lowStockThreshold,
      window.AppState.expiryWarningDays
    );
    const analytics = await ApiService.getAnalytics();

    this.updateAlertBadges(alerts);
    this.renderKpis(alerts, analytics);
    this.renderProductTable();
    this.renderLowStockAlerts(alerts.lowStock);
    this.renderExpiryAlerts(alerts.expiryAlerts);
    this.renderAnalytics(analytics);
  },

  updateAlertBadges(alerts) {
    const totalAlerts = alerts.lowStock.length + alerts.expiryAlerts.length;
    const navBadge = document.getElementById("adminAlertBadge");
    const lowCountEl = document.getElementById("lowStockTabCount");
    const expCountEl = document.getElementById("expiryTabCount");

    if (lowCountEl) lowCountEl.textContent = alerts.lowStock.length;
    if (expCountEl) expCountEl.textContent = alerts.expiryAlerts.length;
    if (navBadge) {
      navBadge.textContent = totalAlerts;
      navBadge.classList.toggle("hidden", totalAlerts === 0);
    }
  },

  renderKpis(alerts, analytics) {
    const grid = document.getElementById("adminKpiGrid");
    if (!grid) return;

    const totalStock = window.AppState.products.reduce((sum, p) => sum + p.stock, 0);
    const totalAlerts = alerts.lowStock.length + alerts.expiryAlerts.length;

    grid.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">${t("colTotal")} (${t("navHistory")})</div>
        <div class="kpi-value">${formatCurrency(analytics.totalRevenue)}</div>
        <div class="kpi-sub">${analytics.totalTransactions} transactions</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${t("colProduct")}</div>
        <div class="kpi-value">${window.AppState.products.length}</div>
        <div class="kpi-sub">${totalStock} total units stocked</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${t("adminTabLowStock")}</div>
        <div class="kpi-value">${alerts.lowStock.length}</div>
        <div class="kpi-sub">Threshold ≤ ${window.AppState.lowStockThreshold} units</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">${t("adminTabExpiry")}</div>
        <div class="kpi-value">${alerts.expiryAlerts.length}</div>
        <div class="kpi-sub">${totalAlerts} total active alerts</div>
      </div>
    `;
  },

  /* ---------------- 13. PRODUCT MANAGEMENT ---------------- */
  renderProductTable() {
    const tbody = document.getElementById("adminProductTableBody");
    const searchEl = document.getElementById("adminProductSearch");
    if (!tbody) return;

    const q = searchEl ? searchEl.value.trim().toLowerCase() : "";
    const products = window.AppState.products
      .filter((p) => {
        if (!q) return true;
        return `${p.slot} ${p.nameEn} ${p.nameTa} ${p.category}`.toLowerCase().includes(q);
      })
      .sort((a, b) => a.slot.localeCompare(b.slot));

    tbody.innerHTML = products
      .map((p) => {
        const badge = CustomerModule.getProductStatusBadge(p);
        return `
          <tr>
            <td><span class="slot-badge">${escapeHtml(p.slot)}</span></td>
            <td>
              <strong>${escapeHtml(getLocalizedProductName(p))}</strong>
              <div class="muted small">${escapeHtml(p.nameEn)} / ${escapeHtml(p.nameTa)}</div>
            </td>
            <td>${escapeHtml(translateCategory(p.category))}</td>
            <td><strong>${formatCurrency(p.price)}</strong></td>
            <td>${p.stock}</td>
            <td>${escapeHtml(p.expiryDate)}</td>
            <td><span class="pill ${badge.cls}">${escapeHtml(badge.label)}</span></td>
            <td>
              <div class="table-actions">
                <button type="button" class="btn btn-sage btn-sm btn-quick-restock" data-id="${p.id}">${t("restockBtn")}</button>
                <button type="button" class="btn btn-outline btn-sm btn-edit-prod" data-id="${p.id}">${t("editBtn")}</button>
                <button type="button" class="btn btn-danger-outline btn-sm btn-del-prod" data-id="${p.id}">${t("deleteBtn")}</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll(".btn-quick-restock").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const prod = window.AppState.products.find((p) => p.id === Number(btn.dataset.id));
        if (!prod) return;
        try {
          await ApiService.updateProduct(prod.id, { stock: prod.stock + 5 });
          await window.App.refreshAll();
          window.App.showToast(`${prod.slot} restocked (+5)`);
        } catch (err) {
          window.App.showToast(err.message, true);
        }
      });
    });

    tbody.querySelectorAll(".btn-edit-prod").forEach((btn) => {
      btn.addEventListener("click", () => this.openProductModal(Number(btn.dataset.id)));
    });

    tbody.querySelectorAll(".btn-del-prod").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.dataset.id);
        const prod = window.AppState.products.find((p) => p.id === id);
        if (!prod) return;
        try {
          await ApiService.deleteProduct(id);
          await window.App.refreshAll();
          window.App.showToast(`Removed ${prod.slot} (${prod.nameEn})`);
        } catch (err) {
          window.App.showToast(err.message, true);
        }
      });
    });
  },

  openProductModal(productId = null) {
    const modal = document.getElementById("productModal");
    const titleEl = document.getElementById("productModalTitle");
    if (!modal) return;

    if (productId) {
      const p = window.AppState.products.find((item) => item.id === productId);
      if (!p) return;
      titleEl.textContent = t("editProductModalTitle");
      document.getElementById("prodId").value = p.id;
      document.getElementById("prodSlot").value = p.slot;
      document.getElementById("prodCategory").value = p.category;
      document.getElementById("prodNameEn").value = p.nameEn;
      document.getElementById("prodNameTa").value = p.nameTa;
      document.getElementById("prodPrice").value = p.price;
      document.getElementById("prodStock").value = p.stock;
      document.getElementById("prodExpiry").value = p.expiryDate;
      document.getElementById("prodImage").value = p.image;
    } else {
      titleEl.textContent = t("addProductModalTitle");
      document.getElementById("productForm").reset();
      document.getElementById("prodId").value = "";
      document.getElementById("prodExpiry").value = addDaysISO(30);
    }

    modal.classList.remove("hidden");
  },

  async saveProductForm(event) {
    event.preventDefault();
    const idVal = document.getElementById("prodId").value;
    const payload = {
      slot: document.getElementById("prodSlot").value.trim().toUpperCase(),
      category: document.getElementById("prodCategory").value,
      nameEn: document.getElementById("prodNameEn").value.trim(),
      nameTa: document.getElementById("prodNameTa").value.trim(),
      price: Number(document.getElementById("prodPrice").value),
      stock: Number(document.getElementById("prodStock").value),
      expiryDate: document.getElementById("prodExpiry").value,
      image: document.getElementById("prodImage").value
    };

    try {
      if (idVal) {
        await ApiService.updateProduct(Number(idVal), payload);
        window.App.showToast(`Updated ${payload.slot} (${payload.nameEn})`);
      } else {
        await ApiService.createProduct(payload);
        window.App.showToast(`Added ${payload.slot} (${payload.nameEn})`);
      }

      document.getElementById("productModal").classList.add("hidden");
      await window.App.refreshAll();
    } catch (err) {
      window.App.showToast(err.message, true);
    }
  },

  /* ---------------- 14. LOW STOCK ALERTS ---------------- */
  renderLowStockAlerts(lowStockItems) {
    const grid = document.getElementById("lowStockAlertsGrid");
    if (!grid) return;

    if (lowStockItems.length === 0) {
      grid.innerHTML = `<div class="card empty-state"><p>${t("noLowStockAlerts")}</p></div>`;
      return;
    }

    grid.innerHTML = lowStockItems
      .map((p) => {
        const isCritical = p.stock === 0;
        return `
          <article class="alert-card ${isCritical ? "critical" : ""}">
            <div class="card-head" style="margin-bottom:0.2rem;">
              <span class="slot-badge">${escapeHtml(p.slot)}</span>
              <span class="pill ${isCritical ? "pill-danger" : "pill-warning"}">
                ${isCritical ? t("statusOutOfStock") : `${t("statusLowStock")}: ${p.stock}`}
              </span>
            </div>
            <h3>${escapeHtml(getLocalizedProductName(p))}</h3>
            <p class="muted small">${escapeHtml(translateCategory(p.category))} • ${formatCurrency(p.price)}</p>
            <button type="button" class="btn btn-sage btn-sm btn-alert-restock" data-id="${p.id}">
              ${t("restockTenBtn")}
            </button>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll(".btn-alert-restock").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const prod = window.AppState.products.find((p) => p.id === Number(btn.dataset.id));
        if (!prod) return;
        try {
          await ApiService.updateProduct(prod.id, { stock: prod.stock + 10 });
          await window.App.refreshAll();
          window.App.showToast(`${prod.slot} restocked (+10)`);
        } catch (err) {
          window.App.showToast(err.message, true);
        }
      });
    });
  },

  /* ---------------- 15. EXPIRY DATE ALERTS ---------------- */
  renderExpiryAlerts(expiryEntries) {
    const grid = document.getElementById("expiryAlertsGrid");
    if (!grid) return;

    if (expiryEntries.length === 0) {
      grid.innerHTML = `<div class="card empty-state"><p>${t("noExpiryAlerts")}</p></div>`;
      return;
    }

    grid.innerHTML = expiryEntries
      .map(({ product, daysLeft }) => {
        const expired = daysLeft < 0;
        const msg = expired
          ? `${t("statusExpired")} (${Math.abs(daysLeft)}d ago)`
          : `${t("statusExpiringSoon")} (${daysLeft}d left)`;
        return `
          <article class="alert-card ${expired ? "critical" : ""}">
            <div class="card-head" style="margin-bottom:0.2rem;">
              <span class="slot-badge">${escapeHtml(product.slot)}</span>
              <span class="pill ${expired ? "pill-danger" : "pill-warning"}">${escapeHtml(msg)}</span>
            </div>
            <h3>${escapeHtml(getLocalizedProductName(product))}</h3>
            <p class="muted small">${t("colExpiry")}: ${escapeHtml(product.expiryDate)} • Stock: ${product.stock}</p>
            <div class="table-actions">
              <button type="button" class="btn btn-sage btn-sm btn-replace-batch" data-id="${product.id}">${t("extendExpiryBtn")}</button>
              <button type="button" class="btn btn-danger-outline btn-sm btn-remove-expired" data-id="${product.id}">${t("deleteBtn")}</button>
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll(".btn-replace-batch").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const prod = window.AppState.products.find((p) => p.id === Number(btn.dataset.id));
        if (!prod) return;
        try {
          await ApiService.updateProduct(prod.id, { expiryDate: addDaysISO(30), stock: Math.max(prod.stock, 10) });
          await window.App.refreshAll();
          window.App.showToast(`Batch refreshed for ${prod.slot}`);
        } catch (err) {
          window.App.showToast(err.message, true);
        }
      });
    });

    grid.querySelectorAll(".btn-remove-expired").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = Number(btn.dataset.id);
        try {
          await ApiService.deleteProduct(id);
          await window.App.refreshAll();
          window.App.showToast("Expired product removed");
        } catch (err) {
          window.App.showToast(err.message, true);
        }
      });
    });
  },

  /* ---------------- 16. SALES ANALYTICS DASHBOARD ---------------- */
  renderAnalytics(analytics) {
    const summaryEl = document.getElementById("analyticsSummaryCards");
    const bestEl = document.getElementById("bestSellersChart");
    const catEl = document.getElementById("categorySalesChart");
    const splitEl = document.getElementById("paymentSplitChart");
    if (!summaryEl || !bestEl || !catEl || !splitEl) return;

    const topProduct = analytics.bestSellers[0];
    const topName = topProduct
      ? window.AppState.lang === "ta" && topProduct.nameTa
        ? topProduct.nameTa
        : topProduct.nameEn
      : "—";

    summaryEl.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Total Sales</div>
        <div class="kpi-value">${formatCurrency(analytics.totalRevenue)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Transactions</div>
        <div class="kpi-value">${analytics.totalTransactions}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Avg Order Value</div>
        <div class="kpi-value">${formatCurrency(analytics.avgOrderValue)}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Best Seller</div>
        <div class="kpi-value" style="font-size:1.05rem;">${escapeHtml(topName)}</div>
        <div class="kpi-sub">${topProduct ? `${topProduct.units} units sold` : ""}</div>
      </div>
    `;

    const maxUnits = Math.max(1, ...analytics.bestSellers.map((b) => b.units));
    bestEl.innerHTML = analytics.bestSellers.length
      ? analytics.bestSellers
          .slice(0, 6)
          .map((item) => {
            const pct = Math.round((item.units / maxUnits) * 100);
            const label = window.AppState.lang === "ta" && item.nameTa ? item.nameTa : item.nameEn;
            return `
              <div class="bar-row">
                <div class="bar-row-head">
                  <span>${escapeHtml(label)}</span>
                  <span>${item.units} units • ${formatCurrency(item.revenue)}</span>
                </div>
                <div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>
              </div>
            `;
          })
          .join("")
      : `<p class="muted small">${t("noHistoryFound")}</p>`;

    const maxCatRev = Math.max(1, ...analytics.categoryBreakdown.map((c) => c.revenue));
    catEl.innerHTML = analytics.categoryBreakdown.length
      ? analytics.categoryBreakdown
          .map((c) => {
            const pct = Math.round((c.revenue / maxCatRev) * 100);
            return `
              <div class="bar-row">
                <div class="bar-row-head">
                  <span>${escapeHtml(translateCategory(c.category))}</span>
                  <span>${formatCurrency(c.revenue)}</span>
                </div>
                <div class="bar-track"><div class="bar-fill sage" style="width:${pct}%"></div></div>
              </div>
            `;
          })
          .join("")
      : `<p class="muted small">${t("noHistoryFound")}</p>`;

    const totalMethods = Math.max(1, analytics.paymentSplit.coinCount + analytics.paymentSplit.qrCount);
    const coinPct = Math.round((analytics.paymentSplit.coinCount / totalMethods) * 100);
    const qrPct = 100 - coinPct;

    splitEl.innerHTML = `
      <div class="split-bar">
        <div class="split-segment-coin" style="width:${coinPct}%"></div>
        <div class="split-segment-qr" style="width:${qrPct}%"></div>
      </div>
      <div class="split-legend">
        <span><strong style="color:var(--coffee)">■</strong> ${t("methodCoin")}: ${analytics.paymentSplit.coinCount} (${coinPct}%)</span>
        <span><strong style="color:var(--sage-dark)">■</strong> ${t("methodQr")}: ${analytics.paymentSplit.qrCount} (${qrPct}%)</span>
      </div>
    `;
  }
};
