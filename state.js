/**
 * Temporary In-Memory Application State (mirrors future Java ArrayList backend)
 */
window.AppState = {
  lang: "en",
  currentView: "home",
  adminTab: "products",
  backendMode: "demo", // "demo" | "live" | "fallback"
  lowStockThreshold: APP_CONFIG.DEFAULT_LOW_STOCK_THRESHOLD,
  expiryWarningDays: APP_CONFIG.DEFAULT_EXPIRY_WARNING_DAYS,

  // Catalogue Filters
  catalogueSearch: "",
  catalogueCategory: "All",
  catalogueSort: "slot",
  availableOnly: false,

  // Checkout / Payment State
  selectedCheckout: null, // { type: 'product'|'combo', id, qty }
  insertedCoins: [],
  manualCoinTotal: 0,
  lastReceipt: null,
  qrTimerInterval: null,

  // Initial Sample Data (replaced when Spring Boot REST API is active)
  products: [
    {
      id: 1,
      slot: "A1",
      nameEn: "Natural Mineral Water",
      nameTa: "இயற்கை மினரல் வாட்டர்",
      category: "Beverages",
      price: 20,
      stock: 16,
      expiryDate: addDaysISO(90),
      image: "assets/images/water-bottle.svg"
    },
    {
      id: 2,
      slot: "A2",
      nameEn: "Cold Brew Coffee",
      nameTa: "கோல்ட் ப்ரூ காபி",
      category: "Beverages",
      price: 45,
      stock: 0, // Out of stock for Alternative Suggestions demo
      expiryDate: addDaysISO(25),
      image: "assets/images/cold-coffee.svg"
    },
    {
      id: 3,
      slot: "A3",
      nameEn: "Mint Green Tea",
      nameTa: "புதினா கிரீன் டீ",
      category: "Beverages",
      price: 35,
      stock: 9,
      expiryDate: addDaysISO(40),
      image: "assets/images/green-tea.svg"
    },
    {
      id: 4,
      slot: "A4",
      nameEn: "Sparkling Lemon Soda",
      nameTa: "எலுமிச்சை சோடா",
      category: "Beverages",
      price: 30,
      stock: 4, // Low stock alert demo
      expiryDate: addDaysISO(32),
      image: "assets/images/sparkling-lemon.svg"
    },
    {
      id: 5,
      slot: "B1",
      nameEn: "Alphonso Mango Juice",
      nameTa: "மாம்பழ ஜூஸ்",
      category: "Beverages",
      price: 40,
      stock: 11,
      expiryDate: addDaysISO(5), // Expiring soon alert demo
      image: "assets/images/mango-juice.svg"
    },
    {
      id: 6,
      slot: "B2",
      nameEn: "Spiced Buttermilk",
      nameTa: "மசாலா மோர்",
      category: "Dairy & Fresh",
      price: 25,
      stock: 7,
      expiryDate: addDaysISO(4), // Expiring soon alert demo
      image: "assets/images/buttermilk.svg"
    },
    {
      id: 7,
      slot: "B3",
      nameEn: "Sea Salt Kettle Chips",
      nameTa: "உப்பு உருளைக்கிழங்கு சிப்ஸ்",
      category: "Snacks",
      price: 30,
      stock: 14,
      expiryDate: addDaysISO(60),
      image: "assets/images/potato-chips.svg"
    },
    {
      id: 8,
      slot: "B4",
      nameEn: "Roasted Almonds Pack",
      nameTa: "வறுத்த பாதாம் பாக்கெட்",
      category: "Healthy",
      price: 65,
      stock: 0, // Out of stock demo
      expiryDate: addDaysISO(45),
      image: "assets/images/roasted-almonds.svg"
    },
    {
      id: 9,
      slot: "C1",
      nameEn: "Oats & Honey Protein Bar",
      nameTa: "ஓட்ஸ் புரோட்டீன் பார்",
      category: "Healthy",
      price: 55,
      stock: 8,
      expiryDate: addDaysISO(50),
      image: "assets/images/protein-bar.svg"
    },
    {
      id: 10,
      slot: "C2",
      nameEn: "Artisan Dark Chocolate",
      nameTa: "டார்க் சாக்லேட் பார்",
      category: "Sweets",
      price: 50,
      stock: 3, // Low stock alert demo
      expiryDate: addDaysISO(75),
      image: "assets/images/dark-chocolate.svg"
    },
    {
      id: 11,
      slot: "C3",
      nameEn: "Classic Butter Cookies",
      nameTa: "வெண்ணெய் பிஸ்கட்",
      category: "Sweets",
      price: 35,
      stock: 10,
      expiryDate: addDaysISO(42),
      image: "assets/images/butter-cookies.svg"
    },
    {
      id: 12,
      slot: "C4",
      nameEn: "Fresh Veg Club Sandwich",
      nameTa: "வெஜ் கிளப் சாண்ட்விச்",
      category: "Dairy & Fresh",
      price: 60,
      stock: 5,
      expiryDate: addDaysISO(-1), // Expired item demo (blocked at checkout)
      image: "assets/images/sandwich.svg"
    }
  ],

  combos: [
    {
      id: "COMBO-1",
      nameEn: "Morning Refresh Combo",
      nameTa: "காலை புத்துணர்ச்சி கூட்டு",
      descriptionEn: "Mint Green Tea + Oats & Honey Protein Bar",
      descriptionTa: "புதினா கிரீன் டீ + ஓட்ஸ் புரோட்டீன் பார்",
      productIds: [3, 9],
      discountAmount: 15
    },
    {
      id: "COMBO-2",
      nameEn: "Study Crunch Pack",
      nameTa: "படிப்பு நொறுக்குத்தீனி கூட்டு",
      descriptionEn: "Sea Salt Kettle Chips + Sparkling Lemon Soda",
      descriptionTa: "உப்பு சிப்ஸ் + எலுமிச்சை சோடா",
      productIds: [7, 4],
      discountAmount: 10
    },
    {
      id: "COMBO-3",
      nameEn: "Sweet & Sip Break",
      nameTa: "இனிப்பு & பான இடைவேளை",
      descriptionEn: "Classic Butter Cookies + Alphonso Mango Juice",
      descriptionTa: "வெண்ணெய் பிஸ்கட் + மாம்பழ ஜூஸ்",
      productIds: [11, 5],
      discountAmount: 12
    },
    {
      id: "COMBO-4",
      nameEn: "Cooler Hydration Duo",
      nameTa: "குளிர்ச்சி நீரேற்றக் கூட்டு",
      descriptionEn: "Natural Mineral Water + Spiced Buttermilk",
      descriptionTa: "மினரல் வாட்டர் + மசாலா மோர்",
      productIds: [1, 6],
      discountAmount: 8
    }
  ],

  transactions: [
    {
      txnId: "TXN-2026-1001",
      itemId: 3,
      itemType: "product",
      slot: "A3",
      itemNameEn: "Mint Green Tea",
      itemNameTa: "புதினா கிரீன் டீ",
      category: "Beverages",
      quantity: 2,
      unitPrice: 35,
      discount: 0,
      totalPrice: 70,
      amountPaid: 100,
      changeReturned: 30,
      paymentMethod: "COIN",
      timestamp: new Date(Date.now() - 1000 * 60 * 145).toISOString()
    },
    {
      txnId: "TXN-2026-1002",
      itemId: 9,
      itemType: "product",
      slot: "C1",
      itemNameEn: "Oats & Honey Protein Bar",
      itemNameTa: "ஓட்ஸ் புரோட்டீன் பார்",
      category: "Healthy",
      quantity: 1,
      unitPrice: 55,
      discount: 0,
      totalPrice: 55,
      amountPaid: 55,
      changeReturned: 0,
      paymentMethod: "QR_DEMO",
      timestamp: new Date(Date.now() - 1000 * 60 * 80).toISOString()
    },
    {
      txnId: "TXN-2026-1003",
      itemId: "COMBO-2",
      itemType: "combo",
      slot: "B3+A4",
      itemNameEn: "Study Crunch Pack",
      itemNameTa: "படிப்பு நொறுக்குத்தீனி கூட்டு",
      category: "Combos",
      quantity: 1,
      unitPrice: 60,
      discount: 10,
      totalPrice: 50,
      amountPaid: 50,
      changeReturned: 0,
      paymentMethod: "COIN",
      timestamp: new Date(Date.now() - 1000 * 60 * 25).toISOString()
    }
  ]
};

function isProductExpired(product) {
  return daysUntilExpiry(product.expiryDate) < 0;
}

function isProductAvailable(product) {
  return product && product.stock > 0 && !isProductExpired(product);
}
