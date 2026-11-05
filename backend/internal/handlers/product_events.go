package handlers

import (
	"bufio"
	"encoding/json"
	"fmt"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/shopverse/backend/internal/events"
)

const productEventsHeartbeat = 20 * time.Second

// ProductEvents streams product catalog changes to connected clients using
// Server-Sent Events. The endpoint is public because the product catalog is
// public and EventSource cannot attach the JWT Authorization header.
func ProductEvents(c *fiber.Ctx) error {
	c.Set("Content-Type", "text/event-stream")
	c.Set("Cache-Control", "no-cache, no-transform")
	c.Set("Connection", "keep-alive")
	c.Set("X-Accel-Buffering", "no")

	changes := events.SubscribeProductChanges()

	c.Context().SetBodyStreamWriter(func(w *bufio.Writer) {
		defer events.UnsubscribeProductChanges(changes)

		// Tell EventSource how long to wait before reconnecting and confirm
		// that the stream is ready.
		if _, err := fmt.Fprint(w, "retry: 5000\nevent: ready\ndata: {}\n\n"); err != nil {
			return
		}
		if err := w.Flush(); err != nil {
			return
		}

		heartbeat := time.NewTicker(productEventsHeartbeat)
		defer heartbeat.Stop()

		for {
			select {
			case change, ok := <-changes:
				if !ok {
					return
				}
				payload, err := json.Marshal(change)
				if err != nil {
					continue
				}
				if _, err := fmt.Fprintf(w, "event: products.changed\ndata: %s\n\n", payload); err != nil {
					return
				}
				if err := w.Flush(); err != nil {
					return
				}
			case <-heartbeat.C:
				if _, err := fmt.Fprint(w, ": keep-alive\n\n"); err != nil {
					return
				}
				if err := w.Flush(); err != nil {
					return
				}
			}
		}
	})

	return nil
}
