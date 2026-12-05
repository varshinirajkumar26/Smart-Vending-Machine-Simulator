/**
 * Customer Storefront, Smart Recommendations, Combos, Coin/QR Payment, Receipt & History
 */
const CustomerModule = {
  CATEGORIES: ["All", "Beverages", "Snacks", "Healthy", "Dairy & Fresh", "Sweets"],

  renderAll() {
    this.renderHome();
    this.renderCategoryChips();
    this.renderCatalogue();
    this.populateRecommendationControls();
    this.runBudgetRecommendation();
    this.runAlternativeFinder();
    this.renderCombos();
    this.renderPayment();
    this.renderReceipt();
    this.renderHistory();
  },

  /* ---------------- 1. HOME PAGE ---------------- */
  renderHome() {
    const products = window.AppState.products;
    const availableCount = products.filter(isProductAvailable).length;

    document.getElementById("homeTotalProducts").textContent = products.length;
    document.getElementById("homeAvailableCount").textContent = availableCount;
    document.getElementById("homeComboCount").textContent = window.AppState.combos.length;

    const slotGrid = document.getElementById("homeSlotGrid");
    const screenEl = document.getElementById("quickSlotScreen");
    if (!slotGrid) return;

    slotGrid.innerHTML = products
      .slice()
      .sort((a, b) => a.slot.localeCompare(b.slot))
      .map((p) => {
        const available = isProductAvailable(p);
        return `
          <button type="button" class="slot-tile ${available ? "" : "unavailable"}" data-slot-id="${p.id}" title="${escapeHtml(getLocalizedProductName(p))}">
            <span class="slot-code">${escapeHtml(p.slot)}</span>
            <img src="${escapeHtml(p.image)}" alt="${escapeHtml(getLocalizedProductName(p))}" />
            <span class="slot-price">${formatCurrency(p.price)}</span>
          </button>
        `;
      })
      .join("");

    slotGrid.querySelectorAll(".slot-tile").forEach((btn) => {
      btn.addEventListener("mouseenter", () => {
        const prod = products.find((p) => p.id === Number(btn.dataset.slotId));
        if (prod && screenEl) {
          screenEl.textContent = `${prod.slot} • ${formatCurrency(prod.price)}`;
        }
      });
      btn.addEventListener("click", () => {
        const prodId = Number(btn.dataset.slotId);
        this.handleProductSelect(prodId);
      });
    });
  },

  /* ---------------- 2 & 3. CATALOGUE, SEARCH & CATEGORIES ---------------- */
  renderCategoryChips() {
    const container = document.getElementById("categoryChips");
    if (!container) return;

    container.innerHTML = this.CATEGORIES.map((cat) => {
      const active = window.AppState.catalogueCategory === cat ? "active" : "";
      return `<button type="button" class="chip-btn ${active}" data-cat="${escapeHtml(cat)}">${escapeHtml(translateCategory(cat))}</button>`;
    }).join("");

    container.querySelectorAll(".chip-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        window.AppState.catalogueCategory = btn.dataset.cat;
        this.renderCategoryChips();
        this.renderCatalogue();
      });
    });
  },

  getProductStatusBadge(product) {
    const daysLeft = daysUntilExpiry(product.expiryDate);
    if (daysLeft < 0) {
      return { label: t("statusExpired"), cls: "pill-danger" };
    }
    if (product.stock <= 0) {
      return { label: t("statusOutOfStock"), cls: "pill-danger" };
    }
    if (product.stock <= window.AppState.lowStockThreshold) {
      return { label: `${t("statusLowStock")} (${product.stock})`, cls: "pill-warning" };
    }
    if (daysLeft <= window.AppState.expiryWarningDays) {
      return { label: `${t("statusExpiringSoon")} (${daysLeft}d)`, cls: "pill-warning" };
    }
    return { label: `${t("statusInStock")} (${product.stock})`, cls: "pill-success" };
  },

  renderCatalogue() {
    const grid = document.getElementById("catalogueGrid");
    const emptyEl = document.getElementById("catalogueEmpty");
    if (!grid) return;

    const query = window.AppState.catalogueSearch.trim().toLowerCase();
    const category = window.AppState.catalogueCategory;
    const sortBy = window.AppState.catalogueSort;
    const availableOnly = window.AppState.availableOnly;

    let list = window.AppState.products.filter((p) => {
      if (category !== "All" && p.category !== category) return false;
      if (availableOnly && !isProductAvailable(p)) return false;
      if (query) {
        const hay = `${p.slot} ${p.nameEn} ${p.nameTa} ${p.category}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === "price-asc") return a.price - b.price;
      if (sortBy === "price-desc") return b.price - a.price;
      if (sortBy === "stock-desc") return b.stock - a.stock;
      return a.slot.localeCompare(b.slot);
    });

    if (list.length === 0) {
      grid.innerHTML = "";
      emptyEl.classList.remove("hidden");
      return;
    }

    emptyEl.classList.add("hidden");
    grid.innerHTML = list
      .map((p) => {
        const available = isProductAvailable(p);
        const status = this.getProductStatusBadge(p);
        const daysLeft = daysUntilExpiry(p.expiryDate);
        const expiryNote = daysLeft < 0
          ? `<span class="pill pill-danger">${t("statusExpired")} (${p.expiryDate})</span>`
          : daysLeft <= window.AppState.expiryWarningDays
          ? `<span class="muted">${t("colExpiry")}: ${p.expiryDate}</span>`
          : `<span class="muted">${t("colExpiry")}: ${p.expiryDate}</span>`;

        return `
          <article class="product-card ${available ? "" : "is-unavailable"}">
            <div class="product-card-top">
              <span class="slot-badge">${escapeHtml(p.slot)}</span>
              <span class="pill ${status.cls}">${escapeHtml(status.label)}</span>
            </div>
            <div class="product-thumb">
              <img src="${escapeHtml(p.image)}" alt="${escapeHtml(getLocalizedProductName(p))}" />
            </div>
            <div class="product-meta">
              <span>${escapeHtml(translateCategory(p.category))}</span>
              <span>${p.stock} ${t("leftInStock")}</span>
            </div>
            <h3 class="product-title">${escapeHtml(getLocalizedProductName(p))}</h3>
            <div class="product-expiry-note">${expiryNote}</div>
            <div class="product-price-row">
              <span class="product-price">${formatCurrency(p.price)}</span>
            </div>
            <div class="product-card-actions">
              ${
                available
                  ? `<button type="button" class="btn btn-primary btn-buy-product" data-id="${p.id}">${t("buyNow")}</button>`
                  : `<button type="button" class="btn btn-sage btn-alt-product" data-id="${p.id}">${t("viewAlternatives")}</button>`
              }
            </div>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll(".btn-buy-product").forEach((btn) => {
      btn.addEventListener("click", () => this.handleProductSelect(Number(btn.dataset.id)));
    });

    grid.querySelectorAll(".btn-alt-product").forEach((btn) => {
      btn.addEventListener("click", () => this.openAlternativeModal(Number(btn.dataset.id)));
    });
  },

  handleProductSelect(productId) {
    const product = window.AppState.products.find((p) => p.id === productId);
    if (!product) return;

    if (!isProductAvailable(product)) {
      this.openAlternativeModal(productId);
      return;
    }

    this.startCheckout({ type: "product", id: product.id, qty: 1 });
  },

  /* ---------------- 4 & 5. BUDGET & ALTERNATIVE RECOMMENDATIONS ---------------- */
  populateRecommendationControls() {
    const catSelect = document.getElementById("budgetCategorySelect");
    const altSelect = document.getElementById("altSourceSelect");

    if (catSelect) {
      const currentVal = catSelect.value || "All";
      catSelect.innerHTML = this.CATEGORIES.map(
        (cat) => `<option value="${escapeHtml(cat)}">${escapeHtml(translateCategory(cat))}</option>`
      ).join("");
      catSelect.value = currentVal;
    }

    if (altSelect) {
      const prevVal = altSelect.value;
      const sorted = window.AppState.products.slice().sort((a, b) => Number(isProductAvailable(a)) - Number(isProductAvailable(b)));
      altSelect.innerHTML = sorted
        .map((p) => {
          const status = isProductAvailable(p) ? t("statusInStock") : isProductExpired(p) ? t("statusExpired") : t("statusOutOfStock");
          return `<option value="${p.id}">[${p.slot}] ${escapeHtml(getLocalizedProductName(p))} — ${formatCurrency(p.price)} (${status})</option>`;
        })
        .join("");

      if (prevVal && sorted.some((p) => String(p.id) === prevVal)) {
        altSelect.value = prevVal;
      } else {
        const firstUnavailable = sorted.find((p) => !isProductAvailable(p));
        if (firstUnavailable) altSelect.value = String(firstUnavailable.id);
      }
    }
  },

  async runBudgetRecommendation() {
    const budgetInput = document.getElementById("budgetInput");
    const catSelect = document.getElementById("budgetCategorySelect");
    const summaryEl = document.getElementById("budgetSummary");
    const resultsEl = document.getElementById("budgetResults");
    if (!budgetInput || !resultsEl) return;

    const budget = Math.max(1, Number(budgetInput.value) || 0);
    const category = catSelect ? catSelect.value : "All";
    const items = await ApiService.getBudgetRecommendations(budget, category);

    if (summaryEl) {
      summaryEl.innerHTML =
        window.AppState.lang === "ta"
          ? `<strong>${formatCurrency(budget)}</strong> பட்ஜெட்டில் <strong>${items.length}</strong> பொருட்கள் கிடைக்கின்றன.`
          : `Found <strong>${items.length}</strong> available item(s) within <strong>${formatCurrency(budget)}</strong>.`;
    }

    if (items.length === 0) {
      resultsEl.innerHTML = `<div class="empty-state"><p>${t("noProductsFound")}</p></div>`;
      return;
    }

    resultsEl.innerHTML = items
      .map((p) => {
        const changeLeft = budget - p.price;
        return `
          <div class="rec-item">
            <img src="${escapeHtml(p.image)}" alt="${escapeHtml(getLocalizedProductName(p))}" />
            <div class="rec-item-info">
              <h4>[${escapeHtml(p.slot)}] ${escapeHtml(getLocalizedProductName(p))}</h4>
              <div class="muted small">
                ${escapeHtml(translateCategory(p.category))} • ${formatCurrency(p.price)} •
                <span class="pill pill-sage">${t("colChange")}: ${formatCurrency(changeLeft)}</span>
              </div>
            </div>
            <button type="button" class="btn btn-primary btn-sm rec-buy-btn" data-id="${p.id}">${t("buyNow")}</button>
          </div>
        `;
      })
      .join("");

    resultsEl.querySelectorAll(".rec-buy-btn").forEach((btn) => {
      btn.addEventListener("click", () => this.handleProductSelect(Number(btn.dataset.id)));
    });
  },

  async runAlternativeFinder() {
    const altSelect = document.getElementById("altSourceSelect");
    const previewEl = document.getElementById("altSourcePreview");
    const resultsEl = document.getElementById("altResults");
    if (!altSelect || !resultsEl) return;

    const sourceId = Number(altSelect.value);
    const source = window.AppState.products.find((p) => p.id === sourceId);
    if (!source) return;

    const status = this.getProductStatusBadge(source);
    if (previewEl) {
      previewEl.innerHTML = `
        <strong>[${escapeHtml(source.slot)}] ${escapeHtml(getLocalizedProductName(source))}</strong>
        — ${formatCurrency(source.price)}
        <span class="pill ${status.cls}" style="margin-left:6px">${escapeHtml(status.label)}</span>
      `;
    }

    const alternatives = await ApiService.getAlternatives(sourceId);
    if (alternatives.length === 0) {
      resultsEl.innerHTML = `<div class="empty-state"><p>${t("noProductsFound")}</p></div>`;
      return;
    }

    resultsEl.innerHTML = alternatives
      .map((p) => `
        <div class="rec-item">
          <img src="${escapeHtml(p.image)}" alt="${escapeHtml(getLocalizedProductName(p))}" />
          <div class="rec-item-info">
            <h4>[${escapeHtml(p.slot)}] ${escapeHtml(getLocalizedProductName(p))}</h4>
            <div class="muted small">
              ${escapeHtml(translateCategory(p.category))} • ${formatCurrency(p.price)} • ${p.stock} ${t("leftInStock")}
            </div>
          </div>
          <button type="button" class="btn btn-sage btn-sm alt-buy-btn" data-id="${p.id}">${t("buyNow")}</button>
        </div>
      `)
      .join("");

    resultsEl.querySelectorAll(".alt-buy-btn").forEach((btn) => {
      btn.addEventListener("click", () => this.handleProductSelect(Number(btn.dataset.id)));
    });
  },

  async openAlternativeModal(productId) {
    const modal = document.getElementById("alternativeModal");
    const body = document.getElementById("altModalBody");
    const source = window.AppState.products.find((p) => p.id === productId);
    if (!modal || !body || !source) return;

    const status = this.getProductStatusBadge(source);
    const alternatives = await ApiService.getAlternatives(productId);

    body.innerHTML = `
      <div class="alt-source-preview" style="margin-bottom: 1rem;">
        <strong>[${escapeHtml(source.slot)}] ${escapeHtml(getLocalizedProductName(source))}</strong>
        <span class="pill ${status.cls}" style="margin-left: 8px;">${escapeHtml(status.label)}</span>
        <div class="muted small" style="margin-top:4px;">
          ${window.AppState.lang === "ta"
            ? "இந்தப் பொருள் தற்போது கிடைக்கவில்லை. கீழே உள்ள மாற்றுப் பொருட்களைத் தேர்ந்தெடுக்கவும்:"
            : "This item cannot be vended right now. Here are the closest available alternatives:"}
        </div>
      </div>
      <div class="rec-list">
        ${
          alternatives.length
            ? alternatives
                .map(
                  (p) => `
              <div class="rec-item">
                <img src="${escapeHtml(p.image)}" alt="${escapeHtml(getLocalizedProductName(p))}" />
                <div class="rec-item-info">
                  <h4>[${escapeHtml(p.slot)}] ${escapeHtml(getLocalizedProductName(p))}</h4>
                  <div class="muted small">${escapeHtml(translateCategory(p.category))} • ${formatCurrency(p.price)} • ${p.stock} ${t("leftInStock")}</div>
                </div>
                <button type="button" class="btn btn-sage btn-sm modal-alt-buy" data-id="${p.id}">${t("buyNow")}</button>
              </div>
            `
                )
                .join("")
            : `<p class="muted">${t("noProductsFound")}</p>`
        }
      </div>
    `;

    body.querySelectorAll(".modal-alt-buy").forEach((btn) => {
      btn.addEventListener("click", () => {
        modal.classList.add("hidden");
        this.handleProductSelect(Number(btn.dataset.id));
      });
    });

    modal.classList.remove("hidden");
  },

  /* ---------------- 6. COMBO OFFERS ---------------- */
  async renderCombos() {
    const grid = document.getElementById("comboGrid");
    if (!grid) return;

    const combos = await ApiService.getCombos();
    grid.innerHTML = combos
      .map((combo) => {
        const available = combo.maxAvailable > 0;
        const name = getLocalizedComboName(combo);
        return `
          <article class="combo-card">
            <div class="combo-head">
              <div>
                <h3>${escapeHtml(name)}</h3>
                <span class="muted small">${escapeHtml(window.AppState.lang === "ta" ? combo.descriptionTa : combo.descriptionEn)}</span>
              </div>
              <span class="pill pill-sage">${t("saveLabel")} ${formatCurrency(combo.discountAmount)}</span>
            </div>
            <div class="combo-items-list">
              ${combo.items
                .map((item) => {
                  const ok = isProductAvailable(item);
                  return `
                    <div class="combo-mini-item">
                      <span>[${escapeHtml(item.slot)}] ${escapeHtml(getLocalizedProductName(item))}</span>
                      <span class="pill ${ok ? "pill-success" : "pill-danger"}">
                        ${formatCurrency(item.price)} (${ok ? item.stock : 0})
                      </span>
                    </div>
                  `;
                })
                .join("")}
            </div>
            <div class="combo-pricing">
              <span class="combo-old-price">${formatCurrency(combo.originalPrice)}</span>
              <span class="combo-new-price">${formatCurrency(combo.comboPrice)}</span>
            </div>
            <button type="button" class="btn ${available ? "btn-primary" : "btn-outline"} btn-buy-combo" data-combo-id="${escapeHtml(combo.id)}" ${available ? "" : "disabled"}>
              ${available ? t("buyCombo") : t("comboUnavailable")}
            </button>
          </article>
        `;
      })
      .join("");

    grid.querySelectorAll(".btn-buy-combo").forEach((btn) => {
      btn.addEventListener("click", () => {
        this.startCheckout({ type: "combo", id: btn.dataset.comboId, qty: 1 });
      });
    });
  },

  /* ---------------- 7 & 8. PAYMENT (COIN SIMULATION + QR DEMO) ---------------- */
  startCheckout(selection) {
    window.AppState.selectedCheckout = selection;
    window.AppState.insertedCoins = [];
    window.AppState.manualCoinTotal = 0;
    this.clearCoinFeedback();
    this.clearQrFeedback();
    this.renderPayment();
    window.App.navigateTo("payment");
  },

  getCheckoutDetails() {
    const sel = window.AppState.selectedCheckout;
    if (!sel) return null;

    if (sel.type === "product") {
      const product = window.AppState.products.find((p) => p.id === sel.id);
      if (!product || !isProductAvailable(product)) return null;
      const qty = Math.min(Math.max(1, sel.qty), product.stock);
      sel.qty = qty;
      return {
        type: "product",
        id: product.id,
        slot: product.slot,
        title: getLocalizedProductName(product),
        image: product.image,
        category: translateCategory(product.category),
        maxQty: product.stock,
        qty,
        unitPrice: product.price,
        discount: 0,
        totalDue: product.price * qty
      };
    }

    const combo = window.AppState.combos.find((c) => c.id === sel.id);
    if (!combo) return null;
    const items = combo.productIds.map((pid) => window.AppState.products.find((p) => p.id === pid)).filter(Boolean);
    if (items.length !== combo.productIds.length || items.some((i) => !isProductAvailable(i))) return null;

    const maxQty = Math.min(...items.map((i) => i.stock));
    const qty = Math.min(Math.max(1, sel.qty), maxQty);
    sel.qty = qty;
    const originalUnit = items.reduce((s, i) => s + i.price, 0);
    const discountedUnit = Math.max(1, originalUnit - combo.discountAmount);

    return {
      type: "combo",
      id: combo.id,
      slot: items.map((i) => i.slot).join("+"),
      title: getLocalizedComboName(combo),
      image: "assets/images/combo-pack.svg",
      category: t("navCombos"),
      maxQty,
      qty,
      unitPrice: originalUnit,
      discount: combo.discountAmount * qty,
      totalDue: discountedUnit * qty
    };
  },

  getTotalInserted() {
    const coinsSum = window.AppState.insertedCoins.reduce((sum, v) => sum + v, 0);
    return coinsSum + (window.AppState.manualCoinTotal || 0);
  },

  renderPayment() {
    const noSelEl = document.getElementById("paymentNoSelection");
    const workspaceEl = document.getElementById("paymentWorkspace");
    if (!noSelEl || !workspaceEl) return;

    const details = this.getCheckoutDetails();
    if (!details) {
      noSelEl.classList.remove("hidden");
      workspaceEl.classList.add("hidden");
      return;
    }

    noSelEl.classList.add("hidden");
    workspaceEl.classList.remove("hidden");

    document.getElementById("paymentOrderCard").innerHTML = `
      <img src="${escapeHtml(details.image)}" alt="${escapeHtml(details.title)}" />
      <div>
        <span class="slot-badge">${escapeHtml(details.slot)}</span>
        <h3 style="margin-top:4px">${escapeHtml(details.title)}</h3>
        <div class="muted small">${escapeHtml(details.category)} • ${details.maxQty} ${t("leftInStock")}</div>
      </div>
    `;

    document.getElementById("paymentQtyValue").textContent = details.qty;
    document.getElementById("qtyMinus").disabled = details.qty <= 1;
    document.getElementById("qtyPlus").disabled = details.qty >= details.maxQty;

    document.getElementById("paymentBreakdown").innerHTML = `
      <div class="breakdown-row">
        <span>${t("colPrice")} × ${details.qty}</span>
        <span>${formatCurrency(details.unitPrice * details.qty)}</span>
      </div>
      ${
        details.discount > 0
          ? `<div class="breakdown-row" style="color:var(--sage-dark)">
              <span>${t("saveLabel")}</span>
              <span>-${formatCurrency(details.discount)}</span>
            </div>`
          : ""
      }
      <div class="breakdown-row breakdown-total">
        <span>${t("amountDueLabel")}</span>
        <span>${formatCurrency(details.totalDue)}</span>
      </div>
    `;

    // Update Coin Meter
    const inserted = this.getTotalInserted();
    const diff = inserted - details.totalDue;
    const pct = Math.min(100, Math.round((inserted / details.totalDue) * 100));

    document.getElementById("coinDueDisplay").textContent = formatCurrency(details.totalDue);
    document.getElementById("coinInsertedDisplay").textContent = formatCurrency(inserted);

    const balLabel = document.getElementById("coinBalanceLabel");
    const balValue = document.getElementById("coinBalanceDisplay");
    if (diff >= 0) {
      balLabel.textContent = t("changeDueLabel");
      balValue.textContent = formatCurrency(diff);
      balValue.style.color = "var(--sage-dark)";
    } else {
      balLabel.textContent = t("remainingLabel");
      balValue.textContent = formatCurrency(Math.abs(diff));
      balValue.style.color = "var(--coffee)";
    }

    document.getElementById("coinProgressBar").style.width = `${pct}%`;

    const tray = document.getElementById("insertedCoinTray");
    const chips = window.AppState.insertedCoins.map((c) => `<span class="inserted-chip">+${formatCurrency(c)}</span>`);
    if (window.AppState.manualCoinTotal > 0) {
      chips.push(`<span class="inserted-chip">+${formatCurrency(window.AppState.manualCoinTotal)}</span>`);
    }
    tray.innerHTML = chips.length ? chips.join("") : `<span class="muted small">—</span>`;

    // Update QR Demo screen
    document.getElementById("qrAmountDisplay").textContent = formatCurrency(details.totalDue);
    this.renderDemoQrSvg(`${details.slot}-${details.totalDue}-${details.qty}`);
  },

  renderDemoQrSvg(seedText) {
    const container = document.getElementById("qrCodeSvgContainer");
    if (!container) return;

    // Deterministic decorative QR matrix for visual simulation
    const size = 15;
    let hash = 0;
    for (let i = 0; i < seedText.length; i++) {
      hash = (hash * 31 + seedText.charCodeAt(i)) >>> 0;
    }

    const cells = [];
    const isFinder = (r, c) =>
      (r < 5 && c < 5) || (r < 5 && c >= size - 5) || (r >= size - 5 && c < 5);

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        let filled = false;
        if (isFinder(r, c)) {
          const lr = r >= size - 5 ? r - (size - 5) : r;
          const lc = c >= size - 5 ? c - (size - 5) : c;
          filled = lr === 0 || lr === 4 || lc === 0 || lc === 4 || (lr === 2 && lc === 2);
        } else {
          filled = ((hash + r * 17 + c * 31 + r * c) % 3) === 0;
        }
        if (filled) {
          cells.push(`<rect x="${c * 10}" y="${r * 10}" width="9" height="9" rx="1.5" fill="#2B2118" />`);
        }
      }
    }

    container.innerHTML = `<svg viewBox="0 0 ${size * 10} ${size * 10}" width="100%" height="100%" role="img" aria-label="Demo QR">${cells.join("")}</svg>`;
  },

  startQrCountdown() {
    this.stopQrCountdown();
    let seconds = 120;
    const timerEl = document.getElementById("qrTimerDisplay");
    const update = () => {
      if (!timerEl) return;
      const m = String(Math.floor(seconds / 60)).padStart(2, "0");
      const s = String(seconds % 60).padStart(2, "0");
      timerEl.textContent = window.AppState.lang === "ta" ? `காலாவதி: ${m}:${s}` : `Expires in ${m}:${s}`;
    };
    update();
    window.AppState.qrTimerInterval = setInterval(() => {
      seconds -= 1;
      if (seconds <= 0) {
        this.stopQrCountdown();
        if (timerEl) timerEl.textContent = "00:00";
      } else {
        update();
      }
    }, 1000);
  },

  stopQrCountdown() {
    if (window.AppState.qrTimerInterval) {
      clearInterval(window.AppState.qrTimerInterval);
      window.AppState.qrTimerInterval = null;
    }
  },

  showCoinFeedback(msg, isError = false) {
    const el = document.getElementById("coinFeedbackMsg");
    if (!el) return;
    el.textContent = msg;
    el.className = `feedback-banner ${isError ? "error" : "success"}`;
    el.classList.remove("hidden");
  },

  clearCoinFeedback() {
    const el = document.getElementById("coinFeedbackMsg");
    if (el) el.classList.add("hidden");
  },

  showQrFeedback(msg, isError = false) {
    const el = document.getElementById("qrFeedbackMsg");
    if (!el) return;
    el.textContent = msg;
    el.className = `feedback-banner ${isError ? "error" : "success"}`;
    el.classList.remove("hidden");
  },

  clearQrFeedback() {
    const el = document.getElementById("qrFeedbackMsg");
    if (el) el.classList.add("hidden");
  },

  async processPayment(method) {
    const details = this.getCheckoutDetails();
    if (!details) return;

    const amountPaid = method === "QR_DEMO" ? details.totalDue : this.getTotalInserted();

    if (method === "COIN" && amountPaid < details.totalDue) {
      const shortage = details.totalDue - amountPaid;
      const msg =
        window.AppState.lang === "ta"
          ? `போதுமான தொகை இல்லை! மேலும் ${formatCurrency(shortage)} செலுத்தவும்.`
          : `Insufficient amount! Please insert ${formatCurrency(shortage)} more.`;
      this.showCoinFeedback(msg, true);
      return;
    }

    try {
      if (method === "QR_DEMO") {
        const qrRes = await ApiService.simulateQrDemo({
          amount: details.totalDue,
          simulateSuccess: true,
          itemLabel: details.title
        });
        if (qrRes && qrRes.status !== "SUCCESS") {
          this.showQrFeedback("Demo QR payment was not approved.", true);
          return;
        }
      } else {
        const coinsList = [...window.AppState.insertedCoins];
        if (window.AppState.manualCoinTotal > 0) coinsList.push(window.AppState.manualCoinTotal);
        const calc = await ApiService.calculateCoins({
          amountDue: details.totalDue,
          insertedCoins: coinsList
        });
        if (calc && !calc.sufficient) {
          this.showCoinFeedback(`Insufficient amount! Remaining: ${formatCurrency(calc.remaining)}`, true);
          return;
        }
      }

      const receipt = await ApiService.checkout({
        type: details.type,
        id: details.id,
        quantity: details.qty,
        amountPaid,
        paymentMethod: method
      });

      window.AppState.lastReceipt = receipt;
      window.AppState.selectedCheckout = null;
      window.AppState.insertedCoins = [];
      window.AppState.manualCoinTotal = 0;
      this.stopQrCountdown();

      window.App.refreshAll();
      window.App.showToast(
        window.AppState.lang === "ta"
          ? `பொருள் வழங்கப்பட்டது! ரசீது ${receipt.txnId}`
          : `Dispensed successfully! Receipt ${receipt.txnId}`
      );
      window.App.navigateTo("receipt");
    } catch (err) {
      if (method === "COIN") this.showCoinFeedback(err.message, true);
      else this.showQrFeedback(err.message, true);
    }
  },

  /* ---------------- 9. DIGITAL RECEIPT ---------------- */
  calculateChangeBreakdown(changeAmount) {
    let remaining = Math.round(changeAmount);
    const denoms = [100, 50, 20, 10, 5, 2, 1];
    const parts = [];
    denoms.forEach((d) => {
      const count = Math.floor(remaining / d);
      if (count > 0) {
        parts.push(`${formatCurrency(d)} × ${count}`);
        remaining -= count * d;
      }
    });
    return parts;
  },

  renderReceipt() {
    const container = document.getElementById("receiptContainer");
    if (!container) return;

    const r = window.AppState.lastReceipt || window.AppState.transactions[0];
    if (!r) {
      container.innerHTML = `<div class="card empty-state"><p>${t("noHistoryFound")}</p></div>`;
      return;
    }

    const itemName = window.AppState.lang === "ta" && r.itemNameTa ? r.itemNameTa : r.itemNameEn;
    const methodLabel = r.paymentMethod === "QR_DEMO" ? t("methodQr") : t("methodCoin");
    const changeCoins = Array.isArray(r.changeBreakdown) && r.changeBreakdown.length
      ? r.changeBreakdown
      : this.calculateChangeBreakdown(r.changeReturned);

    container.innerHTML = `
      <div class="receipt-paper">
        <div class="receipt-header">
          <div class="receipt-check">✓</div>
          <h2>${escapeHtml(t("appTitle"))} — ${escapeHtml(t("receiptTitle"))}</h2>
          <p class="muted small">${escapeHtml(r.txnId)} • ${escapeHtml(formatDateTime(r.timestamp))}</p>
        </div>

        <div class="receipt-rows">
          <div class="receipt-row">
            <span class="muted">${t("colSlot")}</span>
            <strong>${escapeHtml(r.slot)}</strong>
          </div>
          <div class="receipt-row">
            <span class="muted">${t("colItem")}</span>
            <strong>${escapeHtml(itemName)}</strong>
          </div>
          <div class="receipt-row">
            <span class="muted">${t("colQty")}</span>
            <strong>${r.quantity}</strong>
          </div>
          <div class="receipt-row">
            <span class="muted">${t("colPrice")}</span>
            <span>${formatCurrency(r.unitPrice)} × ${r.quantity}</span>
          </div>
          ${
            r.discount > 0
              ? `<div class="receipt-row" style="color:var(--sage-dark)">
                  <span>${t("saveLabel")}</span>
                  <span>-${formatCurrency(r.discount)}</span>
                </div>`
              : ""
          }
          <hr class="receipt-divider" />
          <div class="receipt-row receipt-total-row">
            <span>${t("colTotal")}</span>
            <span>${formatCurrency(r.totalPrice)}</span>
          </div>
          <div class="receipt-row">
            <span class="muted">${t("colMethod")}</span>
            <span>${escapeHtml(methodLabel)}</span>
          </div>
          <div class="receipt-row">
            <span class="muted">${t("colPaid")}</span>
            <span>${formatCurrency(r.amountPaid)}</span>
          </div>
          <div class="receipt-row">
            <span class="muted">${t("colChange")}</span>
            <strong>${formatCurrency(r.changeReturned)}</strong>
          </div>
          ${
            changeCoins.length
              ? `<div class="receipt-row">
                  <span class="muted small">Change Coins</span>
                  <span class="small">${changeCoins.join(", ")}</span>
                </div>`
              : ""
          }
        </div>

        <div class="receipt-footer-actions">
          <a href="#history" class="btn btn-outline" data-nav="history">${t("navHistory")}</a>
          <a href="#catalogue" class="btn btn-sage" data-nav="catalogue">${t("newPurchaseBtn")}</a>
        </div>
      </div>
    `;

    container.querySelectorAll("[data-nav]").forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        window.App.navigateTo(link.dataset.nav);
      });
    });
  },

  /* ---------------- 10. PURCHASE HISTORY ---------------- */
  renderHistory() {
    const tbody = document.getElementById("historyTableBody");
    const emptyEl = document.getElementById("historyEmpty");
    if (!tbody) return;

    const searchEl = document.getElementById("historySearch");
    const methodEl = document.getElementById("historyMethodFilter");
    const query = searchEl ? searchEl.value.trim().toLowerCase() : "";
    const methodFilter = methodEl ? methodEl.value : "ALL";

    const filtered = window.AppState.transactions.filter((tx) => {
      if (methodFilter !== "ALL" && tx.paymentMethod !== methodFilter) return false;
      if (query) {
        const hay = `${tx.txnId} ${tx.itemNameEn} ${tx.itemNameTa} ${tx.slot}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      tbody.innerHTML = "";
      emptyEl.classList.remove("hidden");
      return;
    }

    emptyEl.classList.add("hidden");
    tbody.innerHTML = filtered
      .map((tx) => {
        const name = window.AppState.lang === "ta" && tx.itemNameTa ? tx.itemNameTa : tx.itemNameEn;
        const methodPill =
          tx.paymentMethod === "QR_DEMO"
            ? `<span class="pill pill-sage">${t("methodQr")}</span>`
            : `<span class="pill pill-coffee">${t("methodCoin")}</span>`;
        return `
          <tr>
            <td><code>${escapeHtml(tx.txnId)}</code></td>
            <td>${escapeHtml(formatDateTime(tx.timestamp))}</td>
            <td><strong>[${escapeHtml(tx.slot)}]</strong> ${escapeHtml(name)}</td>
            <td>${tx.quantity}</td>
            <td><strong>${formatCurrency(tx.totalPrice)}</strong></td>
            <td>${formatCurrency(tx.amountPaid)}</td>
            <td>${formatCurrency(tx.changeReturned)}</td>
            <td>${methodPill}</td>
            <td>
              <button type="button" class="btn btn-outline btn-sm btn-view-receipt" data-txn="${escapeHtml(tx.txnId)}">
                ${t("viewReceipt")}
              </button>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll(".btn-view-receipt").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const found = await ApiService.getReceiptByTxnId(btn.dataset.txn);
        if (found) {
          window.AppState.lastReceipt = found;
          this.renderReceipt();
          window.App.navigateTo("receipt");
        }
      });
    });
  }
};
