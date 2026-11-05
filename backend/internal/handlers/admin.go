package handlers

import (
	"fmt"
	"log"
	"strings"

	"github.com/gofiber/fiber/v2"
	"github.com/shopverse/backend/internal/database"
	"github.com/shopverse/backend/internal/events"
	"github.com/shopverse/backend/internal/models"
)

// ──────────────────────────────────────────────────────────────
// Helpers
// ──────────────────────────────────────────────────────────────

const defaultAdminPerPage = 10
const maxAdminPerPage = 100

type PaginatedResponse struct {
	Items      interface{} `json:"items"`
	Total      int64       `json:"total"`
	Page       int         `json:"page"`
	TotalPages int64       `json:"total_pages"`
}

func parsePagination(c *fiber.Ctx) (page int, limit int, offset int) {
	page = c.QueryInt("page", 1)
	limit = c.QueryInt("limit", defaultAdminPerPage)
	if page < 1 {
		page = 1
	}
	if limit < 1 {
		limit = defaultAdminPerPage
	}
	if limit > maxAdminPerPage {
		limit = maxAdminPerPage
	}
	offset = (page - 1) * limit
	return
}

func totalPages(total int64, limit int) int64 {
	if limit <= 0 {
		return 1
	}
	pages := (total + int64(limit) - 1) / int64(limit)
	if pages < 1 {
		return 1
	}
	return pages
}

// ──────────────────────────────────────────────────────────────
// Dashboard statistics
// ──────────────────────────────────────────────────────────────

type AdminStats struct {
	TotalUsers    int64   `json:"total_users"`
	TotalProducts int64   `json:"total_products"`
	TotalOrders   int64   `json:"total_orders"`
	PendingOrders int64   `json:"pending_orders"`
	TotalRevenue  float64 `json:"total_revenue"`
	LowStock      int64   `json:"low_stock"`
}

func GetAdminStats(c *fiber.Ctx) error {
	var stats AdminStats

	if err := database.DB.Model(&models.User{}).Count(&stats.TotalUsers).Error; err != nil {
		log.Printf("Error fetching user count: %v", err)
	}
	if err := database.DB.Model(&models.Order{}).Count(&stats.TotalOrders).Error; err != nil {
		log.Printf("Error fetching order count: %v", err)
	}
	if err := database.DB.Model(&models.Order{}).Where("status = ?", models.OrderStatusPending).Count(&stats.PendingOrders).Error; err != nil {
		log.Printf("Error fetching pending order count: %v", err)
	}
	if err := database.DB.Model(&models.Order{}).Where("status != ?", models.OrderStatusCancelled).
		Select("COALESCE(SUM(total_amount), 0)").Scan(&stats.TotalRevenue).Error; err != nil {
		log.Printf("Error fetching revenue: %v", err)
	}

	if err := database.DB.Model(&models.Product{}).Count(&stats.TotalProducts).Error; err != nil {
		log.Printf("Error fetching product count: %v", err)
	}
	if err := database.DB.Model(&models.Product{}).Where("stock <= ?", 5).Count(&stats.LowStock).Error; err != nil {
		log.Printf("Error fetching low stock count: %v", err)
	}

	return c.JSON(stats)
}

// ──────────────────────────────────────────────────────────────
// Product management
// ──────────────────────────────────────────────────────────────

func GetAdminProducts(c *fiber.Ctx) error {
	c.Set("Cache-Control", "no-store")

	page, limit, offset := parsePagination(c)
	search := strings.TrimSpace(c.Query("search"))
	category := c.Query("category")

	query := database.DB.Model(&models.Product{})
	if search != "" {
		query = query.Where("LOWER(name) LIKE ?", "%"+strings.ToLower(search)+"%")
	}
	if category != "" {
		query = query.Where("category = ?", category)
	}

	var products []models.Product
	var total int64

	if err := query.Count(&total).Error; err != nil {
		log.Printf("Error counting products: %v", err)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Unable to count products",
		})
	}

	if err := query.Order("created_at DESC").Limit(limit).Offset(offset).Find(&products).Error; err != nil {
		log.Printf("Error fetching products: %v", err)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Unable to fetch products",
		})
	}

	return c.JSON(PaginatedResponse{
		Items:      products,
		Total:      total,
		Page:       page,
		TotalPages: totalPages(total, limit),
	})
}

