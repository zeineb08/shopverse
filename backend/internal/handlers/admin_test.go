package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"github.com/glebarez/sqlite"
	"github.com/gofiber/fiber/v2"
	"gorm.io/gorm"

	"github.com/shopverse/backend/internal/database"
	"github.com/shopverse/backend/internal/events"
	"github.com/shopverse/backend/internal/middleware"
	"github.com/shopverse/backend/internal/models"
)

// newHandlerTestApp builds a Fiber app exposing the admin routes with the
// same middleware chain as cmd/main.go, backed by an in-memory SQLite DB.
func newHandlerTestApp(t *testing.T) (*fiber.App, uint, uint) {
	t.Helper()

	db, err := gorm.Open(sqlite.Open(":memory:"), &gorm.Config{})
	if err != nil {
		t.Fatalf("failed to open in-memory database: %v", err)
	}
	if err := db.AutoMigrate(
		&models.User{},
		&models.Product{},
		&models.CartItem{},
		&models.Order{},
		&models.OrderItem{},
	); err != nil {
		t.Fatalf("failed to migrate test database: %v", err)
	}
	database.DB = db

	admin := models.User{Name: "Admin", Email: "admin@shopverse.com", Role: models.RoleAdmin, IsActive: true}
	client := models.User{Name: "Alice Client", Email: "alice@example.com", Role: models.RoleClient, IsActive: true}
	if err := db.Create(&admin).Error; err != nil {
		t.Fatalf("failed to seed admin: %v", err)
	}
	if err := db.Create(&client).Error; err != nil {
		t.Fatalf("failed to seed client: %v", err)
	}

	product := models.Product{
		Name: "Wireless Headphones", Category: "Electronics", Price: 79.99,
		Stock: 20, Emoji: "🎧",
	}
	if err := db.Create(&product).Error; err != nil {
		t.Fatalf("failed to seed product: %v", err)
	}

	order := models.Order{
		UserID:      client.ID,
		TotalAmount: 79.99,
		Status:      models.OrderStatusPending,
		Items: []models.OrderItem{{
			ProductID: product.ID,
			Quantity:  1,
			Price:     79.99,
		}},
	}
	if err := db.Create(&order).Error; err != nil {
		t.Fatalf("failed to seed order: %v", err)
	}

	app := fiber.New()
	api := app.Group("/api")
	adminGroup := api.Group("/admin", middleware.Protected(), middleware.AdminOnly())
	adminGroup.Get("/stats", GetAdminStats)

	products := adminGroup.Group("/products")
	products.Get("/", GetAdminProducts)
	products.Post("/", CreateAdminProduct)
	products.Put("/:id", UpdateAdminProduct)
	products.Delete("/:id", DeleteAdminProduct)

	customers := adminGroup.Group("/customers")
	customers.Get("/", GetAdminCustomers)
	customers.Get("/:id", GetAdminCustomer)
	customers.Put("/:id", UpdateAdminCustomer)
	customers.Put("/:id/active", SetAdminCustomerActive)

	orders := adminGroup.Group("/orders")
	orders.Get("/", GetAdminOrders)
	orders.Get("/:id", GetAdminOrder)
	orders.Put("/:id/status", UpdateAdminOrderStatus)

	return app, admin.ID, client.ID
}

func adminToken(t *testing.T) string {
	t.Helper()
	token, err := middleware.GenerateToken(1, "admin@shopverse.com", "admin")
	if err != nil {
		t.Fatalf("GenerateToken error: %v", err)
	}
	return token
}

func clientToken(t *testing.T) string {
	t.Helper()
	token, err := middleware.GenerateToken(2, "alice@example.com", "client")
	if err != nil {
		t.Fatalf("GenerateToken error: %v", err)
	}
	return token
}

func doJSON(t *testing.T, app *fiber.App, method, path, token string, body interface{}) *httpResponseRecorder {
	t.Helper()
	var reqBody *bytes.Reader
	if body != nil {
		data, _ := json.Marshal(body)
		reqBody = bytes.NewReader(data)
	} else {
		reqBody = bytes.NewReader([]byte{})
	}
	req := httptest.NewRequest(method, path, reqBody)
	req.Header.Set("Content-Type", "application/json")
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("%s %s error: %v", method, path, err)
	}
	return &httpResponseRecorder{resp: resp}
}

type httpResponseRecorder struct {
	resp *http.Response
}

