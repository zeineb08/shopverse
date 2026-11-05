package events

import "sync"

// Product change actions broadcast to connected clients.
const (
	ProductCreated = "created"
	ProductUpdated = "updated"
	ProductDeleted = "deleted"
)

// ProductChange describes a change made to the product catalog.
type ProductChange struct {
	Action    string `json:"action"`
	ProductID uint   `json:"product_id"`
}

type productHub struct {
	mu          sync.RWMutex
	subscribers map[chan ProductChange]struct{}
}

var hub = &productHub{
	subscribers: make(map[chan ProductChange]struct{}),
}

// SubscribeProductChanges registers a listener for product changes. The caller
// must call UnsubscribeProductChanges when it stops listening.
func SubscribeProductChanges() chan ProductChange {
	ch := make(chan ProductChange, 8)
	hub.mu.Lock()
	hub.subscribers[ch] = struct{}{}
	hub.mu.Unlock()
	return ch
}

// UnsubscribeProductChanges removes and closes a listener channel.
func UnsubscribeProductChanges(ch chan ProductChange) {
	hub.mu.Lock()
	if _, ok := hub.subscribers[ch]; ok {
		delete(hub.subscribers, ch)
		close(ch)
	}
	hub.mu.Unlock()
}

// PublishProductChange notifies all local listeners. Delivery is best-effort:
// slow clients drop the event and recover through the client's polling
// fallback, so a stalled connection can never block an admin request.
func PublishProductChange(action string, productID uint) {
	change := ProductChange{Action: action, ProductID: productID}

	hub.mu.RLock()
	defer hub.mu.RUnlock()

	for ch := range hub.subscribers {
		select {
		case ch <- change:
		default:
		}
	}
}
