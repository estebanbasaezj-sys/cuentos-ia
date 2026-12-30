import db from './db';
import { v4 as uuid } from 'uuid';

export type EventType =
  | 'story_generate_started'
  | 'story_generate_completed'
  | 'credits_spent'
  | 'paywall_viewed'
  | 'subscribe_clicked'
  | 'subscribed'
  | 'topup_clicked'
  | 'topup_purchased'
  | 'export_pdf'
  | 'narration_generated'
  | 'image_regenerated'
  | 'guest_story'
  | 'guest_story_imported'
  | 'avatar_created';

export async function countEventsToday(eventType: EventType, userId: string): Promise<number> {
  const result = await db.get<{ cnt: number }>(
    "SELECT COUNT(*) AS cnt FROM telemetry_events WHERE user_id = ? AND event_type = ? AND created_at >= datetime('now', 'start of day')",
    userId, eventType
  );
  return result?.cnt || 0;
}

/** Total de eventos de hoy entre todos los usuarios. */
export async function countAllEventsToday(eventType: EventType): Promise<number> {
  const result = await db.get<{ cnt: number }>(
    "SELECT COUNT(*) AS cnt FROM telemetry_events WHERE event_type = ? AND created_at >= datetime('now', 'start of day')",
    eventType
  );
  return result?.cnt || 0;
}

export async function trackEvent(
  eventType: EventType,
  userId?: string,
  data?: Record<string, unknown>
): Promise<void> {
  try {
    await db.run(
      'INSERT INTO telemetry_events (id, user_id, event_type, event_data) VALUES (?, ?, ?, ?)',
      uuid(), userId || null, eventType, data ? JSON.stringify(data) : null
    );
  } catch (err) {
    console.error('Telemetry error:', err);
  }
}
