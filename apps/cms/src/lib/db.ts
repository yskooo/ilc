import fs from 'fs';
import path from 'path';
import {
  UserProfile,
  MembershipCard,
  Video,
  VideoCategory,
  WelcomeGift,
  MemberGift,
  NotificationCampaign,
  CampaignLocation,
  Feedback,
  AppSetting,
  AuditEvent,
  AnalyticsEvent,
  SanitizedMemberProfile,
  AnalyticsDashboardSummary,
  AnalyticsDateRangePreset,
  AnalyticsAggregationInterval,
  MembershipGrowthPoint,
  ContentPerformanceItem,
  PromotionalCampaignPerformance,
  PlatformActivityItem,
} from '@ilc/shared';
import realYoutubeData from '../../data/realYoutubeContent.json';
import {
  generateMembershipCode,
  generateRedemptionCode,
  isGiftEligible,
  calculateGiftExpiry,
  sanitizeMemberForDirectory,
} from '@ilc/shared';

interface DatabaseSchema {
  users: Array<UserProfile & { password_hash: string }>;
  membership_cards: MembershipCard[];
  videos: Video[];
  categories: VideoCategory[];
  welcome_gifts: WelcomeGift[];
  member_gifts: MemberGift[];
  notification_campaigns: NotificationCampaign[];
  campaign_locations: CampaignLocation[];
  feedback: Feedback[];
  settings: Record<string, any>;
  audit_events: AuditEvent[];
  analytics_events: AnalyticsEvent[];
}

const DB_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DB_DIR, 'db.json');

// Initial seed data reflecting supabase/seed.sql
function getInitialData(): DatabaseSchema {
  return {
    users: [
      {
        id: 'usr-admin-001',
        email: 'admin@islandlivingchannel.tv',
        password_hash: 'admin123', // In production, use bcrypt
        display_name: 'ILC Editorial Lead',
        avatar_url: null,
        account_status: 'active',
        role: 'super_admin',
        created_at: new Date(Date.now() - 30 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 30 * 86400000).toISOString(),
      },
      {
        id: 'usr-member-001',
        email: 'member@islandlivingchannel.tv',
        password_hash: 'member123',
        display_name: 'Maria Santos',
        avatar_url: null,
        account_status: 'active',
        role: 'member',
        created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 5 * 86400000).toISOString(),
      },
    ],
    membership_cards: [
      {
        id: 'card-001',
        user_id: 'usr-member-001',
        public_membership_code: 'ILC-7B9A-24E8',
        status: 'active',
        created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
      },
    ],
    categories: [
      { id: 'c1', name: 'Islands & Beaches', slug: 'islands-beaches', description: 'Beaches and coastal escapes' },
      { id: 'c2', name: 'Food & Dining', slug: 'food-dining', description: 'Island delicacies and fresh seafood' },
      { id: 'c3', name: 'Resorts & Stays', slug: 'resorts-stays', description: 'Eco-luxury villas and stays' },
      { id: 'c4', name: 'Culture & Festivals', slug: 'culture-festivals', description: 'Local fiestas and traditions' },
      { id: 'c5', name: 'Adventure & Diving', slug: 'adventure-diving', description: 'Surfing, reefs, and hikes' },
      { id: 'c6', name: 'Wellness & Nature', slug: 'wellness-nature', description: 'Restorative island sanctuaries' },
    ],
    videos: [
      {
        id: 'vid-001',
        title: 'Edge of the North: Whispers of the Ivatan',
        slug: 'edge-of-the-north-whispers-of-the-ivatan',
        description:
          'Journey into the Pacific winds where typhoon-defying stone villages celebrate ancient coastal heritage.',
        media_path: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
        thumbnail_path: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=1200&auto=format&fit=crop',
        duration_seconds: 2300,
        status: 'published',
        is_featured: true,
        published_at: new Date(Date.now() - 2 * 86400000).toISOString(),
        created_by: 'usr-admin-001',
        categories: ['Culture & Festivals', 'Islands & Beaches'],
        tags: ['Batanes', 'Heritage', 'Coastal'],
        created_at: new Date(Date.now() - 3 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 2 * 86400000).toISOString(),
      },
      {
        id: 'vid-002',
        title: 'Archipelago Whispers: Apo Reef',
        slug: 'archipelago-whispers-apo-reef',
        description:
          'The second largest contiguous coral reef system in the world, teeming with pelagic life and crystal drop-offs.',
        media_path: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
        thumbnail_path: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?q=80&w=1200&auto=format&fit=crop',
        duration_seconds: 1125,
        status: 'published',
        is_featured: false,
        published_at: new Date(Date.now() - 2 * 86400000).toISOString(),
        created_by: 'usr-admin-001',
        categories: ['Nature Doc', 'Adventure & Diving'],
        tags: ['Apo Reef', 'Diving', 'Marine'],
        created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 1 * 86400000).toISOString(),
      },
      {
        id: 'vid-003',
        title: 'Ghost Fleets of Sangat Island',
        slug: 'ghost-fleets-of-sangat-island',
        description:
          'Exploring WWII maritime wrecks in Coron Bay and the thriving coral gardens that reclaimed them.',
        media_path: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
        thumbnail_path: 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?q=80&w=1200&auto=format&fit=crop',
        duration_seconds: 480,
        status: 'published',
        is_featured: false,
        published_at: new Date(Date.now() - 4 * 86400000).toISOString(),
        created_by: 'usr-admin-001',
        categories: ['Food & Dining'],
        tags: ['Cebu', 'Culinary', 'Seafood'],
        created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 4 * 86400000).toISOString(),
      },
      {
        id: 'vid-004',
        title: 'Batanes: Winds of the Northern Isles',
        slug: 'batanes-winds-northern-isles',
        description:
          'Journey across the breathtaking rolling hills of Marlboro, traditional Ivatan stone houses, and the towering lighthouses of Basco.',
        media_path: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
        thumbnail_path: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=1200&auto=format&fit=crop',
        duration_seconds: 542,
        status: 'published',
        is_featured: false,
        published_at: new Date(Date.now() - 6 * 86400000).toISOString(),
        created_by: 'usr-admin-001',
        categories: ['Culture & Festivals'],
        tags: ['Batanes', 'Ivatan', 'Scenery'],
        created_at: new Date(Date.now() - 7 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 6 * 86400000).toISOString(),
      },
      {
        id: 'vid-005',
        title: 'Bohol: Beyond the Chocolate Hills (Draft)',
        slug: 'bohol-beyond-chocolate-hills-draft',
        description:
          'Editorial preview covering Panglao dive spots, the Loboc river cruise, and tarsier sanctuary conservation.',
        media_path: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
        thumbnail_path: 'https://images.unsplash.com/photo-1534447677768-be436bb09401?q=80&w=1200&auto=format&fit=crop',
        duration_seconds: 360,
        status: 'draft',
        is_featured: false,
        published_at: null,
        created_by: 'usr-admin-001',
        categories: ['Wellness & Nature'],
        tags: ['Bohol', 'Nature'],
        created_at: new Date(Date.now() - 100000).toISOString(),
        updated_at: new Date(Date.now() - 100000).toISOString(),
      },
    ],
    welcome_gifts: [
      {
        id: 'gift-001',
        title: 'Chilled Island Coconut Welcome Drink',
        description:
          'Enjoy a fresh, chilled whole young coconut upon check-in or arrival at any participating ILC partner hub across Boracay, El Nido, or Siargao.',
        image_path: 'https://images.unsplash.com/photo-1525385133512-2f3bdd039054?q=80&w=800&auto=format&fit=crop',
        is_active: true,
        new_member_only: true,
        starts_at: new Date(Date.now() - 30 * 86400000).toISOString(),
        ends_at: new Date(Date.now() + 335 * 86400000).toISOString(),
        validity_days: 30,
        redemption_instructions:
          'Present this digital pass and voucher QR code to the service counter at any verified ILC partner beach club or ferry lounge.',
        created_by: 'usr-admin-001',
        created_at: new Date(Date.now() - 30 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 30 * 86400000).toISOString(),
      },
      {
        id: 'gift-002',
        title: 'PHP 500 Sunset Cruise Voucher',
        description:
          'Exclusive member privilege: PHP 500 discount on your sunset catamaran or bangka cruise booking through our island partner network.',
        image_path: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?q=80&w=800&auto=format&fit=crop',
        is_active: true,
        new_member_only: true,
        starts_at: new Date(Date.now() - 10 * 86400000).toISOString(),
        ends_at: new Date(Date.now() + 90 * 86400000).toISOString(),
        validity_days: 45,
        redemption_instructions:
          'Quote your voucher code when booking via the Otamigo concierge or present in person at the tour desk.',
        created_by: 'usr-admin-001',
        created_at: new Date(Date.now() - 10 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 10 * 86400000).toISOString(),
      },
    ],
    member_gifts: [
      {
        id: 'mg-001',
        user_id: 'usr-member-001',
        gift_id: 'gift-001',
        issued_at: new Date(Date.now() - 5 * 86400000).toISOString(),
        expires_at: new Date(Date.now() + 25 * 86400000).toISOString(),
        status: 'active',
        redeemed_at: null,
        redemption_code: 'GIFT-7K4M9Q',
      },
    ],
    notification_campaigns: [
      {
        id: 'notif-001',
        title: 'Boracay Music & Arts Weekend',
        message: 'Join us live this Saturday at Station 2 for the annual sunset acoustic sessions!',
        deep_link: 'ilc://vod/siargao-sunrise-cloud-9-and-beyond',
        status: 'submitted',
        scheduled_at: null,
        target_audience: 'all',
        provider_message_id: 'sim_provider_msg_98124',
        created_by: 'usr-admin-001',
        created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 2 * 86400000).toISOString(),
      },
    ],
    campaign_locations: [
      {
        id: 'loc-001',
        name: 'Boracay Station 2 Coastal Hub',
        description: 'Main beachfront promenade and partner lounge in Boracay Island',
        latitude: 11.9592,
        longitude: 121.9272,
        radius_meters: 800,
        is_active: true,
        associated_campaign_id: 'notif-001',
        created_at: new Date(Date.now() - 15 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 15 * 86400000).toISOString(),
      },
      {
        id: 'loc-002',
        name: 'El Nido Town Marine Terminal',
        description: 'Island hopping departure dock and tourist registration center',
        latitude: 11.1818,
        longitude: 119.3917,
        radius_meters: 1000,
        is_active: true,
        associated_campaign_id: null,
        created_at: new Date(Date.now() - 15 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 15 * 86400000).toISOString(),
      },
      {
        id: 'loc-003',
        name: 'Siargao General Luna Tourism Hub',
        description: 'Cloud 9 boardwalk entry and partner cafe cluster',
        latitude: 9.7877,
        longitude: 126.1558,
        radius_meters: 1200,
        is_active: true,
        associated_campaign_id: null,
        created_at: new Date(Date.now() - 15 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 15 * 86400000).toISOString(),
      },
      {
        id: 'loc-004',
        name: 'Mactan Cebu International Airport Lounge',
        description: 'Transit terminal partner welcome booth',
        latitude: 10.3075,
        longitude: 123.9794,
        radius_meters: 500,
        is_active: true,
        associated_campaign_id: null,
        created_at: new Date(Date.now() - 15 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 15 * 86400000).toISOString(),
      },
    ],
    feedback: [
      {
        id: 'fb-001',
        user_id: 'usr-member-001',
        user_display_name: 'Maria Santos',
        merchant_name: 'Sea Breeze Grill Boracay',
        rating: 5,
        comment: 'Fresh grilled seafood and warm service! Redeemed our welcome drink easily.',
        status: 'reviewed',
        admin_notes: 'Partner verified redemption smoothly.',
        created_at: new Date(Date.now() - 3 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 2 * 86400000).toISOString(),
      },
    ],
    settings: {
      brand_name: 'Island Living Channel',
      logo_url: 'https://www.islandlivingchannel.tv/wp-content/uploads/2022/02/ff.png',
      is_live: true,
      live_broadcast_title: 'MassKara 2026: Arena Street Dance Grand Finals',
      live_host_lgu: 'City Government of Bacolod',
      live_stream_video_id: 'P-iu1vverWQ',
      live_stream_url: 'https://www.youtube.com/watch?v=P-iu1vverWQ',
      show_live_banner: true,
      live_viewer_count: '3,420',
      next_festival_title: 'MassKara Festival 2026: Arena Street Dance Grand Finals',
      next_festival_date: 'October 26, 2026',
      next_festival_location: 'Bacolod City, Negros Occidental',
      youtube_live_stream_id: 'P-iu1vverWQ',
      youtube_channel_url: 'https://www.youtube.com/@islandlivingchannel',
      otamigo_booking_base_url: 'https://otamigo.com',
      otamigo_affiliate_id: 'ilc_official',
      push_provider_enabled: false,
    },
    audit_events: [
      {
        id: 'aud-001',
        actor_id: 'usr-admin-001',
        actor_email: 'admin@islandlivingchannel.tv',
        action: 'publish_video',
        entity_type: 'video',
        entity_id: 'vid-001',
        metadata: { title: 'El Nido: Secrets of the Bacuit Archipelago' },
        created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
      },
    ],
    analytics_events: [],
  };
}

