import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  broadcastProductChange,
  PRODUCT_SYNC_STORAGE_KEY,
  subscribeToProductChanges,
} from './productSync'

describe('productSync', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('writes a cross-tab change signal', () => {
    broadcastProductChange('created', 42)

    const stored = JSON.parse(window.localStorage.getItem(PRODUCT_SYNC_STORAGE_KEY))
    expect(stored.action).toBe('created')
    expect(stored.productId).toBe(42)
  })

  it('notifies subscribers when another tab writes the signal', () => {
    const onChange = vi.fn()
    const unsubscribe = subscribeToProductChanges(onChange)

    window.dispatchEvent(
      new StorageEvent('storage', {
        key: PRODUCT_SYNC_STORAGE_KEY,
        newValue: JSON.stringify({ action: 'updated', productId: 7 }),
      })
    )

    expect(onChange).toHaveBeenCalledTimes(1)
    unsubscribe()
  })

  it('stops notifying after unsubscribe', () => {
    const onChange = vi.fn()
    const unsubscribe = subscribeToProductChanges(onChange)
    unsubscribe()

    window.dispatchEvent(new StorageEvent('storage', { key: PRODUCT_SYNC_STORAGE_KEY }))

    expect(onChange).not.toHaveBeenCalled()
  })
})
