// Cross-tab product change notifications.
//
// SSE reaches every open tab, but a proxy, a multi-replica deployment or a
// browser that has not loaded the latest bundle can delay or miss an event.
// The admin panel and the storefront normally run in the same browser, so a
// BroadcastChannel with a localStorage fallback gives same-browser tabs an
// immediate invalidation signal that does not depend on the backend.

export const PRODUCT_SYNC_CHANNEL = 'shopverse:products'
export const PRODUCT_SYNC_STORAGE_KEY = 'shopverse:products:changed'

let outboundChannel = null

function getOutboundChannel() {
  if (typeof window === 'undefined' || typeof window.BroadcastChannel === 'undefined') {
    return null
  }
  if (!outboundChannel) {
    outboundChannel = new window.BroadcastChannel(PRODUCT_SYNC_CHANNEL)
  }
  return outboundChannel
}

function changeMessage(action, productId) {
  return {
    action,
    productId,
    at: Date.now(),
    nonce: Math.random().toString(36).slice(2),
  }
}

// broadcastProductChange tells other tabs in this browser that the catalog
// changed. Call it after an admin create, update or delete succeeds.
export function broadcastProductChange(action, productId) {
  if (typeof window === 'undefined') return

  const message = changeMessage(action, productId)

  try {
    const channel = getOutboundChannel()
    if (channel) channel.postMessage(message)
  } catch {
    // Fall through to the storage signal.
  }

  try {
    // Storage events do not fire in the tab that writes the value, which is
    // exactly what we need: the admin tab already refreshes itself.
    window.localStorage.setItem(PRODUCT_SYNC_STORAGE_KEY, JSON.stringify(message))
  } catch {
    // localStorage can be unavailable (private mode); SSE still applies.
  }
}

// subscribeToProductChanges registers a listener for same-browser catalog
// changes and returns an unsubscribe function.
export function subscribeToProductChanges(onChange) {
  if (typeof window === 'undefined') return () => {}

  let channel = null
  try {
    if (typeof window.BroadcastChannel !== 'undefined') {
      channel = new window.BroadcastChannel(PRODUCT_SYNC_CHANNEL)
      channel.onmessage = () => onChange()
    }
  } catch {
    channel = null
  }

  const onStorage = (event) => {
    if (event.key === PRODUCT_SYNC_STORAGE_KEY) onChange()
  }
  window.addEventListener('storage', onStorage)

  return () => {
    if (channel) {
      channel.onmessage = null
      channel.close()
    }
    window.removeEventListener('storage', onStorage)
  }
}
