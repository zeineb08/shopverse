package main

import (
	"log"
	"os"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/cors"
	"github.com/gofiber/fiber/v2/middleware/logger"
	"github.com/gofiber/fiber/v2/middleware/recover"
	"github.com/shopverse/backend/internal/database"
	"github.com/shopverse/backend/internal/handlers"
	"github.com/shopverse/backend/internal/middleware"
)

func main() {
	database.Connect()

	app := fiber.New(fiber.Config{
		ErrorHandler: func(c *fiber.Ctx, err error) error {
			code := fiber.StatusInternalServerError
			if e, ok := err.(*fiber.Error); ok {
				code = e.Code
			}
			return c.Status(code).JSON(fiber.Map{"error": err.Error()})
		},
	})

	app.Use(logger.New())
	app.Use(recover.New())

	frontendOrigin := os.Getenv("FRONTEND_ORIGIN")
	if frontendOrigin == "" {
		frontendOrigin = "http://localhost:3000"
	}

	allowCredentials := frontendOrigin != "*"

	app.Use(cors.New(cors.Config{
		AllowOrigins:     frontendOrigin,
		AllowMethods:     "GET,POST,PUT,DELETE,OPTIONS",
		AllowHeaders:     "Origin,Content-Type,Accept,Authorization",
		AllowCredentials: allowCredentials,
	}))

	app.Get("/health", func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{"status": "healthy"})
	})

	api := app.Group("/api")

	auth := api.Group("/auth")
	auth.Post("/register", handlers.Register)
	auth.Post("/login", handlers.Login)

	products := api.Group("/products")
	products.Get("/", handlers.GetProducts)
	// Keep /events before /:id so "events" is not treated as a product ID.
	products.Get("/events", handlers.ProductEvents)
	products.Get("/:id", handlers.GetProduct)
	// Product mutation is now restricted to administrators; previously any
	// logged-in user could create products.
	products.Post("/", middleware.Protected(), middleware.AdminOnly(), handlers.CreateProduct)

	cart := api.Group("/cart", middleware.Protected())
	cart.Get("/", handlers.GetCart)
	cart.Post("/", handlers.AddToCart)
	cart.Put("/:id", handlers.UpdateCartItem)
	cart.Delete("/:id", handlers.RemoveCartItem)

	orders := api.Group("/orders", middleware.Protected())
	orders.Get("/", handlers.GetOrders)
	orders.Post("/", handlers.CreateOrder)

	// ── Admin dashboard: restricted to authenticated admins ──
	admin := api.Group("/admin", middleware.Protected(), middleware.AdminOnly())
	admin.Get("/stats", handlers.GetAdminStats)

	adminProducts := admin.Group("/products")
	adminProducts.Get("/", handlers.GetAdminProducts)
	adminProducts.Post("/", handlers.CreateAdminProduct)
	adminProducts.Put("/:id", handlers.UpdateAdminProduct)
	adminProducts.Delete("/:id", handlers.DeleteAdminProduct)

	adminCustomers := admin.Group("/customers")
	adminCustomers.Get("/", handlers.GetAdminCustomers)
	adminCustomers.Get("/:id", handlers.GetAdminCustomer)
	adminCustomers.Put("/:id", handlers.UpdateAdminCustomer)
	adminCustomers.Put("/:id/active", handlers.SetAdminCustomerActive)

	adminOrders := admin.Group("/orders")
	adminOrders.Get("/", handlers.GetAdminOrders)
	adminOrders.Get("/:id", handlers.GetAdminOrder)
	adminOrders.Put("/:id/status", handlers.UpdateAdminOrderStatus)

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Server starting on port %s", port)
	log.Fatal(app.Listen(":" + port))
}
