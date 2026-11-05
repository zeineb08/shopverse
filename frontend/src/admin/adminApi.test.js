import { describe, expect, it } from 'vitest'
import { formatPrice, formatDate, ORDER_STATUSES, PRODUCT_CATEGORIES } from './adminApi'

describe('formatPrice', () => {
  it('formats a price in dollars with the US convention', () => {
    expect(formatPrice(79.99)).toContain('$79.99')
  })

  it('handles missing or zero values', () => {
    expect(formatPrice(null)).toContain('$0.00')
    expect(formatPrice(undefined)).toContain('$0.00')
    expect(formatPrice(0)).toContain('$0.00')
  })
})

describe('formatDate', () => {
  it('returns an English-formatted date string', () => {
    const formatted = formatDate('2026-03-15T10:00:00Z')
    expect(typeof formatted).toBe('string')
    expect(formatted.length).toBeGreaterThan(0)
    expect(formatted).toMatch(/2026/)
  })
})

describe('ORDER_STATUSES', () => {
  it('exposes the five admin-managed statuses with English labels', () => {
    expect(Object.keys(ORDER_STATUSES).sort()).toEqual([
      'cancelled', 'confirmed', 'delivered', 'pending', 'shipped',
    ])
    expect(ORDER_STATUSES.pending.label).toBe('Pending')
    expect(ORDER_STATUSES.cancelled.label).toBe('Cancelled')
  })

  it('gives every status a badge color class', () => {
    for (const status of Object.values(ORDER_STATUSES)) {
      expect(status.color).toMatch(/bg-/)
    }
  })
})

describe('PRODUCT_CATEGORIES', () => {
  it('matches the seeded store categories', () => {
    expect(PRODUCT_CATEGORIES).toContain('Electronics')
    expect(PRODUCT_CATEGORIES).toContain('Food & Drinks')
    expect(PRODUCT_CATEGORIES).toContain('Home & Living')
    expect(PRODUCT_CATEGORIES.length).toBe(6)
  })
})