func (r *httpResponseRecorder) status() int { return r.resp.StatusCode }

func (r *httpResponseRecorder) json(t *testing.T) map[string]interface{} {
	t.Helper()
	raw, err := io.ReadAll(r.resp.Body)
	if err != nil {
		t.Fatalf("failed to read response body: %v", err)
	}
	var out map[string]interface{}
	if err := json.Unmarshal(raw, &out); err != nil {
		t.Fatalf("failed to parse response body %q: %v", string(raw), err)
	}
	return out
}

// ── Access denied for non-admin clients ──

func TestAdminEndpointsRejectClientAndAnonymous(t *testing.T) {
	app, _, _ := newHandlerTestApp(t)

	endpoints := []struct{ method, path string }{
		{"GET", "/api/admin/"},
		{"GET", "/api/admin/stats"},
		{"GET", "/api/admin/products/"},
		{"POST", "/api/admin/products/"},
		{"GET", "/api/admin/customers/"},
		{"GET", "/api/admin/orders/"},
	}

	for _, ep := range endpoints {
		resp := doJSON(t, app, ep.method, ep.path, "", nil)
		if resp.status() != fiber.StatusUnauthorized {
			t.Fatalf("expected 401 for anonymous %s %s, got %d", ep.method, ep.path, resp.status())
		}
		resp = doJSON(t, app, ep.method, ep.path, clientToken(t), nil)
		if resp.status() != fiber.StatusForbidden {
			t.Fatalf("expected 403 for client on %s %s, got %d", ep.method, ep.path, resp.status())
		}
	}
}

// ── Product management ──

func TestCreateAdminProductValidation(t *testing.T) {
	app, _, _ := newHandlerTestApp(t)
	token := adminToken(t)

	invalid := []struct {
		name    string
		payload models.ProductRequest
	}{
		{"missing name", models.ProductRequest{Name: "", Category: "Electronics", Price: 10}},
		{"missing category", models.ProductRequest{Name: "Test", Category: "", Price: 10}},
		{"negative price", models.ProductRequest{Name: "Test", Category: "Electronics", Price: -1}},
		{"negative stock", models.ProductRequest{Name: "Test", Category: "Electronics", Price: 10, Stock: -3}},
	}

	for _, tc := range invalid {
		resp := doJSON(t, app, "POST", "/api/admin/products/", token, tc.payload)
		if resp.status() != fiber.StatusBadRequest {
			t.Fatalf("%s: expected 400, got %d", tc.name, resp.status())
		}
		body := resp.json(t)
		if msg, _ := body["error"].(string); msg == "" {
			t.Fatalf("%s: expected an error message in body %v", tc.name, body)
		}
	}

	valid := models.ProductRequest{Name: "Nouveau produit", Category: "Sports", Price: 19.99, Stock: 5, Emoji: "⚽"}
	resp := doJSON(t, app, "POST", "/api/admin/products/", token, valid)
	if resp.status() != fiber.StatusCreated {
		t.Fatalf("expected 201, got %d body=%v", resp.status(), resp.json(t))
	}
	body := resp.json(t)
	if body["name"] != "Nouveau produit" || body["stock"] != float64(5) {
		t.Fatalf("unexpected created product: %v", body)
	}
}

func TestUpdateAndDeleteAdminProduct(t *testing.T) {
	app, _, _ := newHandlerTestApp(t)
	token := adminToken(t)

	resp := doJSON(t, app, "PUT", "/api/admin/products/1", token, models.ProductRequest{
		Name: "Casque modifié", Category: "Electronics", Price: 99.99, Stock: 8,
	})
	if resp.status() != fiber.StatusOK {
		t.Fatalf("expected 200 on update, got %d body=%v", resp.status(), resp.json(t))
	}
	updated := resp.json(t)
	if updated["name"] != "Casque modifié" || updated["stock"] != float64(8) {
		t.Fatalf("unexpected updated product: %v", updated)
	}

	// Product referenced by an order: deletion must be refused.
	resp = doJSON(t, app, "DELETE", "/api/admin/products/1", token, nil)
	if resp.status() != fiber.StatusConflict {
		t.Fatalf("expected 409 for product referenced by orders, got %d", resp.status())
	}

	// A fresh product not referenced by orders can be deleted.
	resp = doJSON(t, app, "POST", "/api/admin/products/", token, models.ProductRequest{
		Name: "Produit jetable", Category: "Divers", Price: 5, Stock: 1,
	})
	if resp.status() != fiber.StatusCreated {
		t.Fatalf("expected 201, got %d", resp.status())
	}
	created := resp.json(t)
	id := int(created["id"].(float64))

	resp = doJSON(t, app, "DELETE", fmt.Sprintf("/api/admin/products/%d", id), token, nil)
	if resp.status() != fiber.StatusOK {
		t.Fatalf("expected 200 on delete, got %d body=%v", resp.status(), resp.json(t))
	}
}

