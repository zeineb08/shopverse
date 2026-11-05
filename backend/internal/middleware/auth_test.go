package middleware

import (
	"io"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gofiber/fiber/v2"
)

func newAdminTestApp() *fiber.App {
	app := fiber.New()
	app.Get("/api/open", func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{"ok": true})
	})
	app.Get("/api/private", Protected(), func(c *fiber.Ctx) error {
		role, _ := c.Locals("role").(string)
		return c.JSON(fiber.Map{"ok": true, "role": role})
	})
	app.Get("/api/admin", Protected(), AdminOnly(), func(c *fiber.Ctx) error {
		return c.JSON(fiber.Map{"ok": true})
	})
	return app
}

func bearer(t *testing.T, userID uint, email, role string) string {
	t.Helper()
	token, err := GenerateToken(userID, email, role)
	if err != nil {
		t.Fatalf("GenerateToken error: %v", err)
	}
	return "Bearer " + token
}

func TestAdminOnlyRejectsAnonymous(t *testing.T) {
	app := newAdminTestApp()
	req := httptest.NewRequest("GET", "/api/admin", nil)
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}
	if resp.StatusCode != fiber.StatusUnauthorized {
		t.Fatalf("expected 401 for anonymous request, got %d", resp.StatusCode)
	}
}

func TestAdminOnlyRejectsRegularClient(t *testing.T) {
	app := newAdminTestApp()
	req := httptest.NewRequest("GET", "/api/admin", nil)
	req.Header.Set("Authorization", bearer(t, 1, "client@example.com", "client"))
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}
	if resp.StatusCode != fiber.StatusForbidden {
		t.Fatalf("expected 403 for regular client, got %d", resp.StatusCode)
	}
}

func TestAdminOnlyAllowsAdmin(t *testing.T) {
	app := newAdminTestApp()
	req := httptest.NewRequest("GET", "/api/admin", nil)
	req.Header.Set("Authorization", bearer(t, 1, "admin@shopverse.com", "admin"))
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}
	if resp.StatusCode != fiber.StatusOK {
		t.Fatalf("expected 200 for admin, got %d", resp.StatusCode)
	}
}

func TestProtectedCarriesRole(t *testing.T) {
	app := newAdminTestApp()
	req := httptest.NewRequest("GET", "/api/private", nil)
	req.Header.Set("Authorization", bearer(t, 2, "client@example.com", "client"))
	resp, err := app.Test(req)
	if err != nil {
		t.Fatalf("app.Test error: %v", err)
	}
	if resp.StatusCode != fiber.StatusOK {
		t.Fatalf("expected 200, got %d", resp.StatusCode)
	}
	body, _ := io.ReadAll(resp.Body)
	if want := `"role":"client"`; !strings.Contains(string(body), want) {
		t.Fatalf("expected claims role %q in response %s", want, string(body))
	}
}
