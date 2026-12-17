export type UserRole = 'member' | 'merchant' | 'staff' | 'editor' | 'admin' | 'super_admin';

export type AccountStatus = 'active' | 'suspended' | 'deleted';

export interface UserProfile {
  id: string;
  email: string;
  display_name: string;
  avatar_url?: string | null;
  account_status: AccountStatus;
  role: UserRole;
  points_balance?: number;
  merchant_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SanitizedMemberProfile {
  id: string;
  display_name: string;
  membership_code: string;
  status: AccountStatus;
  created_at: string;
}

export type MembershipCardStatus = 'active' | 'inactive' | 'revoked';

export interface MembershipCard {
  id: string;
  user_id: string;
  public_membership_code: string; // Opaque code (e.g., "ILC-9B8A-7C2D") - NEVER contains PII
  status: MembershipCardStatus;
  created_at: string;
}

export type VideoStatus = 'draft' | 'published' | 'unpublished' | 'archived';

export interface Video {
  id: string;
  title: string;
  slug: string;
  description: string;
  media_path: string; // URL or storage path
  thumbnail_path: string; // URL or storage path
  youtube_url?: string | null;
  youtube_video_id?: string | null;
  duration_seconds: number | null;
  status: VideoStatus;
  is_featured: boolean;
  published_at: string | null;
  created_by: string;
  categories: string[];
  tags: string[];
  region_id?: string | null;
  province_id?: string | null;
  city_id?: string | null;
  region_name?: string | null;
  province_name?: string | null;
  city_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface VideoCategory {
  app_label?: string;
  id: string;
  name: string;
  slug: string;
  description?: string;
  is_visible?: boolean;
  sort_order?: number;
}

export interface VideoTag {
  id: string;
  name: string;
  slug: string;
}

export interface WelcomeGift {
  id: string;
  title: string;
  description: string;
  image_path: string;
  is_active: boolean;
  new_member_only: boolean;
  starts_at: string;
  ends_at: string | null;
  validity_days: number;
  redemption_instructions: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export type MemberGiftStatus = 'active' | 'expired' | 'redeemed' | 'cancelled';

export interface MemberGift {
  id: string;
  user_id: string;
  gift_id: string;
  gift?: WelcomeGift;
  issued_at: string;
  expires_at: string;
  status: MemberGiftStatus;
  redeemed_at: string | null;
  redemption_code: string;
}

export type NotificationCampaignStatus =
  | 'draft'
  | 'scheduled'
  | 'queued'
  | 'submitted'
  | 'failed'
  | 'cancelled';

export interface NotificationCampaign {
  id: string;
  title: string;
  message: string;
  deep_link?: string | null;
  status: NotificationCampaignStatus;
  scheduled_at?: string | null;
  target_audience?: 'all' | 'new_members' | 'location_based';
  provider_message_id?: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface CampaignLocation {
  id: string;
  name: string;
  description?: string;
  latitude: number;
  longitude: number;
  radius_meters: number;
  is_active: boolean;
  associated_campaign_id?: string | null;
  welcome_title?: string;
  welcome_message?: string;
  welcome_offer_id?: string | null;
  welcome_enabled?: boolean;
  created_at: string;
  updated_at: string;
}

export type FeedbackStatus = 'new' | 'reviewed' | 'resolved';

export interface Feedback {
  id: string;
  user_id: string;
  user_display_name?: string;
  merchant_name: string;
  rating: number; // 1 to 5
  comment: string;
  status: FeedbackStatus;
  admin_notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppSetting {
  id: string;
  key: string;
  value: any;
  is_public: boolean;
  updated_at: string;
}

export type MerchantOfferType = 'discount' | 'voucher' | 'reward';

export interface MerchantOffer {
  merchant_logo?: string | null;
  id: string;
  promotion_image_url?: string;
  merchant_user_id: string;
  merchant_name: string;
  title: string;
  description: string;
  discount_label: string;
  offer_type: MerchantOfferType;
  points_awarded: number;
  city: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface MerchantRedemption {
  id: string;
  offer_id: string;
  offer_title: string;
  merchant_user_id: string;
  merchant_name: string;
  member_user_id: string;
  member_display_name: string;
  public_membership_code: string;
  discount_applied: string;
  points_earned: number;
  receipt_amount?: number | null;
  notes?: string | null;
  redeemed_by_user_id: string;
  redeemed_at: string;
}

export interface MerchantScanResult {
  valid: boolean;
  public_membership_code: string;
  card_status: MembershipCardStatus;
  member_display_name: string;
  points_balance: number;
}

export interface AdminRoleRecord {
  id: string;
  user_id: string;
  role: 'editor' | 'admin' | 'super_admin';
  granted_by: string;
  granted_at: string;
}

export interface AuditEvent {
  id: string;
  actor_id: string;
  actor_email?: string;
  action: string;
  entity_type: string;
  entity_id: string;
  metadata: Record<string, any>;
  created_at: string;
}

export interface AnalyticsEvent {
  id: string;
  user_id?: string | null;
  event_name: string;
  event_properties: Record<string, any>;
  occurred_at: string;
}

export type AnalyticsDateRangePreset = '7d' | '30d' | '90d' | 'all' | 'custom';
export type AnalyticsAggregationInterval = 'daily' | 'weekly' | 'monthly';

export interface AnalyticsKpiCardData {
  value: number;
  previousValue: number | null;
  changePercent: number | null;
  trend: 'up' | 'down' | 'neutral' | 'unavailable';
  comparisonLabel: string;
  definition: string;
}

export interface MembershipGrowthPoint {
  periodKey: string;
  label: string;
  registrations: number;
  cumulativeMembers: number;
}

export interface ContentPerformanceItem {
  id: string;
  title: string;
  source: 'cms_vod' | 'youtube';
  status: string;
  categories: string[];
  publishedAt: string | null;
  trackedViews: number;
  uniqueViewers: number | null;
  uniqueViewersMeasurable: boolean;
  providerViews: number | null;
  providerViewsLabel: string | null;
  engagementActions: number;
  totalMeasuredViews: number;
}

export interface PromotionalCampaignPerformance {
  id: string;
  title: string;
  type: 'welcome_gift' | 'promo_banner' | 'partner_offer';
  isActive: boolean;
  impressions: number;
  clicks: number;
  vouchersIssued: number | null;
  vouchersRedeemed: number | null;
  activeVouchers: number | null;
  expiredVouchers: number | null;
  redemptionRatePercent: number | null;
}

export interface PlatformActivityItem {
  id: string;
  category:
  | 'member_registered'
  | 'video_published'
  | 'video_viewed'
  | 'promotion_clicked'
  | 'voucher_issued'
  | 'voucher_redeemed'
  | 'feedback_submitted';
  title: string;
  summary: string;
  actorDisplay: string; // Strictly privacy-safe (display name or opaque code, never email/credentials)
  entityId: string;
  occurredAt: string;
}

export interface AnalyticsDashboardSummary {
  period: {
    preset: AnalyticsDateRangePreset;
    aggregation: AnalyticsAggregationInterval;
    startDate: string;
    endDate: string;
    previousStartDate: string | null;
    previousEndDate: string | null;
    earliestDataTimestamp: string | null;
    hasHistoricalComparisonData: boolean;
  };
  kpis: {
    totalMembers: AnalyticsKpiCardData;
    monthlyActiveMembers: AnalyticsKpiCardData & {
      qualifyingActivityMonth: string;
      qualifyingActivitiesList: string[];
    };
    videoViews: AnalyticsKpiCardData & {
      trackedAppViews: number;
      externalProviderViews: number | null;
      providerConnected: boolean;
    };
    promotionalEngagement: AnalyticsKpiCardData & {
      promotionClicks: number;
      voucherClaimsOrIssuances: number;
      voucherRedemptions: number;
    };
  };
  membershipGrowth: {
    totalInPeriod: number;
    points: MembershipGrowthPoint[];
  };
  contentPerformance: {
    items: ContentPerformanceItem[];
    totalUploadedVideos: number;
    videosWithTrackedViews: number;
    youtubeProviderNote: string;
  };
  promotionalPerformance: {
    totals: {
      impressions: number;
      clicks: number;
      vouchersIssued: number;
      vouchersRedeemed: number;
      redemptionRatePercent: number | null;
    };
    campaigns: PromotionalCampaignPerformance[];
  };
  recentActivity: PlatformActivityItem[];
}

export interface AuthSession {
  user: UserProfile;
  token: string;
  membership?: MembershipCard | null;
}

export type YouTubeTab = 'live' | 'videos' | 'shorts';

export interface YouTubeVideoItem {
  id: string;
  title: string;
  description: string;
  publishedAt: string;
  thumbnailUrl: string;
  durationSeconds?: number | null;
  durationFormatted?: string;
  isShort?: boolean;
  videoUrl: string;
  embedUrl: string;
}

export interface YouTubeLiveStatus {
  isLive: boolean;
  videoId: string | null;
  title: string | null;
  description: string | null;
  scheduledStartTime?: string | null;
  actualStartTime?: string | null;
  thumbnailUrl?: string | null;
  embedUrl?: string | null;
  channelTitle?: string;
  channelId?: string;
}

export interface YouTubeWatchResponse {
  live: YouTubeLiveStatus;
  videos: YouTubeVideoItem[];
  shorts: YouTubeVideoItem[];
  nextPageToken?: string | null;
  source: 'api' | 'feed_fallback';
  channelId: string;
  channelTitle: string;
}

// --- DECEMBER 2026 MVP: HIERARCHICAL LOCATIONS ---
export interface LocationRegion {
  id: string;
  name: string;
  slug: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface LocationProvince {
  id: string;
  region_id: string;
  name: string;
  slug: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface LocationCity {
  id: string;
  province_id: string;
  region_id: string;
  name: string;
  slug: string;
  is_active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface LocationHierarchyResponse {
  regions: LocationRegion[];
  provinces: LocationProvince[];
  cities: LocationCity[];
}

// --- DECEMBER 2026 MVP: PARTNER APPLICATIONS ---
export type PartnerApplicationStatus =
  | 'Pending'
  | 'Under Review'
  | 'Additional Information Requested'
  | 'Approved'
  | 'Rejected';

export interface PartnerApplication {
  id: string;
  business_name: string;
  business_category: string;
  owner_representative: string;
  email: string;
  contact_number: string;
  business_address: string;
  region_id: string;
  province_id: string;
  city_id: string;
  region_name?: string;
  province_name?: string;
  city_name?: string;
  business_description: string;
  social_url?: string | null;
  website_url?: string | null;
  status: PartnerApplicationStatus;
  internal_notes?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  /** Set when approval provisions the partner's restricted merchant portal account. */
  merchant_user_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PartnerApplicationStatusHistory {
  id: string;
  application_id: string;
  previous_status: PartnerApplicationStatus | null;
  new_status: PartnerApplicationStatus;
  internal_notes?: string | null;
  changed_by: string;
  changed_by_name?: string;
  changed_at: string;
}