func TestDeleteAdminProductNotFound(t *testing.T) {
	app, _, _ := newHandlerTestApp(t)
	resp := doJSON(t, app, "DELETE", "/api/admin/products/999", adminToken(t), nil)
	if resp.status() != fiber.StatusNotFound {
		t.Fatalf("expected 404, got %d", resp.status())
	}
}

func waitForProductChange(t *testing.T, changes <-chan events.ProductChange) events.ProductChange {
	t.Helper()
	select {
	case change := <-changes:
		return change
	case <-time.After(time.Second):
		t.Fatal("timed out waiting for product change event")
		return events.ProductChange{}
	}
}

func TestAdminProductMutationsPublishChanges(t *testing.T) {
	app, _, _ := newHandlerTestApp(t)
	token := adminToken(t)
	changes := events.SubscribeProductChanges()
	defer events.UnsubscribeProductChanges(changes)

	resp := doJSON(t, app, "POST", "/api/admin/products/", token, models.ProductRequest{
		Name: "Live Product", Category: "Electronics", Price: 12.5, Stock: 3,
	})
	if resp.status() != fiber.StatusCreated {
		t.Fatalf("expected 201, got %d body=%v", resp.status(), resp.json(t))
	}
	created := resp.json(t)
	if change := waitForProductChange(t, changes); change.Action != events.ProductCreated {
		t.Fatalf("expected created event, got %+v", change)
	}

	resp = doJSON(t, app, "PUT", "/api/admin/products/1", token, models.ProductRequest{
		Name: "Updated Product", Category: "Electronics", Price: 19.99, Stock: 4,
	})
	if resp.status() != fiber.StatusOK {
		t.Fatalf("expected 200, got %d body=%v", resp.status(), resp.json(t))
	}
	updated := waitForProductChange(t, changes)
	if updated.Action != events.ProductUpdated || updated.ProductID != 1 {
		t.Fatalf("expected updated event for product 1, got %+v", updated)
	}

	resp = doJSON(t, app, "DELETE", fmt.Sprintf("/api/admin/products/%d", int(created["id"].(float64))), token, nil)
	if resp.status() != fiber.StatusOK {
		t.Fatalf("expected 200, got %d body=%v", resp.status(), resp.json(t))
	}
	deleted := waitForProductChange(t, changes)
	if deleted.Action != events.ProductDeleted || deleted.ProductID != uint(created["id"].(float64)) {
		t.Fatalf("expected deleted event, got %+v", deleted)
	}
}

// ── Customer management ──

func TestGetAdminCustomersSearchAndStats(t *testing.T) {
	app, _, _ := newHandlerTestApp(t)

	resp := doJSON(t, app, "GET", "/api/admin/customers/?search=alice", adminToken(t), nil)
	if resp.status() != fiber.StatusOK {
		t.Fatalf("expected 200, got %d body=%v", resp.status(), resp.json(t))
	}
	body := resp.json(t)
	if body["total"] != float64(1) {
		t.Fatalf("expected 1 customer matching 'alice', got %v", body["total"])
	}
	items := body["items"].([]interface{})
	first := items[0].(map[string]interface{})
	if first["order_count"] != float64(1) || first["total_spent"] != float64(79.99) {
		t.Fatalf("expected order stats on customer, got %v", first)
	}
	if first["role"] != "client" {
		t.Fatalf("seeded customer should have role client, got %v", first["role"])
	}
}

func TestSetAdminCustomerActive(t *testing.T) {
	app, _, clientID := newHandlerTestApp(t)
	token := adminToken(t)

	resp := doJSON(t, app, "PUT", fmt.Sprintf("/api/admin/customers/%d/active", clientID), token, map[string]interface{}{"is_active": false})
	if resp.status() != fiber.StatusOK {
		t.Fatalf("expected 200, got %d body=%v", resp.status(), resp.json(t))
	}
	body := resp.json(t)
	user := body["user"].(map[string]interface{})
	if user["is_active"] != false {
		t.Fatalf("expected is_active=false, got %v", user["is_active"])
	}
	if msg, _ := body["message"].(string); msg == "" {
		t.Fatalf("expected a success message, got %v", body)
	}
}

