package events

import (
	"testing"
	"time"
)

func TestPublishProductChangeReachesSubscribers(t *testing.T) {
	changes := SubscribeProductChanges()
	defer UnsubscribeProductChanges(changes)

	PublishProductChange(ProductUpdated, 42)

	select {
	case change := <-changes:
		if change.Action != ProductUpdated || change.ProductID != 42 {
			t.Fatalf("unexpected product change: %+v", change)
		}
	case <-time.After(time.Second):
		t.Fatal("timed out waiting for product change")
	}
}

func TestUnsubscribeStopsDelivery(t *testing.T) {
	changes := SubscribeProductChanges()
	UnsubscribeProductChanges(changes)

	PublishProductChange(ProductDeleted, 7)

	if _, ok := <-changes; ok {
		t.Fatal("expected the subscriber channel to be closed")
	}
}
