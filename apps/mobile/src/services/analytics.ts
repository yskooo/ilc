import { api } from './api';

// Anonymous session identifier for deduplication and unique viewer measurement when browsing as guest
const SESSION_ID = `sess-${Date.now()}-${Math.floor(Math.random() * 100000)}`;

export const analyticsService = {
  getSessionId(): string {
    return SESSION_ID;
  },

  async trackEvent(
    eventName:
      | 'member_registered'
      | 'member_active'
      | 'app_opened'
      | 'video_viewed'
      | 'video_engagement'
      | 'video_completed'
      | 'promotion_viewed'
      | 'promotion_clicked'
      | 'voucher_issued'
      | 'voucher_redeemed'
      | 'booking_initiated'
      | 'feedback_submitted',
    properties: Record<string, any> = {}
  ): Promise<void> {
    try {
      await api.fetch('/analytics', {
        method: 'POST',
        body: JSON.stringify({
          event_name: eventName,
          event_properties: {
            ...properties,
            session_id: SESSION_ID,
            source: 'mobile_app',
          },
        }),
      });
    } catch {
      // Non-blocking: analytics telemetry should never break mobile UI workflows
    }
  },
};

