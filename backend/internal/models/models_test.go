package models

import "testing"

func TestProductRequestValidate(t *testing.T) {
	tests := []struct {
		name    string
		request ProductRequest
		wantErr bool
	}{
		{
			name:    "valid product",
			request: ProductRequest{Name: "Casque", Category: "Electronics", Price: 79.99, Stock: 10},
			wantErr: false,
		},
		{
			name:    "missing name",
			request: ProductRequest{Name: "", Category: "Electronics", Price: 10},
			wantErr: true,
		},
		{
			name:    "missing category",
			request: ProductRequest{Name: "Test", Category: "", Price: 10},
			wantErr: true,
		},
		{
			name:    "zero price",
			request: ProductRequest{Name: "Test", Category: "Electronics", Price: 0},
			wantErr: true,
		},
		{
			name:    "negative price",
			request: ProductRequest{Name: "Test", Category: "Electronics", Price: -5},
			wantErr: true,
		},
		{
			name:    "negative stock",
			request: ProductRequest{Name: "Test", Category: "Electronics", Price: 10, Stock: -1},
			wantErr: true,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			err := tt.request.Validate()
			if (err != nil) != tt.wantErr {
				t.Fatalf("Validate() error = %v, wantErr = %v", err, tt.wantErr)
			}
			if err != nil && err.Error() == "" {
				t.Fatal("expected a non-empty validation message")
			}
		})
	}
}

func TestIsValidOrderStatus(t *testing.T) {
	valid := []string{"pending", "confirmed", "shipped", "delivered", "cancelled"}
	for _, s := range valid {
		if !IsValidOrderStatus(s) {
			t.Errorf("expected %q to be valid", s)
		}
	}
	invalid := []string{"", "livree", "SHIPPED", "pending ", "refund"}
	for _, s := range invalid {
		if IsValidOrderStatus(s) {
			t.Errorf("expected %q to be invalid", s)
		}
	}
}
