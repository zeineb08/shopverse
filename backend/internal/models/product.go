package models

import (
	"errors"
	"time"
)

type Product struct {
	ID            uint      `json:"id" gorm:"primaryKey"`
	Name          string    `json:"name" gorm:"size:255;not null"`
	Description   string    `json:"description" gorm:"type:text"`
	Category      string    `json:"category" gorm:"size:100;index"`
	Price         float64   `json:"price" gorm:"not null"`
	OriginalPrice float64   `json:"original_price"`
	Stock         int       `json:"stock" gorm:"default:0"`
	Rating        float64   `json:"rating"`
	ReviewCount   int       `json:"review_count"`
	Badge         string    `json:"badge" gorm:"size:50"`
	Emoji         string    `json:"emoji" gorm:"size:10"`
	Color         string    `json:"color" gorm:"size:50"`
	ImageURL      string    `json:"image_url" gorm:"size:500"`
	CreatedAt     time.Time `json:"created_at"`
}

type ProductRequest struct {
	Name          string  `json:"name"`
	Description   string  `json:"description"`
	Category      string  `json:"category"`
	Price         float64 `json:"price"`
	OriginalPrice float64 `json:"original_price"`
	Stock         int     `json:"stock"`
	Rating        float64 `json:"rating"`
	ReviewCount   int     `json:"review_count"`
	Badge         string  `json:"badge"`
	Emoji         string  `json:"emoji"`
	Color         string  `json:"color"`
	ImageURL      string  `json:"image_url"`
}

func (p *ProductRequest) Validate() error {
	// Used by admin handlers so validation can be unit-tested without a database.
	if p.Name == "" {
		return errors.New("product name is required")
	}
	if p.Category == "" {
		return errors.New("product category is required")
	}
	if p.Price <= 0 {
		return errors.New("product price must be greater than 0")
	}
	if p.Stock < 0 {
		return errors.New("product stock cannot be negative")
	}
	return nil
}