func applyProductRequest(product *models.Product, req *models.ProductRequest) {
	product.Name = req.Name
	product.Description = req.Description
	product.Category = req.Category
	product.Price = req.Price
	product.OriginalPrice = req.OriginalPrice
	product.Stock = req.Stock
	product.Rating = req.Rating
	product.ReviewCount = req.ReviewCount
	product.Badge = req.Badge
	product.Emoji = req.Emoji
	product.Color = req.Color
	product.ImageURL = req.ImageURL
}

func CreateAdminProduct(c *fiber.Ctx) error {
	var req models.ProductRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid request body",
		})
	}

	if err := req.Validate(); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	var product models.Product
	applyProductRequest(&product, &req)

	if result := database.DB.Create(&product); result.Error != nil {
		log.Printf("Error creating product: %v", result.Error)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Unable to create the product",
		})
	}

	events.PublishProductChange(events.ProductCreated, product.ID)

	return c.Status(fiber.StatusCreated).JSON(product)
}

func UpdateAdminProduct(c *fiber.Ctx) error {
	id := c.Params("id")

	var product models.Product
	if result := database.DB.First(&product, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "Product not found",
		})
	}

	var req models.ProductRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid request body",
		})
	}

	if err := req.Validate(); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": err.Error(),
		})
	}

	applyProductRequest(&product, &req)

	if result := database.DB.Save(&product); result.Error != nil {
		log.Printf("Error updating product: %v", result.Error)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Unable to update the product",
		})
	}

	events.PublishProductChange(events.ProductUpdated, product.ID)

	return c.JSON(product)
}

func DeleteAdminProduct(c *fiber.Ctx) error {
	id := c.Params("id")

	var product models.Product
	if result := database.DB.First(&product, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "Product not found",
		})
	}

	// Refuse to delete a product referenced by past orders, to keep order
	// history intact (deletion is not a destructive cascade).
	var referenced int64
	if err := database.DB.Model(&models.OrderItem{}).Where("product_id = ?", product.ID).Count(&referenced).Error; err != nil {
		log.Printf("Error checking product references: %v", err)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Unable to check orders referencing this product",
		})
	}
	if referenced > 0 {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{
			"error": fmt.Sprintf("This product appears in %d past order(s) and cannot be deleted", referenced),
		})
	}

	if result := database.DB.Delete(&product); result.Error != nil {
		log.Printf("Error deleting product: %v", result.Error)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Unable to delete the product",
		})
	}

	events.PublishProductChange(events.ProductDeleted, product.ID)

	return c.JSON(fiber.Map{
		"message": "Product deleted successfully",
		"id":      product.ID,
	})
}

// ──────────────────────────────────────────────────────────────
// Customer management
// ──────────────────────────────────────────────────────────────

type AdminCustomer struct {
	models.User
	OrderCount int64   `json:"order_count"`
	TotalSpent float64 `json:"total_spent"`
}

type customerStatsRow struct {
	UserID     uint    `json:"user_id"`
	OrderCount int64   `json:"order_count"`
	TotalSpent float64 `json:"total_spent"`
}

// buildCustomerStats loads aggregate order info for the given user IDs.
func buildCustomerStats(users []models.User) map[uint]customerStatsRow {
	stats := map[uint]customerStatsRow{}
	if len(users) == 0 {
		return stats
	}

	ids := make([]uint, 0, len(users))
	for _, u := range users {
		ids = append(ids, u.ID)
	}

	var rows []customerStatsRow
	if err := database.DB.Model(&models.Order{}).
		Select("user_id, COUNT(*) as order_count, COALESCE(SUM(total_amount), 0) as total_spent").
		Where("user_id IN ?", ids).
		Group("user_id").
		Scan(&rows).Error; err != nil {
		log.Printf("Error fetching customer stats: %v", err)
	}

	for _, row := range rows {
		stats[row.UserID] = row
	}
	return stats
}

