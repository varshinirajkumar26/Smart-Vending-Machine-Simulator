package com.smartvend;

import com.smartvend.exception.InsufficientPaymentException;
import com.smartvend.exception.OutOfStockException;
import com.smartvend.model.AlertsResponse;
import com.smartvend.model.CheckoutRequest;
import com.smartvend.model.CoinCalculationRequest;
import com.smartvend.model.CoinCalculationResponse;
import com.smartvend.model.ComboOfferResponse;
import com.smartvend.model.Product;
import com.smartvend.model.ProductRequest;
import com.smartvend.model.QrDemoRequest;
import com.smartvend.model.QrDemoResponse;
import com.smartvend.model.TransactionReceipt;
import com.smartvend.service.AdminService;
import com.smartvend.service.ComboService;
import com.smartvend.service.PaymentService;
import com.smartvend.service.ProductService;
import com.smartvend.service.RecommendationService;
import com.smartvend.service.TransactionService;
import com.smartvend.service.VendingDataStore;
import com.smartvend.service.VendingSlotService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class SmartVendingServiceTests {

    private VendingDataStore dataStore;
    private ProductService productService;
    private VendingSlotService slotService;
    private RecommendationService recommendationService;
    private ComboService comboService;
    private PaymentService paymentService;
    private TransactionService transactionService;
    private AdminService adminService;

    @BeforeEach
    void setUp() {
        dataStore = new VendingDataStore();
        productService = new ProductService(dataStore);
        slotService = new VendingSlotService(dataStore);
        recommendationService = new RecommendationService(dataStore, productService);
        comboService = new ComboService(dataStore);
        paymentService = new PaymentService();
        transactionService = new TransactionService(dataStore, productService, comboService, paymentService);
        adminService = new AdminService(dataStore);
    }

    @Test
    void budgetRecommendationExcludesOutOfStockAndExpired() {
        List<Product> picks = recommendationService.getBudgetRecommendations(60, "All");
        assertFalse(picks.isEmpty());
        assertTrue(picks.stream().allMatch(p -> p.isAvailable() && p.getPrice() <= 60));
    }

    @Test
    void alternativeSuggestionFindsInStockSameCategoryMatch() {
        // Product 2 is Cold Brew Coffee (Beverages, ₹45, stock = 0)
        List<Product> alternatives = recommendationService.getAlternativeSuggestions(2);
        assertFalse(alternatives.isEmpty());
        assertEquals("Beverages", alternatives.get(0).getCategory());
        assertTrue(alternatives.get(0).isAvailable());
    }

    @Test
    void coinCalculationReturnsChangeBreakdown() {
        CoinCalculationRequest req = new CoinCalculationRequest();
        req.setAmountDue(35);
        req.setInsertedCoins(List.of(20, 20, 10));
        CoinCalculationResponse res = paymentService.calculateCoinPayment(req);

        assertTrue(res.isSufficient());
        assertEquals(50, res.getTotalInserted());
        assertEquals(15, res.getChangeReturned());
        assertEquals(List.of("₹10 × 1", "₹5 × 1"), res.getChangeBreakdown());
    }

    @Test
    void checkoutThrowsOutOfStockAndInsufficientPaymentExceptions() {
        CheckoutRequest outOfStockReq = new CheckoutRequest();
        outOfStockReq.setType("product");
        outOfStockReq.setId("2"); // Cold Brew Coffee has 0 stock
        outOfStockReq.setQuantity(1);
        outOfStockReq.setAmountPaid(50);
        outOfStockReq.setPaymentMethod("COIN");
        assertThrows(OutOfStockException.class, () -> transactionService.processCheckout(outOfStockReq));

        CheckoutRequest lowPayReq = new CheckoutRequest();
        lowPayReq.setType("product");
        lowPayReq.setId("1"); // Mineral Water ₹20
        lowPayReq.setQuantity(1);
        lowPayReq.setAmountPaid(10);
        lowPayReq.setPaymentMethod("COIN");
        assertThrows(InsufficientPaymentException.class, () -> transactionService.processCheckout(lowPayReq));
    }

    @Test
    void checkoutReducesStockAndUpdatesAnalytics() {
        int initialStock = productService.getProductById(1).getStock();
        CheckoutRequest req = new CheckoutRequest();
        req.setType("product");
        req.setId("1");
        req.setQuantity(2);
        req.setAmountPaid(50);
        req.setPaymentMethod("COIN");

        TransactionReceipt receipt = transactionService.processCheckout(req);
        assertEquals(40, receipt.getTotalPrice());
        assertEquals(10, receipt.getChangeReturned());
        assertEquals(initialStock - 2, productService.getProductById(1).getStock());
        assertTrue(adminService.getSalesAnalytics().getTotalTransactions() >= 4);
    }

    @Test
    void qrDemoReturnsDemoOnlyStatus() {
        QrDemoRequest req = new QrDemoRequest();
        req.setAmount(55);
        req.setSimulateSuccess(true);
        QrDemoResponse res = paymentService.simulateQrPayment(req);
        assertTrue(res.isDemoOnly());
        assertEquals("SUCCESS", res.getStatus());
    }

    @Test
    void productPartialUpdatePreservesStockWhenOmitted() {
        int beforeStock = productService.getProductById(1).getStock();
        ProductRequest patch = new ProductRequest();
        patch.setExpiryDate(LocalDate.now().plusDays(120));
        Product updated = productService.updateProduct(1, patch);
        assertEquals(beforeStock, updated.getStock());
    }

    @Test
    void comboCheckoutAndSlotRestockWorkProperly() {
        List<ComboOfferResponse> combos = comboService.getAllCombos();
        assertFalse(combos.isEmpty());

        CheckoutRequest comboReq = new CheckoutRequest();
        comboReq.setType("combo");
        comboReq.setId("COMBO-1");
        comboReq.setQuantity(1);
        comboReq.setAmountPaid(100);
        comboReq.setPaymentMethod("QR_DEMO");
        TransactionReceipt receipt = transactionService.processCheckout(comboReq);
        assertEquals("combo", receipt.getItemType());
        assertEquals(15, receipt.getDiscount());

        int afterRestock = slotService.restockSlot("A2", 10).getAvailableQuantity();
        assertEquals(10, afterRestock);
    }

    @Test
    void alertsAndOptimalBasketCalculateCorrectly() {
        AlertsResponse alerts = adminService.getAlerts(5, 7);
        assertFalse(alerts.getLowStock().isEmpty());
        assertFalse(alerts.getExpiryAlerts().isEmpty());

        Map<String, Object> basket = recommendationService.calculateOptimalBudgetBasket(65);
        int totalPrice = (int) basket.get("totalPrice");
        assertTrue(totalPrice > 0 && totalPrice <= 65);
    }
}
