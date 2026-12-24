/**
 * Engagement Event Bus
 * 
 * Publish-subscribe pattern for tracking user actions.
 * Every action (move completed, contact added, letter sent) publishes an event.
 * Subscribers handle: milestone checking, streak updating, snapshot aggregation.
 * This decouples feature code from engagement logic.
 */

export type EventType =
  | 'move_completed'
  | 'contact_added'
  | 'contact_stage_changed'
  | 'followup_sent'
  | 'letter_mailed'
  | 'bio_generated'
  | 'review_requested'
  | 'profile_refreshed'
  | 'group_post_created'
  | 'competitor_scan_completed'
  | 'user_login'
  | 'onboarding_completed';

export interface EngagementEvent {
  type: EventType;
  userId: string;
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

type EventHandler = (event: EngagementEvent) => Promise<void> | void;

class EventBus {
  private handlers: Map<EventType, EventHandler[]> = new Map();
  private globalHandlers: EventHandler[] = [];

  /**
   * Subscribe to a specific event type
   */
  on(eventType: EventType, handler: EventHandler): void {
    const existing = this.handlers.get(eventType) || [];
    existing.push(handler);
    this.handlers.set(eventType, existing);
  }

  /**
   * Subscribe to ALL events (useful for logging, analytics)
   */
  onAll(handler: EventHandler): void {
    this.globalHandlers.push(handler);
  }

  /**
   * Publish an event — all matching handlers run asynchronously.
   * Errors in handlers are caught and logged, never block the publisher.
   */
  async publish(event: EngagementEvent): Promise<void> {
    const handlers = [
      ...(this.handlers.get(event.type) || []),
      ...this.globalHandlers,
    ];

    // Fire all handlers concurrently, catch errors individually
    await Promise.allSettled(
      handlers.map(async (handler) => {
        try {
          await handler(event);
        } catch (error) {
          console.error(`[EventBus] Handler error for ${event.type}:`, error);
        }
      })
    );
  }
}

// Singleton event bus instance
export const eventBus = new EventBus();

/**
 * Helper to publish events with less boilerplate
 */
export function publishEvent(
  type: EventType,
  userId: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  return eventBus.publish({
    type,
    userId,
    timestamp: new Date(),
    metadata,
  });
}