func GetAdminCustomers(c *fiber.Ctx) error {
	page, limit, offset := parsePagination(c)
	search := strings.TrimSpace(c.Query("search"))
	role := c.Query("role")

	query := database.DB.Model(&models.User{})
	if search != "" {
		like := "%" + strings.ToLower(search) + "%"
		query = query.Where("LOWER(name) LIKE ? OR LOWER(email) LIKE ?", like, like)
	}
	if role == models.RoleAdmin || role == models.RoleClient {
		query = query.Where("role = ?", role)
	}

	var users []models.User
	var total int64

	if err := query.Count(&total).Error; err != nil {
		log.Printf("Error counting customers: %v", err)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Unable to count customers",
		})
	}

	if err := query.Order("created_at DESC").Limit(limit).Offset(offset).Find(&users).Error; err != nil {
		log.Printf("Error fetching customers: %v", err)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Unable to fetch customers",
		})
	}

	stats := buildCustomerStats(users)
	customers := make([]AdminCustomer, 0, len(users))
	for _, u := range users {
		customer := AdminCustomer{User: u}
		if row, ok := stats[u.ID]; ok {
			customer.OrderCount = row.OrderCount
			customer.TotalSpent = row.TotalSpent
		}
		customers = append(customers, customer)
	}

	return c.JSON(PaginatedResponse{
		Items:      customers,
		Total:      total,
		Page:       page,
		TotalPages: totalPages(total, limit),
	})
}

func GetAdminCustomer(c *fiber.Ctx) error {
	id := c.Params("id")

	var user models.User
	if result := database.DB.First(&user, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "Customer not found",
		})
	}

	var orders []models.Order
	if result := database.DB.Preload("Items.Product").Where("user_id = ?", user.ID).
		Order("created_at DESC").Find(&orders); result.Error != nil {
		log.Printf("Error fetching customer orders: %v", result.Error)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Unable to fetch the customer's orders",
		})
	}

	stats := buildCustomerStats([]models.User{user})
	customer := AdminCustomer{User: user}
	if row, ok := stats[user.ID]; ok {
		customer.OrderCount = row.OrderCount
		customer.TotalSpent = row.TotalSpent
	}

	return c.JSON(fiber.Map{
		"customer": customer,
		"orders":   orders,
	})
}

type UpdateCustomerRequest struct {
	Name     *string `json:"name"`
	Email    *string `json:"email"`
	Role     *string `json:"role"`
	IsActive *bool   `json:"is_active"`
}

func UpdateAdminCustomer(c *fiber.Ctx) error {
	id := c.Params("id")

	var user models.User
	if result := database.DB.First(&user, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "Customer not found",
		})
	}

	var req UpdateCustomerRequest
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid request body",
		})
	}

	currentAdminID, _ := c.Locals("userID").(uint)
	isSelf := currentAdminID == user.ID
	fullName := ""
	if req.Name != nil {
		fullName = strings.TrimSpace(*req.Name)
	}
	targetRole := ""
	if req.Role != nil {
		targetRole = strings.TrimSpace(*req.Role)
	}
	deactivating := req.IsActive != nil && !*req.IsActive

	if isSelf && (targetRole != "" && targetRole != user.Role || fullName != "" && fullName != user.Name || deactivating) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "You cannot modify your own administrator account",
		})
	}

	if req.Name != nil {
		if fullName == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "Name cannot be empty",
			})
		}
		user.Name = fullName
	}

	if req.Email != nil {
		email := strings.TrimSpace(strings.ToLower(*req.Email))
		if email == "" {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "Email cannot be empty",
			})
		}
		if email != user.Email {
			var existing models.User
			if result := database.DB.Where("email = ? AND id != ?", email, user.ID).First(&existing); result.Error == nil {
				return c.Status(fiber.StatusConflict).JSON(fiber.Map{
					"error": "This email is already used by another account",
				})
			}
			user.Email = email
		}
	}

	if req.Role != nil {
		role := strings.TrimSpace(*req.Role)
		if role != models.RoleAdmin && role != models.RoleClient {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "Invalid role (accepted values: admin, client)",
			})
		}
		user.Role = role
	}

	if err := database.DB.Save(&user).Error; err != nil {
		log.Printf("Error updating customer: %v", err)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Unable to update the customer",
		})
	}

	return c.JSON(user)
}