func TestUpdateAdminCustomerRole(t *testing.T) {
	app, _, clientID := newHandlerTestApp(t)
	token := adminToken(t)

	resp := doJSON(t, app, "PUT", fmt.Sprintf("/api/admin/customers/%d", clientID), token,
		map[string]interface{}{"role": "admin"})
	if resp.status() != fiber.StatusOK {
		t.Fatalf("expected 200, got %d body=%v", resp.status(), resp.json(t))
	}
	if role := resp.json(t)["role"]; role != "admin" {
		t.Fatalf("expected role admin, got %v", role)
	}

	resp = doJSON(t, app, "PUT", fmt.Sprintf("/api/admin/customers/%d", clientID), token,
		map[string]interface{}{"role": "chauffeur"})
	if resp.status() != fiber.StatusBadRequest {
		t.Fatalf("invalid role should be rejected, got %d", resp.status())
	}
}

// ── Order management ──

func TestGetAdminOrdersFilterAndDetail(t *testing.T) {
	app, _, _ := newHandlerTestApp(t)
	token := adminToken(t)

	resp := doJSON(t, app, "GET", "/api/admin/orders/?status=pending", token, nil)
	if resp.status() != fiber.StatusOK {
		t.Fatalf("expected 200, got %d body=%v", resp.status(), resp.json(t))
	}
	if body := resp.json(t); body["total"] != float64(1) {
		t.Fatalf("expected 1 pending order, got %v", body["total"])
	}

	resp = doJSON(t, app, "GET", "/api/admin/orders/?status=livree", token, nil)
	if resp.status() != fiber.StatusBadRequest {
		t.Fatalf("invalid status filter should return 400, got %d", resp.status())
	}

	resp = doJSON(t, app, "GET", "/api/admin/orders/1", token, nil)
	if resp.status() != fiber.StatusOK {
		t.Fatalf("expected 200, got %d body=%v", resp.status(), resp.json(t))
	}
	body := resp.json(t)
	if _, ok := body["customer"].(map[string]interface{}); !ok {
		t.Fatalf("expected customer in order detail, got %v", body)
	}
}

func TestUpdateAdminOrderStatus(t *testing.T) {
	app, _, _ := newHandlerTestApp(t)
	token := adminToken(t)

	resp := doJSON(t, app, "PUT", "/api/admin/orders/1/status", token, map[string]string{"status": "shipped"})
	if resp.status() != fiber.StatusOK {
		t.Fatalf("expected 200, got %d body=%v", resp.status(), resp.json(t))
	}
	if msg, _ := resp.json(t)["message"].(string); msg == "" {
		t.Fatalf("expected a success message")
	}

	resp = doJSON(t, app, "PUT", "/api/admin/orders/1/status", token, map[string]string{"status": "statut_bidon"})
	if resp.status() != fiber.StatusBadRequest {
		t.Fatalf("invalid status should return 400, got %d", resp.status())
	}

	// Cancel the order, then confirm it becomes frozen.
	resp = doJSON(t, app, "PUT", "/api/admin/orders/1/status", token, map[string]string{"status": "cancelled"})
	if resp.status() != fiber.StatusOK {
		t.Fatalf("expected 200 on cancel, got %d", resp.status())
	}
	resp = doJSON(t, app, "PUT", "/api/admin/orders/1/status", token, map[string]string{"status": "delivered"})
	if resp.status() != fiber.StatusBadRequest {
		t.Fatalf("cancelled orders must be frozen, got %d", resp.status())
	}
}

// ── Statistics ──

func TestGetAdminStats(t *testing.T) {
	app, _, _ := newHandlerTestApp(t)
	resp := doJSON(t, app, "GET", "/api/admin/stats", adminToken(t), nil)
	if resp.status() != fiber.StatusOK {
		t.Fatalf("expected 200, got %d", resp.status())
	}
	body := resp.json(t)
	if body["total_users"] != float64(2) || body["total_orders"] != float64(1) || body["total_products"] != float64(1) {
		t.Fatalf("unexpected stats: %v", body)
	}
	if revenue := body["total_revenue"].(float64); revenue != float64(79.99) {
		t.Fatalf("expected revenue 79.99, got %v", body["total_revenue"])
	}
}