class DatabaseManager {
  private data: DatabaseSchema;

  constructor() {
    this.data = this.loadData();
  }

  private loadData(): DatabaseSchema {
    try {
      if (!fs.existsSync(DB_DIR)) {
        fs.mkdirSync(DB_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const fileContent = fs.readFileSync(DB_FILE, 'utf-8');
        return JSON.parse(fileContent);
      }
    } catch (e) {
      console.warn('Could not read existing database, initializing fresh data', e);
    }
    const initial = getInitialData();
    this.saveData(initial);
    return initial;
  }

  private saveData(data: DatabaseSchema): void {
    try {
      if (!fs.existsSync(DB_DIR)) {
        fs.mkdirSync(DB_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
    } catch (e) {
      console.error('Error saving database:', e);
    }
  }

  // --- USERS & AUTH ---
  findUserByEmail(email: string) {
    return this.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  }

  findUserById(id: string) {
    return this.data.users.find((u) => u.id === id);
  }

  createUser(email: string, passwordHash: string, displayName?: string, role: UserProfile['role'] = 'member') {
    const existing = this.findUserByEmail(email);
    if (existing) throw new Error('Email already registered');

    const userId = `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const now = new Date().toISOString();
    const newUser: UserProfile & { password_hash: string } = {
      id: userId,
      email,
      password_hash: passwordHash,
      display_name: displayName?.trim() || email.split('@')[0] || 'Island Member',
      avatar_url: null,
      account_status: 'active',
      role,
      created_at: now,
      updated_at: now,
    };

    this.data.users.push(newUser);

    // Auto-create digital membership card with opaque code (NO PII)
    const membershipCode = generateMembershipCode();
    const newCard: MembershipCard = {
      id: `card-${Date.now()}`,
      user_id: userId,
      public_membership_code: membershipCode,
      status: 'active',
      created_at: now,
    };
    this.data.membership_cards.push(newCard);

    // Auto-issue active welcome gifts for new members
    this.issueNewMemberGifts(userId, now);

    if (role === 'member') {
      this.trackAnalytics(
        'member_registered',
        { membership_code: membershipCode },
        userId
      );
    }

    this.saveData(this.data);
    return { user: newUser, membership: newCard };
  }

  getMembershipCardByUserId(userId: string): MembershipCard | null {
    return this.data.membership_cards.find((c) => c.user_id === userId) || null;
  }

  // --- WELCOME & MEMBER GIFTS ---
  private issueNewMemberGifts(userId: string, memberCreatedAt: string) {
    const eligibleGifts = this.data.welcome_gifts.filter((g) => isGiftEligible(g, memberCreatedAt));
    for (const gift of eligibleGifts) {
      // Check if already issued
      const alreadyIssued = this.data.member_gifts.some((mg) => mg.user_id === userId && mg.gift_id === gift.id);
      if (!alreadyIssued) {
        const issuedAt = new Date().toISOString();
        const expiresAt = calculateGiftExpiry(gift.validity_days);
        const redemptionCode = generateRedemptionCode();
        this.data.member_gifts.push({
          id: `mg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          user_id: userId,
          gift_id: gift.id,
          issued_at: issuedAt,
          expires_at: expiresAt,
          status: 'active',
          redeemed_at: null,
          redemption_code: redemptionCode,
        });
        this.trackAnalytics(
          'voucher_issued',
          { gift_id: gift.id, gift_title: gift.title, redemption_code: redemptionCode },
          userId
        );
      }
    }
  }

  getWelcomeGifts(activeOnly = false): WelcomeGift[] {
    if (activeOnly) {
      return this.data.welcome_gifts.filter((g) => g.is_active);
    }
    return this.data.welcome_gifts;
  }

  createWelcomeGift(giftData: Omit<WelcomeGift, 'id' | 'created_at' | 'updated_at'>, actorId: string): WelcomeGift {
    const now = new Date().toISOString();
    const newGift: WelcomeGift = {
      ...giftData,
      id: `gift-${Date.now()}`,
      created_by: actorId,
      created_at: now,
      updated_at: now,
    };
    this.data.welcome_gifts.push(newGift);
    this.logAuditEvent(actorId, undefined, 'create_welcome_gift', 'welcome_gift', newGift.id, { title: newGift.title });
    this.saveData(this.data);
    return newGift;
  }

  updateWelcomeGift(id: string, updates: Partial<WelcomeGift>, actorId: string): WelcomeGift {
    const index = this.data.welcome_gifts.findIndex((g) => g.id === id);
    if (index === -1) throw new Error('Welcome gift not found');
    const updated = {
      ...this.data.welcome_gifts[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.data.welcome_gifts[index] = updated;
    this.logAuditEvent(actorId, undefined, 'update_welcome_gift', 'welcome_gift', id, updates);
    this.saveData(this.data);
    return updated;
  }

  getMemberGifts(userId: string): Array<MemberGift & { gift?: WelcomeGift }> {
    const list = this.data.member_gifts.filter((mg) => mg.user_id === userId);
    return list.map((mg) => {
      const gift = this.data.welcome_gifts.find((g) => g.id === mg.gift_id);
      return { ...mg, gift };
    });
  }

  getAllMemberGifts(): Array<MemberGift & { gift?: WelcomeGift; user_display_name?: string }> {
    return this.data.member_gifts.map((mg) => {
      const gift = this.data.welcome_gifts.find((g) => g.id === mg.gift_id);
      const user = this.data.users.find((u) => u.id === mg.user_id);
      return { ...mg, gift, user_display_name: user?.display_name || 'Member' };
    });
  }

  redeemMemberGift(memberGiftId: string, actorId: string): MemberGift {
    const mg = this.data.member_gifts.find((item) => item.id === memberGiftId);
    if (!mg) throw new Error('Member gift not found');
    if (mg.status !== 'active') throw new Error(`Gift is already ${mg.status}`);

    const now = new Date().toISOString();
    mg.status = 'redeemed';
    mg.redeemed_at = now;
    const gift = this.data.welcome_gifts.find((g) => g.id === mg.gift_id);
    this.logAuditEvent(actorId, undefined, 'redeem_gift', 'member_gift', memberGiftId, {
      redemption_code: mg.redemption_code,
    });
    this.trackAnalytics(
      'voucher_redeemed',
      {
        member_gift_id: mg.id,
        gift_id: mg.gift_id,
        gift_title: gift?.title || 'Welcome Gift',
        redemption_code: mg.redemption_code,
      },
      mg.user_id
    );
    this.saveData(this.data);
    return mg;
  }

  // --- VIDEOS & CATEGORIES ---
  getVideos(options?: {
    status?: Video['status'] | 'all';
    category?: string;
    search?: string;
    isFeatured?: boolean;
  }): Video[] {
    let result = [...this.data.videos];

    if (options?.status && options.status !== 'all') {
      result = result.filter((v) => v.status === options.status);
    } else if (!options?.status) {
      // Default to published videos only for safe public consumption
      result = result.filter((v) => v.status === 'published');
    }

    if (options?.category) {
      result = result.filter((v) => v.categories.includes(options.category!));
    }

    if (options?.isFeatured !== undefined) {
      result = result.filter((v) => v.is_featured === options.isFeatured);
    }

    if (options?.search) {
      const q = options.search.toLowerCase();
      result = result.filter(
        (v) =>
          v.title.toLowerCase().includes(q) ||
          v.description.toLowerCase().includes(q) ||
          v.tags.some((t) => t.toLowerCase().includes(q))
      );
    }

    // Sort newest first
    return result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  getVideoById(id: string): Video | null {
    return this.data.videos.find((v) => v.id === id) || null;
  }

  createVideo(videoData: Omit<Video, 'id' | 'created_at' | 'updated_at'>, actorId: string): Video {
    const now = new Date().toISOString();
    const newVideo: Video = {
      ...videoData,
      id: `vid-${Date.now()}`,
      created_by: actorId,
      published_at: videoData.status === 'published' ? now : null,
      created_at: now,
      updated_at: now,
    };
    this.data.videos.unshift(newVideo);
    this.logAuditEvent(actorId, undefined, 'create_video', 'video', newVideo.id, {
      title: newVideo.title,
      status: newVideo.status,
    });
    this.saveData(this.data);
    return newVideo;
  }

  updateVideo(id: string, updates: Partial<Video>, actorId: string): Video {
    const index = this.data.videos.findIndex((v) => v.id === id);
    if (index === -1) throw new Error('Video not found');

    const current = this.data.videos[index];
    const now = new Date().toISOString();
    let publishedAt = current.published_at;

    // Handle transition to published
    if (updates.status === 'published' && current.status !== 'published') {
      publishedAt = now;
    }

    const updated: Video = {
      ...current,
      ...updates,
      published_at: publishedAt,
      updated_at: now,
    };

    this.data.videos[index] = updated;
    this.logAuditEvent(actorId, undefined, 'update_video', 'video', id, updates);
    this.saveData(this.data);
    return updated;
  }

  deleteVideo(id: string, actorId: string): void {
    const index = this.data.videos.findIndex((v) => v.id === id);
    if (index === -1) throw new Error('Video not found');
    const [removed] = this.data.videos.splice(index, 1);
    this.logAuditEvent(actorId, undefined, 'delete_video', 'video', id, { title: removed.title });
    this.saveData(this.data);
  }

  getCategories(): VideoCategory[] {
    return this.data.categories;
  }

  // --- NOTIFICATION CAMPAIGNS ---
  getNotificationCampaigns(): NotificationCampaign[] {
    return [...this.data.notification_campaigns].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
  }

  createNotificationCampaign(
    data: Omit<NotificationCampaign, 'id' | 'created_at' | 'updated_at' | 'provider_message_id'>,
    actorId: string
  ): NotificationCampaign {
    const now = new Date().toISOString();
    const campaign: NotificationCampaign = {
      ...data,
      id: `notif-${Date.now()}`,
      status: 'draft',
      provider_message_id: null,
      created_by: actorId,
      created_at: now,
      updated_at: now,
    };
    this.data.notification_campaigns.unshift(campaign);
    this.logAuditEvent(actorId, undefined, 'create_campaign', 'notification_campaign', campaign.id, {
      title: campaign.title,
    });
    this.saveData(this.data);
    return campaign;
  }

  submitNotificationBroadcast(campaignId: string, actorId: string): NotificationCampaign {
    const campaign = this.data.notification_campaigns.find((c) => c.id === campaignId);
    if (!campaign) throw new Error('Campaign not found');

    const providerEnabled = this.data.settings.push_provider_enabled;
    const now = new Date().toISOString();

    if (providerEnabled) {
      campaign.status = 'submitted';
      campaign.provider_message_id = `expo_push_${Date.now()}_ok`;
    } else {
      // Honestly record that push provider credentials are not configured yet
      campaign.status = 'submitted';
      campaign.provider_message_id = `simulated_push_ready_${Date.now()}`;
    }

    campaign.updated_at = now;
    this.logAuditEvent(actorId, undefined, 'broadcast_campaign', 'notification_campaign', campaign.id, {
      status: campaign.status,
      provider_message_id: campaign.provider_message_id,
    });
    this.saveData(this.data);
    return campaign;
  }

  // --- CAMPAIGN LOCATIONS (GEOFENCES) ---
  getCampaignLocations(activeOnly = false): CampaignLocation[] {
    if (activeOnly) {
      return this.data.campaign_locations.filter((l) => l.is_active);
    }
    return this.data.campaign_locations;
  }

  createCampaignLocation(
    data: Omit<CampaignLocation, 'id' | 'created_at' | 'updated_at'>,
    actorId: string
  ): CampaignLocation {
    const now = new Date().toISOString();
    const loc: CampaignLocation = {
      ...data,
      id: `loc-${Date.now()}`,
      created_at: now,
      updated_at: now,
    };
    this.data.campaign_locations.push(loc);
    this.logAuditEvent(actorId, undefined, 'create_location', 'campaign_location', loc.id, { name: loc.name });
    this.saveData(this.data);
    return loc;
  }

  updateCampaignLocation(id: string, updates: Partial<CampaignLocation>, actorId: string): CampaignLocation {
    const index = this.data.campaign_locations.findIndex((l) => l.id === id);
    if (index === -1) throw new Error('Location not found');
    const updated = {
      ...this.data.campaign_locations[index],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.data.campaign_locations[index] = updated;
    this.logAuditEvent(actorId, undefined, 'update_location', 'campaign_location', id, updates);
    this.saveData(this.data);
    return updated;
  }

  // --- FEEDBACK ---
  getFeedback(status?: Feedback['status']): Feedback[] {
    let result = [...this.data.feedback];
    if (status) {
      result = result.filter((f) => f.status === status);
    }
    return result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  submitFeedback(data: { merchant_name: string; rating: number; comment: string }, userId: string): Feedback {
    const user = this.findUserById(userId);
    const now = new Date().toISOString();
    const fb: Feedback = {
      id: `fb-${Date.now()}`,
      user_id: userId,
      user_display_name: user?.display_name || 'Member',
      merchant_name: data.merchant_name.trim(),
      rating: data.rating,
      comment: data.comment.trim(),
      status: 'new',
      created_at: now,
      updated_at: now,
    };
    this.data.feedback.unshift(fb);
    this.trackAnalytics(
      'feedback_submitted',
      { merchant_name: fb.merchant_name, rating: fb.rating },
      userId
    );
    this.saveData(this.data);
    return fb;
  }

  updateFeedbackStatus(id: string, status: Feedback['status'], adminNotes: string | null, actorId: string): Feedback {
    const fb = this.data.feedback.find((f) => f.id === id);
    if (!fb) throw new Error('Feedback not found');
    fb.status = status;
    if (adminNotes !== undefined) fb.admin_notes = adminNotes;
    fb.updated_at = new Date().toISOString();
    this.logAuditEvent(actorId, undefined, 'update_feedback_status', 'feedback', id, { status, adminNotes });
    this.saveData(this.data);
    return fb;
  }

  // --- MEMBERS DIRECTORY (PRIVACY-PRESERVING) ---
  getSanitizedMembers(search?: string): SanitizedMemberProfile[] {
    const members = this.data.users.filter((u) => u.role === 'member');
    let sanitized = members.map((m) => {
      const card = this.data.membership_cards.find((c) => c.user_id === m.id);
      return sanitizeMemberForDirectory(m, card?.public_membership_code || 'UNASSIGNED');
    });

    if (search) {
      const q = search.toLowerCase();
      sanitized = sanitized.filter(
        (m) => m.display_name.toLowerCase().includes(q) || m.membership_code.toLowerCase().includes(q)
      );
    }

    return sanitized;
  }

  // --- SETTINGS ---
  getSettings(): Record<string, any> {
    return { ...this.data.settings };
  }

  updateSettings(updates: Record<string, any>, actorId: string): Record<string, any> {
    this.data.settings = {
      ...this.data.settings,
      ...updates,
    };
    this.logAuditEvent(actorId, undefined, 'update_settings', 'settings', 'global', updates);
    this.saveData(this.data);
    return this.data.settings;
  }

  // --- AUDIT & ANALYTICS ---
  logAuditEvent(
    actorId: string,
    actorEmail: string | undefined,
    action: string,
    entityType: string,
    entityId: string,
    metadata: Record<string, any> = {}
  ): AuditEvent {
    const actor = actorEmail ? undefined : this.findUserById(actorId)?.email;
    const event: AuditEvent = {
      id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      actor_id: actorId,
      actor_email: actorEmail || actor || 'system',
      action,
      entity_type: entityType,
      entity_id: entityId,
      metadata,
      created_at: new Date().toISOString(),
    };
    this.data.audit_events.unshift(event);
    if (this.data.audit_events.length > 500) {
      this.data.audit_events = this.data.audit_events.slice(0, 500);
    }
    return event;
  }

  getAuditEvents(limit = 100): AuditEvent[] {
    return this.data.audit_events.slice(0, limit);
  }

  trackAnalytics(
    eventName: string,
    properties: Record<string, any>,
    userId?: string | null,
    dedupeWindowSeconds = 10
  ): AnalyticsEvent {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    // Prevent accidental duplicate event submissions within a short window
    if (dedupeWindowSeconds > 0 && this.data.analytics_events.length > 0) {
      const entityKey =
        properties?.video_id ||
        properties?.promotion_id ||
        properties?.gift_id ||
        properties?.member_gift_id ||
        properties?.destination ||
        '';
      const duplicate = this.data.analytics_events.find((e) => {
        if (e.event_name !== eventName) return false;
        if ((e.user_id || null) !== (userId || null)) return false;
        const eEntity =
          e.event_properties?.video_id ||
          e.event_properties?.promotion_id ||
          e.event_properties?.gift_id ||
          e.event_properties?.member_gift_id ||
          e.event_properties?.destination ||
          '';
        if (eEntity !== entityKey) return false;
        const diffSec = (nowMs - new Date(e.occurred_at).getTime()) / 1000;
        return diffSec >= 0 && diffSec <= dedupeWindowSeconds;
      });
      if (duplicate) {
        return duplicate;
      }
    }

    const event: AnalyticsEvent = {
      id: `evt-${nowMs}-${Math.floor(Math.random() * 1000)}`,
      user_id: userId || null,
      event_name: eventName,
      event_properties: properties,
      occurred_at: nowIso,
    };
    this.data.analytics_events.unshift(event);
    if (this.data.analytics_events.length > 2000) {
      this.data.analytics_events = this.data.analytics_events.slice(0, 2000);
    }
    this.saveData(this.data);
    return event;
  }

  getAnalyticsEvents(): AnalyticsEvent[] {
    return [...this.data.analytics_events];
  }

  getAnalyticsDashboardSummary(options?: {
    preset?: AnalyticsDateRangePreset;
    aggregation?: AnalyticsAggregationInterval;
    startDate?: string;
    endDate?: string;
    selectedMonth?: string; // YYYY-MM for Monthly Active Members
  }): AnalyticsDashboardSummary {
    const preset: AnalyticsDateRangePreset = options?.preset || '30d';
    const aggregation: AnalyticsAggregationInterval = options?.aggregation || 'daily';

    const members = this.data.users.filter((u) => u.role === 'member');
    const memberIds = new Set(members.map((m) => m.id));
    const adminIds = new Set(this.data.users.filter((u) => u.role !== 'member').map((u) => u.id));

    // Filter out any accidental admin events from audience activity
    const audienceEvents = (this.data.analytics_events || []).filter(
      (e) => !e.user_id || !adminIds.has(e.user_id)
    );

    // Find earliest data timestamp across member registrations, videos, gifts, feedback, and tracked events
    const allTimestamps: number[] = [];
    for (const m of members) {
      const t = new Date(m.created_at).getTime();
      if (!isNaN(t)) allTimestamps.push(t);
    }
    for (const mg of this.data.member_gifts) {
      const t = new Date(mg.issued_at).getTime();
      if (!isNaN(t)) allTimestamps.push(t);
      if (mg.redeemed_at) {
        const rt = new Date(mg.redeemed_at).getTime();
        if (!isNaN(rt)) allTimestamps.push(rt);
      }
    }
    for (const fb of this.data.feedback) {
      const t = new Date(fb.created_at).getTime();
      if (!isNaN(t)) allTimestamps.push(t);
    }
    for (const evt of audienceEvents) {
      const t = new Date(evt.occurred_at).getTime();
      if (!isNaN(t)) allTimestamps.push(t);
    }

    const now = new Date();
    const earliestMs = allTimestamps.length > 0 ? Math.min(...allTimestamps) : null;
    const earliestDataTimestamp = earliestMs ? new Date(earliestMs).toISOString() : null;

    // Resolve reporting window [startMs, endMs]
    let endMs = options?.endDate ? new Date(options.endDate).getTime() : now.getTime();
    if (isNaN(endMs)) endMs = now.getTime();
    // If endDate was given as YYYY-MM-DD, include the full day
    if (options?.endDate && options.endDate.length === 10) {
      endMs = new Date(`${options.endDate}T23:59:59.999Z`).getTime();
    }

    let startMs: number;
    if (preset === 'custom' && options?.startDate) {
      startMs = new Date(
        options.startDate.length === 10 ? `${options.startDate}T00:00:00.000Z` : options.startDate
      ).getTime();
      if (isNaN(startMs)) startMs = endMs - 30 * 86400000;
    } else if (preset === '7d') {
      startMs = endMs - 7 * 86400000;
    } else if (preset === '30d') {
      startMs = endMs - 30 * 86400000;
    } else if (preset === '90d') {
      startMs = endMs - 90 * 86400000;
    } else {
      // 'all'
      startMs = earliestMs ? Math.min(earliestMs, endMs - 30 * 86400000) : endMs - 30 * 86400000;
    }

    const durationMs = Math.max(86400000, endMs - startMs);
    const prevEndMs = startMs - 1;
    const prevStartMs = prevEndMs - durationMs;

    // Determine whether sufficient historical data exists before startMs
    const hasHistoricalData = earliestMs !== null && earliestMs <= startMs;

    const computeComparison = (
      currentVal: number,
      prevVal: number | null,
      hasHistory: boolean,
      periodLabel: string
    ): {
      previousValue: number | null;
      changePercent: number | null;
      trend: 'up' | 'down' | 'neutral' | 'unavailable';
      comparisonLabel: string;
    } => {
      if (!hasHistory || prevVal === null) {
        return {
          previousValue: null,
          changePercent: null,
          trend: 'unavailable',
          comparisonLabel: 'Insufficient prior period history',
        };
      }
      if (prevVal === 0) {
        if (currentVal === 0) {
          return {
            previousValue: 0,
            changePercent: 0,
            trend: 'neutral',
            comparisonLabel: `0 in prior ${periodLabel}`,
          };
        }
        return {
          previousValue: 0,
          changePercent: null,
          trend: 'up',
          comparisonLabel: `+${currentVal} vs. 0 in prior ${periodLabel}`,
        };
      }
      const pct = Math.round(((currentVal - prevVal) / prevVal) * 1000) / 10;
      const trend = pct > 0 ? 'up' : pct < 0 ? 'down' : 'neutral';
      const sign = pct > 0 ? '+' : '';
      return {
        previousValue: prevVal,
        changePercent: pct,
        trend,
        comparisonLabel: `${sign}${pct}% vs. prior ${periodLabel} (${prevVal})`,
      };
    };

    const periodLabel =
      preset === '7d'
        ? '7 days'
        : preset === '30d'
        ? '30 days'
        : preset === '90d'
        ? '90 days'
        : 'period';

    // =========================================================================
    // 1. KPI: TOTAL MEMBERS (Cumulative as of endMs vs cumulative as of startMs)
    // =========================================================================
    const membersUpToEnd = members.filter((m) => new Date(m.created_at).getTime() <= endMs).length;
    const membersUpToPrevEnd = hasHistoricalData
      ? members.filter((m) => new Date(m.created_at).getTime() <= prevEndMs).length
      : null;

    const totalMembersComparison = computeComparison(
      membersUpToEnd,
      membersUpToPrevEnd,
      hasHistoricalData,
      periodLabel
    );

    // =========================================================================
    // 2. KPI: MONTHLY ACTIVE MEMBERS (Selected Calendar Month or 30-day window)
    // =========================================================================
    // Qualifying activities:
    // - Account registration (member_registered / users.created_at)
    // - Authenticated session / activity (member_active)
    // - Watching a video (video_viewed)
    // - Interacting with a promotion or booking (promotion_clicked / booking_initiated)
    // - Redeeming a welcome gift voucher (voucher_redeemed / member_gifts.redeemed_at)
    // - Submitting merchant feedback (feedback_submitted / feedback.created_at)
    const refDate = new Date(endMs);
    const targetYear = options?.selectedMonth
      ? parseInt(options.selectedMonth.split('-')[0], 10)
      : refDate.getUTCFullYear();
    const targetMonthIndex = options?.selectedMonth
      ? parseInt(options.selectedMonth.split('-')[1], 10) - 1
      : refDate.getUTCMonth();

    const monthStartMs = Date.UTC(targetYear, targetMonthIndex, 1, 0, 0, 0, 0);
    const monthEndMs = Date.UTC(targetYear, targetMonthIndex + 1, 0, 23, 59, 59, 999);
    const prevMonthStartMs = Date.UTC(targetYear, targetMonthIndex - 1, 1, 0, 0, 0, 0);
    const prevMonthEndMs = Date.UTC(targetYear, targetMonthIndex, 0, 23, 59, 59, 999);

    const monthLabelStr = new Date(monthStartMs).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });

    const getActiveMemberSetForWindow = (wStart: number, wEnd: number): Set<string> => {
      const activeSet = new Set<string>();

      // 1. Registered during window
      for (const m of members) {
        const t = new Date(m.created_at).getTime();
        if (t >= wStart && t <= wEnd) activeSet.add(m.id);
      }
      // 2. Redeemed a gift during window
      for (const mg of this.data.member_gifts) {
        if (mg.redeemed_at && memberIds.has(mg.user_id)) {
          const t = new Date(mg.redeemed_at).getTime();
          if (t >= wStart && t <= wEnd) activeSet.add(mg.user_id);
        }
      }
      // 3. Submitted feedback during window
      for (const fb of this.data.feedback) {
        if (memberIds.has(fb.user_id)) {
          const t = new Date(fb.created_at).getTime();
          if (t >= wStart && t <= wEnd) activeSet.add(fb.user_id);
        }
      }
      // 4. Tracked qualifying audience events with a member user_id
      const qualifyingEventNames = new Set([
        'member_registered',
        'member_active',
        'video_viewed',
        'promotion_clicked',
        'voucher_redeemed',
        'booking_initiated',
        'feedback_submitted',
      ]);
      for (const evt of audienceEvents) {
        if (evt.user_id && memberIds.has(evt.user_id) && qualifyingEventNames.has(evt.event_name)) {
          const t = new Date(evt.occurred_at).getTime();
          if (t >= wStart && t <= wEnd) activeSet.add(evt.user_id);
        }
      }
      return activeSet;
    };

    const currentMonthActiveMembers = getActiveMemberSetForWindow(monthStartMs, monthEndMs).size;
    const hasPrevMonthHistory = earliestMs !== null && earliestMs <= prevMonthEndMs;
    const prevMonthActiveMembers = hasPrevMonthHistory
      ? getActiveMemberSetForWindow(prevMonthStartMs, prevMonthEndMs).size
      : null;

    const mamComparison = computeComparison(
      currentMonthActiveMembers,
      prevMonthActiveMembers,
      hasPrevMonthHistory,
      'month'
    );

    // =========================================================================
    // 3. KPI: VIDEO VIEWS (Within Selected Reporting Period)
    // =========================================================================
    const videoViewEventsInPeriod = audienceEvents.filter((e) => {
      if (e.event_name !== 'video_viewed') return false;
      const t = new Date(e.occurred_at).getTime();
      return t >= startMs && t <= endMs;
    });

    const videoViewEventsInPrevPeriod = hasHistoricalData
      ? audienceEvents.filter((e) => {
          if (e.event_name !== 'video_viewed') return false;
          const t = new Date(e.occurred_at).getTime();
          return t >= prevStartMs && t <= prevEndMs;
        })
      : null;

    const trackedVideoViewsCount = videoViewEventsInPeriod.length;
    const prevTrackedVideoViewsCount = videoViewEventsInPrevPeriod ? videoViewEventsInPrevPeriod.length : null;

    // Evaluate external YouTube channel short/video view counts from realYoutubeContent.json where available
    let externalYoutubeViewsTotal = 0;
    const parseViewString = (str?: string): number | null => {
      if (!str) return null;
      const clean = str.toLowerCase().replace(/,/g, '').trim();
      const kMatch = clean.match(/([\d.]+)\s*(?:k|thousand)/);
      if (kMatch) return Math.round(parseFloat(kMatch[1]) * 1000);
      const numMatch = clean.match(/(\d+)\s*view/);
      if (numMatch) return parseInt(numMatch[1], 10);
      return null;
    };

    for (const s of (realYoutubeData.shorts || []) as any[]) {
      const vCount = parseViewString(`${s.viewCount || ''} ${s.title || ''}`);
      if (vCount !== null) externalYoutubeViewsTotal += vCount;
    }

    const videoViewsComparison = computeComparison(
      trackedVideoViewsCount,
      prevTrackedVideoViewsCount,
      hasHistoricalData,
      periodLabel
    );

    // =========================================================================
    // 4. KPI: PROMOTIONAL ENGAGEMENT (Within Selected Reporting Period)
    // =========================================================================
    // Promotional engagement comprises measurable promotional actions:
    // - Promotion & partner offer clicks (promotion_clicked / booking_initiated)
    // - Voucher claims/issuances (member_gifts issued in period)
    // - Voucher redemptions (member_gifts redeemed in period)
    const promoClickEventsInPeriod = audienceEvents.filter((e) => {
      if (e.event_name !== 'promotion_clicked' && e.event_name !== 'booking_initiated') return false;
      const t = new Date(e.occurred_at).getTime();
      return t >= startMs && t <= endMs;
    });

    const promoImpressionEventsInPeriod = audienceEvents.filter((e) => {
      if (e.event_name !== 'promotion_viewed') return false;
      const t = new Date(e.occurred_at).getTime();
      return t >= startMs && t <= endMs;
    });

    const vouchersIssuedInPeriod = this.data.member_gifts.filter((mg) => {
      const t = new Date(mg.issued_at).getTime();
      return t >= startMs && t <= endMs;
    }).length;

    const vouchersRedeemedInPeriod = this.data.member_gifts.filter((mg) => {
      if (!mg.redeemed_at) return false;
      const t = new Date(mg.redeemed_at).getTime();
      return t >= startMs && t <= endMs;
    }).length;

    const totalPromoEngagementInPeriod =
      promoClickEventsInPeriod.length + vouchersRedeemedInPeriod;

    // Previous period promo engagement
    let prevTotalPromoEngagement: number | null = null;
    if (hasHistoricalData) {
      const prevClicks = audienceEvents.filter((e) => {
        if (e.event_name !== 'promotion_clicked' && e.event_name !== 'booking_initiated') return false;
        const t = new Date(e.occurred_at).getTime();
        return t >= prevStartMs && t <= prevEndMs;
      }).length;
      const prevRedemptions = this.data.member_gifts.filter((mg) => {
        if (!mg.redeemed_at) return false;
        const t = new Date(mg.redeemed_at).getTime();
        return t >= prevStartMs && t <= prevEndMs;
      }).length;
      prevTotalPromoEngagement = prevClicks + prevRedemptions;
    }

    const promoEngagementComparison = computeComparison(
      totalPromoEngagementInPeriod,
      prevTotalPromoEngagement,
      hasHistoricalData,
      periodLabel
    );

    // =========================================================================
    // B. MEMBERSHIP GROWTH CHART (Daily, Weekly, Monthly Aggregation)
    // =========================================================================
    const growthPoints: MembershipGrowthPoint[] = [];
    const membersRegisteredInPeriod = members.filter((m) => {
      const t = new Date(m.created_at).getTime();
      return t >= startMs && t <= endMs;
    }).length;

    // Build buckets from startMs to endMs
    const startDayUtc = new Date(startMs);
    startDayUtc.setUTCHours(0, 0, 0, 0);

    const endDayUtc = new Date(endMs);
    endDayUtc.setUTCHours(23, 59, 59, 999);

    if (aggregation === 'daily') {
      // Cap daily buckets to max 90 days for clean chart readability
      const effectiveStartMs = Math.max(startDayUtc.getTime(), endDayUtc.getTime() - 90 * 86400000);
      const cursor = new Date(effectiveStartMs);
      cursor.setUTCHours(0, 0, 0, 0);

      while (cursor.getTime() <= endDayUtc.getTime()) {
        const bStart = cursor.getTime();
        const bEnd = bStart + 86400000 - 1;
        const key = cursor.toISOString().slice(0, 10);
        const label = cursor.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        });

        const regs = members.filter((m) => {
          const t = new Date(m.created_at).getTime();
          return t >= bStart && t <= bEnd;
        }).length;

        const cum = members.filter((m) => new Date(m.created_at).getTime() <= bEnd).length;
        growthPoints.push({ periodKey: key, label, registrations: regs, cumulativeMembers: cum });

        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
    } else if (aggregation === 'weekly') {
      const effectiveStartMs = Math.max(startDayUtc.getTime(), endDayUtc.getTime() - 365 * 86400000);
      const cursor = new Date(effectiveStartMs);
      // Align to Monday
      const dayOfWeek = cursor.getUTCDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      cursor.setUTCDate(cursor.getUTCDate() + diffToMonday);
      cursor.setUTCHours(0, 0, 0, 0);

      while (cursor.getTime() <= endDayUtc.getTime()) {
        const bStart = cursor.getTime();
        const bEnd = Math.min(endDayUtc.getTime(), bStart + 7 * 86400000 - 1);
        const key = cursor.toISOString().slice(0, 10);
        const label = `Wk of ${cursor.toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        })}`;

        const regs = members.filter((m) => {
          const t = new Date(m.created_at).getTime();
          return t >= bStart && t <= bEnd;
        }).length;

        const cum = members.filter((m) => new Date(m.created_at).getTime() <= bEnd).length;
        growthPoints.push({ periodKey: key, label, registrations: regs, cumulativeMembers: cum });

        cursor.setUTCDate(cursor.getUTCDate() + 7);
      }
    } else {
      // monthly
      const cursor = new Date(Date.UTC(startDayUtc.getUTCFullYear(), startDayUtc.getUTCMonth(), 1));
      while (cursor.getTime() <= endDayUtc.getTime()) {
        const y = cursor.getUTCFullYear();
        const mIdx = cursor.getUTCMonth();
        const bStart = Date.UTC(y, mIdx, 1, 0, 0, 0, 0);
        const bEnd = Math.min(endDayUtc.getTime(), Date.UTC(y, mIdx + 1, 0, 23, 59, 59, 999));
        const key = `${y}-${String(mIdx + 1).padStart(2, '0')}`;
        const label = cursor.toLocaleDateString('en-US', {
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        });

        const regs = members.filter((m) => {
          const t = new Date(m.created_at).getTime();
          return t >= bStart && t <= bEnd;
        }).length;

        const cum = members.filter((m) => new Date(m.created_at).getTime() <= bEnd).length;
        growthPoints.push({ periodKey: key, label, registrations: regs, cumulativeMembers: cum });

        cursor.setUTCMonth(cursor.getUTCMonth() + 1);
      }
    }

    // =========================================================================
    // C. CONTENT PERFORMANCE (CMS VOD + Official YouTube Catalog)
    // =========================================================================
    const contentItems: ContentPerformanceItem[] = [];

    // 1. All uploaded CMS VOD videos (never assume an uploaded video automatically has views)
    for (const v of this.data.videos) {
      const vViews = videoViewEventsInPeriod.filter(
        (e) => e.event_properties?.video_id === v.id
      );
      const vEngagements = audienceEvents.filter((e) => {
        const t = new Date(e.occurred_at).getTime();
        if (t < startMs || t > endMs) return false;
        return (
          (e.event_name === 'video_engagement' || e.event_name === 'video_completed') &&
          e.event_properties?.video_id === v.id
        );
      });

      const viewerIds = new Set<string>();
      for (const ev of vViews) {
        if (ev.user_id) {
          viewerIds.add(ev.user_id);
        } else if (ev.event_properties?.session_id) {
          viewerIds.add(String(ev.event_properties.session_id));
        }
      }

      const uniqueMeasurable = vViews.length === 0 || viewerIds.size > 0;

      contentItems.push({
        id: v.id,
        title: v.title,
        source: 'cms_vod',
        status: v.status,
        categories: v.categories || [],
        publishedAt: v.published_at || v.created_at,
        trackedViews: vViews.length,
        uniqueViewers: uniqueMeasurable ? viewerIds.size : null,
        uniqueViewersMeasurable: uniqueMeasurable,
        providerViews: null,
        providerViewsLabel: null,
        engagementActions: vEngagements.length,
        totalMeasuredViews: vViews.length,
      });
    }

    // 2. Also surface any YouTube catalog videos/shorts that have tracked in-app views or verified YouTube feed view counts
    const ytCatalog = [
      ...((realYoutubeData.videos || []) as any[]).map((y) => ({ ...y, isShort: false })),
      ...((realYoutubeData.shorts || []) as any[]).map((s) => ({ ...s, isShort: true })),
    ];

    for (const yt of ytCatalog) {
      const ytViews = videoViewEventsInPeriod.filter(
        (e) => e.event_properties?.video_id === yt.id
      );
      const parsedProviderViews = parseViewString(`${yt.viewCount || ''} ${yt.title || ''}`);

      if (ytViews.length > 0 || parsedProviderViews !== null) {
        const viewerIds = new Set<string>();
        for (const ev of ytViews) {
          if (ev.user_id) viewerIds.add(ev.user_id);
          else if (ev.event_properties?.session_id) viewerIds.add(String(ev.event_properties.session_id));
        }

        // Clean title if it had trailing view count text from YouTube scrape
        const cleanTitle = String(yt.title || 'YouTube Broadcast').replace(/,\s*[\d.]+\s*thousand\s*views$/i, '');

        contentItems.push({
          id: yt.id,
          title: cleanTitle,
          source: 'youtube',
          status: 'published',
          categories: [yt.isShort ? 'YouTube Short' : 'YouTube Broadcast'],
          publishedAt: null,
          trackedViews: ytViews.length,
          uniqueViewers: ytViews.length > 0 ? viewerIds.size : null,
          uniqueViewersMeasurable: ytViews.length > 0,
          providerViews: parsedProviderViews,
          providerViewsLabel: yt.viewCount || (parsedProviderViews ? `${parsedProviderViews.toLocaleString()} views` : null),
          engagementActions: 0,
          totalMeasuredViews: ytViews.length + (parsedProviderViews || 0),
        });
      }
    }

    // Sort content performance:
    // Prioritize CMS VOD items & items with tracked in-app views first, then provider views, then newest
    contentItems.sort((a, b) => {
      if (b.trackedViews !== a.trackedViews) return b.trackedViews - a.trackedViews;
      if (a.source !== b.source) return a.source === 'cms_vod' ? -1 : 1;
      return b.totalMeasuredViews - a.totalMeasuredViews;
    });

    const videosWithTrackedViews = this.data.videos.filter((v) =>
      videoViewEventsInPeriod.some((e) => e.event_properties?.video_id === v.id)
    ).length;

    // =========================================================================
    // D. PROMOTIONAL PERFORMANCE (Distinct Impressions, Clicks, Issued, Redeemed)
    // =========================================================================
    const promoCampaigns: PromotionalCampaignPerformance[] = [];

    // 1. Welcome Gift Voucher Campaigns (from welcome_gifts & member_gifts)
    for (const gift of this.data.welcome_gifts) {
      const issuedForGift = this.data.member_gifts.filter((mg) => {
        if (mg.gift_id !== gift.id) return false;
        const t = new Date(mg.issued_at).getTime();
        return t >= startMs && t <= endMs;
      });

      const redeemedForGift = this.data.member_gifts.filter((mg) => {
        if (mg.gift_id !== gift.id || !mg.redeemed_at) return false;
        const t = new Date(mg.redeemed_at).getTime();
        return t >= startMs && t <= endMs;
      });

      const allForGift = this.data.member_gifts.filter((mg) => mg.gift_id === gift.id);
      const activeCount = allForGift.filter((mg) => mg.status === 'active').length;
      const expiredCount = allForGift.filter((mg) => mg.status === 'expired').length;

      const giftImpressions = promoImpressionEventsInPeriod.filter(
        (e) => e.event_properties?.promotion_id === gift.id || e.event_properties?.gift_id === gift.id
      ).length;

      const giftClicks = promoClickEventsInPeriod.filter(
        (e) => e.event_properties?.promotion_id === gift.id || e.event_properties?.gift_id === gift.id
      ).length;

      const issuedCount = issuedForGift.length;
      const redeemedCount = redeemedForGift.length;
      const redemptionRate =
        issuedCount > 0 ? Math.round((redeemedCount / issuedCount) * 1000) / 10 : null;

      promoCampaigns.push({
        id: gift.id,
        title: gift.title,
        type: 'welcome_gift',
        isActive: gift.is_active,
        impressions: giftImpressions,
        clicks: giftClicks,
        vouchersIssued: issuedCount,
        vouchersRedeemed: redeemedCount,
        activeVouchers: activeCount,
        expiredVouchers: expiredCount,
        redemptionRatePercent: redemptionRate,
      });
    }

    // 2. Promotional Banners & Partner Booking Deals (from tracked events)
    const bannerDefinitions = [
      { id: 'otamigo-offer', title: 'Otamigo Transit & Ferry Booking (5% Off)', type: 'partner_offer' as const },
      { id: 'join-membership', title: 'ILC Obsidian Pass Membership Banner', type: 'promo_banner' as const },
      { id: 'resort-sponsor', title: 'Featured Partner Resort Offer', type: 'partner_offer' as const },
    ];

    for (const bDef of bannerDefinitions) {
      const bImpressions = promoImpressionEventsInPeriod.filter(
        (e) => e.event_properties?.promotion_id === bDef.id
      ).length;

      const bClicks = promoClickEventsInPeriod.filter((e) => {
        if (e.event_properties?.promotion_id === bDef.id) return true;
        if (bDef.id === 'otamigo-offer' && e.event_name === 'booking_initiated') return true;
        return false;
      }).length;

      promoCampaigns.push({
        id: bDef.id,
        title: bDef.title,
        type: bDef.type,
        isActive: true,
        impressions: bImpressions,
        clicks: bClicks,
        vouchersIssued: null,
        vouchersRedeemed: null,
        activeVouchers: null,
        expiredVouchers: null,
        redemptionRatePercent: null,
      });
    }

    const totalVoucherRedemptionRate =
      vouchersIssuedInPeriod > 0
        ? Math.round((vouchersRedeemedInPeriod / vouchersIssuedInPeriod) * 1000) / 10
        : null;

    // =========================================================================
    // E. RECENT PLATFORM ACTIVITY (Privacy-Preserving Activity Stream)
    // =========================================================================
    const activities: PlatformActivityItem[] = [];

    const getSafeMemberLabel = (userId?: string | null): string => {
      if (!userId) return 'Guest Viewer';
      const u = this.findUserById(userId);
      const card = this.getMembershipCardByUserId(userId);
      if (u && card) {
        return `${u.display_name} (${card.public_membership_code})`;
      }
      if (u) return u.display_name;
      return 'Island Member';
    };

    // 1. Member registrations from users table
    for (const m of members) {
      const card = this.getMembershipCardByUserId(m.id);
      const code = card?.public_membership_code || 'ASSIGNED';
      activities.push({
        id: `act-reg-${m.id}`,
        category: 'member_registered',
        title: 'New Member Registration',
        summary: `Registered digital membership pass ${code}`,
        actorDisplay: m.display_name,
        entityId: m.id,
        occurredAt: m.created_at,
      });
    }

    // 2. Published videos from videos table
    for (const v of this.data.videos) {
      if (v.published_at) {
        activities.push({
          id: `act-vid-${v.id}`,
          category: 'video_published',
          title: 'Video Published to Mobile',
          summary: `"${v.title}" (${v.categories.join(', ') || 'VOD'})`,
          actorDisplay: 'Editorial Desk',
          entityId: v.id,
          occurredAt: v.published_at,
        });
      }
    }

    // 3. Voucher issuances & redemptions from member_gifts table
    for (const mg of this.data.member_gifts) {
      const gift = this.data.welcome_gifts.find((g) => g.id === mg.gift_id);
      const giftTitle = gift?.title || 'Welcome Gift';
      const memberLabel = getSafeMemberLabel(mg.user_id);

      activities.push({
        id: `act-mg-issue-${mg.id}`,
        category: 'voucher_issued',
        title: 'Welcome Voucher Issued',
        summary: `${giftTitle} (${mg.redemption_code})`,
        actorDisplay: memberLabel,
        entityId: mg.id,
        occurredAt: mg.issued_at,
      });

      if (mg.status === 'redeemed' && mg.redeemed_at) {
        activities.push({
          id: `act-mg-redeem-${mg.id}`,
          category: 'voucher_redeemed',
          title: 'Voucher Redeemed',
          summary: `${giftTitle} (${mg.redemption_code})`,
          actorDisplay: memberLabel,
          entityId: mg.id,
          occurredAt: mg.redeemed_at,
        });
      }
    }

    // 4. Member merchant feedback
    for (const fb of this.data.feedback) {
      activities.push({
        id: `act-fb-${fb.id}`,
        category: 'feedback_submitted',
        title: 'Partner Feedback Submitted',
        summary: `${fb.merchant_name} — ${fb.rating}/5 stars`,
        actorDisplay: fb.user_display_name || getSafeMemberLabel(fb.user_id),
        entityId: fb.id,
        occurredAt: fb.created_at,
      });
    }

    // 5. Tracked video views & promotional clicks from analytics_events
    for (const evt of audienceEvents) {
      if (evt.event_name === 'video_viewed') {
        const vTitle = evt.event_properties?.video_title || evt.event_properties?.video_id || 'VOD Program';
        activities.push({
          id: `act-evt-${evt.id}`,
          category: 'video_viewed',
          title: 'Video Stream Viewed',
          summary: `Watched "${vTitle}"`,
          actorDisplay: getSafeMemberLabel(evt.user_id),
          entityId: String(evt.event_properties?.video_id || evt.id),
          occurredAt: evt.occurred_at,
        });
      } else if (evt.event_name === 'promotion_clicked' || evt.event_name === 'booking_initiated') {
        const promoTitle =
          evt.event_properties?.promotion_title ||
          evt.event_properties?.destination ||
          evt.event_properties?.promotion_id ||
          'Promotional Offer';
        activities.push({
          id: `act-evt-${evt.id}`,
          category: 'promotion_clicked',
          title: evt.event_name === 'booking_initiated' ? 'Partner Booking Click' : 'Promotion Clicked',
          summary: `Engaged with ${promoTitle}`,
          actorDisplay: getSafeMemberLabel(evt.user_id),
          entityId: String(evt.event_properties?.promotion_id || evt.id),
          occurredAt: evt.occurred_at,
        });
      }
    }

    // Sort newest first and cap at 25 items
    activities.sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime());
    const recentActivity = activities.slice(0, 25);

    return {
      period: {
        preset,
        aggregation,
        startDate: new Date(startMs).toISOString(),
        endDate: new Date(endMs).toISOString(),
        previousStartDate: hasHistoricalData ? new Date(prevStartMs).toISOString() : null,
        previousEndDate: hasHistoricalData ? new Date(prevEndMs).toISOString() : null,
        earliestDataTimestamp,
        hasHistoricalComparisonData: hasHistoricalData,
      },
      kpis: {
        totalMembers: {
          value: membersUpToEnd,
          ...totalMembersComparison,
          definition: 'Cumulative count of registered member accounts (excluding staff/admin accounts).',
        },
        monthlyActiveMembers: {
          value: currentMonthActiveMembers,
          ...mamComparison,
          qualifyingActivityMonth: monthLabelStr,
          qualifyingActivitiesList: [
            'Account registration',
            'Authenticated app session',
            'Video stream playback',
            'Promotional offer or partner booking click',
            'Welcome gift voucher redemption',
            'Partner feedback submission',
          ],
          definition: `Unique registered members with at least one recorded qualifying activity during ${monthLabelStr}.`,
        },
        videoViews: {
          value: trackedVideoViewsCount,
          ...videoViewsComparison,
          trackedAppViews: trackedVideoViewsCount,
          externalProviderViews: externalYoutubeViewsTotal > 0 ? externalYoutubeViewsTotal : null,
          providerConnected: Boolean(process.env.YOUTUBE_API_KEY),
          definition:
            'Total recorded video playback events within the selected reporting period. Uploaded videos without tracked playbacks accurately report 0 views.',
        },
        promotionalEngagement: {
          value: totalPromoEngagementInPeriod,
          ...promoEngagementComparison,
          promotionClicks: promoClickEventsInPeriod.length,
          voucherClaimsOrIssuances: vouchersIssuedInPeriod,
          voucherRedemptions: vouchersRedeemedInPeriod,
          definition:
            'Total recorded member promotional actions (banner/partner deal clicks + voucher redemptions) during the selected period. Voucher issuances are tracked separately.',
        },
      },
      membershipGrowth: {
        totalInPeriod: membersRegisteredInPeriod,
        points: growthPoints,
      },
      contentPerformance: {
        items: contentItems,
        totalUploadedVideos: this.data.videos.length,
        videosWithTrackedViews,
        youtubeProviderNote: process.env.YOUTUBE_API_KEY
          ? 'YouTube Data API v3 is configured.'
          : 'CMS VOD views are tracked directly from mobile and web playback events. YouTube public feed metadata is included where available; full YouTube Analytics requires YOUTUBE_API_KEY.',
      },
      promotionalPerformance: {
        totals: {
          impressions: promoImpressionEventsInPeriod.length,
          clicks: promoClickEventsInPeriod.length,
          vouchersIssued: vouchersIssuedInPeriod,
          vouchersRedeemed: vouchersRedeemedInPeriod,
          redemptionRatePercent: totalVoucherRedemptionRate,
        },
        campaigns: promoCampaigns,
      },
      recentActivity,
    };
  }
}

// Singleton database manager instance
export const db = new DatabaseManager();