func SetAdminCustomerActive(c *fiber.Ctx) error {
	id := c.Params("id")

	var user models.User
	if result := database.DB.First(&user, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "Customer not found",
		})
	}

	var req struct {
		IsActive bool `json:"is_active"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid request body",
		})
	}

	currentAdminID, _ := c.Locals("userID").(uint)
	if currentAdminID == user.ID && !req.IsActive {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "You cannot deactivate your own account",
		})
	}

	user.IsActive = req.IsActive
	if err := database.DB.Save(&user).Error; err != nil {
		log.Printf("Error updating customer status: %v", err)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Unable to change the account status",
		})
	}

	if req.IsActive {
		return c.JSON(fiber.Map{
			"message": "Customer account activated successfully",
			"user":    user,
		})
	}
	return c.JSON(fiber.Map{
		"message": "Customer account deactivated successfully",
		"user":    user,
	})
}

// ──────────────────────────────────────────────────────────────
// Order management
// ──────────────────────────────────────────────────────────────

func GetAdminOrders(c *fiber.Ctx) error {
	page, limit, offset := parsePagination(c)
	search := strings.TrimSpace(c.Query("search"))
	status := c.Query("status")

	query := database.DB.Model(&models.Order{})
	if status != "" {
		if !models.IsValidOrderStatus(status) {
			return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
				"error": "Invalid order status",
			})
		}
		query = query.Where("orders.status = ?", status)
	}
	if search != "" {
		query = query.Joins("JOIN users ON users.id = orders.user_id").
			Where("LOWER(users.name) LIKE ? OR LOWER(users.email) LIKE ? OR CAST(orders.id AS CHAR) LIKE ?",
				strings.ToLower(search), strings.ToLower(search), "%"+search+"%")
	}

	var orders []models.Order
	var total int64

	if err := query.Count(&total).Error; err != nil {
		log.Printf("Error counting orders: %v", err)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Unable to count orders",
		})
	}

	// The users join is 1:1 (belongs-to), so no DISTINCT is needed; MySQL 8
	// rejects ORDER BY on a non-selected column when SELECT DISTINCT is used.
	db := query.Select("orders.*").
		Preload("Items.Product").
		Preload("User").
		Order("orders.created_at DESC").
		Limit(limit).
		Offset(offset)
	if result := db.Find(&orders); result.Error != nil {
		log.Printf("Error fetching orders: %v", result.Error)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Unable to fetch orders",
		})
	}

	return c.JSON(PaginatedResponse{
		Items:      orders,
		Total:      total,
		Page:       page,
		TotalPages: totalPages(total, limit),
	})
}

func GetAdminOrder(c *fiber.Ctx) error {
	id := c.Params("id")

	var order models.Order
	if result := database.DB.Preload("Items.Product").First(&order, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "Order not found",
		})
	}

	var customer models.User
	database.DB.First(&customer, order.UserID)

	return c.JSON(fiber.Map{
		"order":    order,
		"customer": customer,
	})
}

func UpdateAdminOrderStatus(c *fiber.Ctx) error {
	id := c.Params("id")

	var order models.Order
	if result := database.DB.First(&order, id); result.Error != nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{
			"error": "Order not found",
		})
	}

	var req struct {
		Status string `json:"status"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "Invalid request body",
		})
	}
	req.Status = strings.TrimSpace(req.Status)
	if !models.IsValidOrderStatus(req.Status) {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": fmt.Sprintf("Invalid status (accepted values: %s)", strings.Join(models.OrderStatuses, ", ")),
		})
	}

	if order.Status == models.OrderStatusCancelled {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "A cancelled order cannot be modified",
		})
	}
	if req.Status == models.OrderStatusPending {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{
			"error": "The 'pending' status cannot be reassigned",
		})
	}

	order.Status = req.Status
	if err := database.DB.Save(&order).Error; err != nil {
		log.Printf("Error updating order status: %v", err)
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{
			"error": "Unable to update the order status",
		})
	}

	database.DB.Preload("Items.Product").First(&order, order.ID)

	return c.JSON(fiber.Map{
		"message": "Order status updated successfully",
		"order":   order,
	})
}
