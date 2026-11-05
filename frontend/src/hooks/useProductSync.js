import { useEffect, useRef } from 'react'
import { API_URL } from '../api'
import { subscribeToProductChanges } from '../lib/productSync'

const PRODUCT_EVENT = 'products.changed'
const RECONNECT_DELAY = 5000

/**
 * Keeps a page's product data in sync with the backend.
 *
 * The primary channel is Server-Sent Events: admin mutations broadcast a
 * `products.changed` event and the callback re-fetches from the API. A polling
 * fallback (and a refresh when the tab regains focus) covers deployments with
 * several backend replicas, where an SSE event may be delivered to a different
 * instance than the one the browser is connected to. Same-browser tabs also
 * receive a BroadcastChannel/localStorage invalidation from the admin page.
 */
export default function useProductSync(onChange, { pollInterval = 10000 } = {}) {
  const onChangeRef = useRef(onChange)

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    let source = null
    let reconnectTimer = null
    let stopped = false

    const notify = () => {
      if (!stopped) onChangeRef.current?.()
    }

    const connect = () => {
      if (stopped || typeof window.EventSource === 'undefined') return

      source = new window.EventSource(`${API_URL}/api/products/events`)
      source.addEventListener(PRODUCT_EVENT, notify)
      source.onerror = () => {
        // EventSource retries automatically, but recreating it lets us apply a
        // fixed backoff and avoid piling up listeners after repeated failures.
        if (source) {
          source.removeEventListener(PRODUCT_EVENT, notify)
          source.close()
          source = null
        }
        if (!stopped) {
          reconnectTimer = window.setTimeout(connect, RECONNECT_DELAY)
        }
      }
    }

    connect()

    const pollTimer = window.setInterval(notify, pollInterval)

    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') notify()
    }

    window.addEventListener('focus', notify)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    const unsubscribeLocal = subscribeToProductChanges(notify)

    return () => {
      stopped = true
      window.clearInterval(pollTimer)
      window.clearTimeout(reconnectTimer)
      window.removeEventListener('focus', notify)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
      unsubscribeLocal()
      if (source) {
        source.removeEventListener(PRODUCT_EVENT, notify)
        source.close()
      }
    }
  }, [pollInterval])
}
