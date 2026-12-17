import { mutateStay, type StayData } from './stays';
import editorial from '../../data/editorial.json';
import { AsyncLocalStorage } from 'node:async_hooks';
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
  LocationRegion,
  LocationProvince,
  LocationCity,
  LocationHierarchyResponse,
  PartnerApplication,
  PartnerApplicationStatus,
  PartnerApplicationStatusHistory,
  MerchantOffer,
  MerchantOfferType,
  MerchantRedemption,
  MerchantScanResult,
} from '@ilc/shared';
import realYoutubeData from '../../data/realYoutubeContent.json';
import {
  generateMembershipCode,
  generateRedemptionCode,
  isGiftEligible,
  calculateGiftExpiry,
  sanitizeMemberForDirectory,
  extractYouTubeVideoId,
} from '@ilc/shared';

interface DatabaseSchema {
  stay_inventory?:StayData;
  merchant_pins?:{id:string;lat:number;lng:number}[];
  users: Array<UserProfile & { password_hash: string; requested?:number; reset_digest?:string; reset_until?:number; auth_version?:string }>;
  membership_cards: MembershipCard[];
  videos: Video[];
  catalogVersion?: number;
  categories: VideoCategory[];
  welcome_gifts: WelcomeGift[];
  member_gifts: MemberGift[];
  notification_campaigns: NotificationCampaign[];
  push_test_at?: Record<string,number>;
  push_devices?: { token:string; user:string }[];
  campaign_locations: CampaignLocation[];
  feedback: Feedback[];
  settings: Record<string, any>;
  audit_events: AuditEvent[];
  analytics_events: AnalyticsEvent[];
  regions: LocationRegion[];
  provinces: LocationProvince[];
  cities: LocationCity[];
  partner_applications: PartnerApplication[];
  partner_application_status_history: PartnerApplicationStatusHistory[];
  merchant_offers: MerchantOffer[];
  merchant_redemptions: MerchantRedemption[];
}

function classifyYouTubeVideo(yt: any, idx: number): {
  id: string;
  categories: string[];
  region_id: string;
  province_id: string;
  city_id: string;
  tags: string[];
  status: 'published' | 'draft';
  is_featured: boolean;
} {
  const title = String(yt.title || '');
  const t = title.toLowerCase();

  // Classify into the 6 December MVP categories based on title
  const categories: string[] = [];
  if (
    t.includes('festival') ||
    t.includes('sinulog') ||
    t.includes('dinagsa') ||
    t.includes('foundation day') ||
    t.includes('convention') ||
    t.includes('pyromusical') ||
    t.includes('bailes de luces')
  ) {
    categories.push('Events');
  }
  if (
    t.includes('heritage') ||
    t.includes('historical') ||
    t.includes('capiztahan') ||
    t.includes('bangsamoro')
  ) {
    categories.push('Culture & Heritage');
  }
  if (
    t.includes('cruise') ||
    t.includes('anthem of the seas') ||
    t.includes('celebrity edge') ||
    t.includes('skyscraper') ||
    t.includes('rafael rosell')
  ) {
    categories.push('Lifestyle');
  }
  if (
    t.includes('twin lakes') ||
    t.includes('sandbar') ||
    t.includes('apo island') ||
    t.includes('don salvador') ||
    t.includes('leon')
  ) {
    categories.push('Local Experiences');
  }
  if (
    t.includes('albay') ||
    t.includes('bicol') ||
    t.includes('cruise') ||
    t.includes('dining') ||
    t.includes('food')
  ) {
    categories.push('Food');
  }
  if (
    categories.length === 0 ||
    t.includes('discover') ||
    t.includes('visit') ||
    t.includes('travel') ||
    t.includes('municipality') ||
    t.includes('province') ||
    t.includes('city') ||
    t.includes('love the philippines')
  ) {
    categories.push('Travel');
  }

  // Classify Philippine Region -> Province -> City based on title
  let region_id = 'reg-nir-wv';
  let province_id = 'prov-neg-occ';
  let city_id = 'city-bacolod';

  if (t.includes('albay') || t.includes('bicol')) {
    region_id = 'reg-bicol';
    province_id = 'prov-albay';
    city_id = 'city-legazpi';
  } else if (t.includes('iloilo') || t.includes('carles') || t.includes('leon')) {
    region_id = 'reg-nir-wv';
    province_id = 'prov-iloilo';
    city_id = 'city-iloilo';
  } else if (t.includes('negros oriental') || t.includes('manjuyod') || t.includes('sibulan') || t.includes('apo island') || t.includes('dauin')) {
    region_id = 'reg-cv';
    province_id = 'prov-neg-or';
    city_id = 'city-dumaguete';
  } else if (t.includes('bangsamoro')) {
    region_id = 'reg-mindanao';
    province_id = 'prov-davao-s';
    city_id = 'city-davao';
  } else if (t.includes('silay') || t.includes('heritage site')) {
    region_id = 'reg-nir-wv';
    province_id = 'prov-neg-occ';
    city_id = 'city-silay';
  } else if (t.includes('cruise') || t.includes('love the philippines') || t.includes('convention')) {
    region_id = 'reg-ncr';
    province_id = 'prov-ncr';
    city_id = 'city-makati';
  }

  const tags = Array.from(new Set([
    'Philippines',
    ...categories,
    ...(t.includes('bacolod') ? ['Bacolod'] : []),
    ...(t.includes('negros') ? ['Negros'] : []),
    ...(t.includes('iloilo') ? ['Iloilo'] : []),
    ...(t.includes('albay') ? ['Albay'] : []),
  ]));

  // Keep vid-001 (featured) and vid-005 (draft) IDs stable for E2E tests
  const id = idx === 0 ? 'vid-001' : idx === 4 ? 'vid-005' : `vid-yt-${yt.id}`;
  const status: 'published' | 'draft' = idx === 4 ? 'draft' : 'published';
  const is_featured = idx === 0;

  return { id, categories, region_id, province_id, city_id, tags, status, is_featured };
}

function buildAllSeededYouTubeVideos(): Video[] {
  const list = [...realYoutubeData.videos, ...realYoutubeData.shorts, ...realYoutubeData.streams]
    .filter((item, index, all) => all.findIndex(other => other.id === item.id) === index);
  return list.map((yt: any, idx: number) => {
    const meta = classifyYouTubeVideo(yt, idx);
    const extra = idx >= realYoutubeData.videos.length;
    if (extra) {
      meta.status = 'draft';
      meta.tags.push(yt.isShort ? 'Short' : 'Stream');
    }
    const createdAt = new Date(Date.now() - (idx + 1) * 86400000).toISOString();
    const cleanTitle = String(yt.title || `ILC Feature ${idx + 1}`).trim();
    const slug = `${cleanTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)}-${yt.id}`;
    return {
      id: meta.id,
      title: cleanTitle,
      slug,
      description: `Official Island Living Channel feature: ${cleanTitle}. Categorized under ${meta.categories.join(', ')}.`,
      media_path: yt.videoUrl || `https://www.youtube.com/watch?v=${yt.id}`,
      youtube_url: yt.videoUrl || `https://www.youtube.com/watch?v=${yt.id}`,
      youtube_video_id: yt.id,
      thumbnail_path: yt.thumbnail || `https://i.ytimg.com/vi/${yt.id}/hqdefault.jpg`,
      duration_seconds: null,
      status: meta.status,
      is_featured: meta.is_featured,
      published_at: meta.status === 'published' ? createdAt : null,
      created_by: 'usr-admin-001',
      categories: meta.categories,
      tags: meta.tags,
      region_id: meta.region_id,
      province_id: meta.province_id,
      city_id: meta.city_id,
      created_at: createdAt,
      updated_at: createdAt,
    };
  });
}

function getDefaultMvpRegions(): LocationRegion[] {
  const now = new Date().toISOString();
  return [
    { id: 'reg-ncr', name: 'Metro Manila (NCR)', slug: 'ncr', is_active: true, sort_order: 1, created_at: now, updated_at: now },
    { id: 'reg-luzon-n', name: 'Northern Luzon & Cordillera', slug: 'northern-luzon', is_active: true, sort_order: 2, created_at: now, updated_at: now },
    { id: 'reg-mimaropa', name: 'Palawan & MIMAROPA', slug: 'palawan-mimaropa', is_active: true, sort_order: 3, created_at: now, updated_at: now },
    { id: 'reg-bicol', name: 'Bicol Region', slug: 'bicol', is_active: true, sort_order: 4, created_at: now, updated_at: now },
    { id: 'reg-nir-wv', name: 'Western Visayas & Negros Island Region', slug: 'negros-western-visayas', is_active: true, sort_order: 5, created_at: now, updated_at: now },
    { id: 'reg-cv', name: 'Central Visayas', slug: 'central-visayas', is_active: true, sort_order: 6, created_at: now, updated_at: now },
    { id: 'reg-mindanao', name: 'Mindanao (Davao & Siargao)', slug: 'mindanao', is_active: true, sort_order: 7, created_at: now, updated_at: now },
  ];
}

function getDefaultMvpProvinces(): LocationProvince[] {
  const now = new Date().toISOString();
  return [
    { id: 'prov-ncr', region_id: 'reg-ncr', name: 'Metro Manila', slug: 'metro-manila', is_active: true, sort_order: 1, created_at: now, updated_at: now },
    { id: 'prov-batanes', region_id: 'reg-luzon-n', name: 'Batanes', slug: 'batanes', is_active: true, sort_order: 2, created_at: now, updated_at: now },
    { id: 'prov-benguet', region_id: 'reg-luzon-n', name: 'Benguet', slug: 'benguet', is_active: true, sort_order: 3, created_at: now, updated_at: now },
    { id: 'prov-palawan', region_id: 'reg-mimaropa', name: 'Palawan', slug: 'palawan', is_active: true, sort_order: 4, created_at: now, updated_at: now },
    { id: 'prov-albay', region_id: 'reg-bicol', name: 'Albay', slug: 'albay', is_active: true, sort_order: 5, created_at: now, updated_at: now },
    { id: 'prov-neg-occ', region_id: 'reg-nir-wv', name: 'Negros Occidental', slug: 'negros-occidental', is_active: true, sort_order: 6, created_at: now, updated_at: now },
    { id: 'prov-aklan', region_id: 'reg-nir-wv', name: 'Aklan', slug: 'aklan', is_active: true, sort_order: 7, created_at: now, updated_at: now },
    { id: 'prov-iloilo', region_id: 'reg-nir-wv', name: 'Iloilo', slug: 'iloilo', is_active: true, sort_order: 8, created_at: now, updated_at: now },
    { id: 'prov-cebu', region_id: 'reg-cv', name: 'Cebu', slug: 'cebu', is_active: true, sort_order: 9, created_at: now, updated_at: now },
    { id: 'prov-bohol', region_id: 'reg-cv', name: 'Bohol', slug: 'bohol', is_active: true, sort_order: 10, created_at: now, updated_at: now },
    { id: 'prov-neg-or', region_id: 'reg-cv', name: 'Negros Oriental', slug: 'negros-oriental', is_active: true, sort_order: 11, created_at: now, updated_at: now },
    { id: 'prov-surigao-n', region_id: 'reg-mindanao', name: 'Surigao del Norte', slug: 'surigao-del-norte', is_active: true, sort_order: 12, created_at: now, updated_at: now },
    { id: 'prov-davao-s', region_id: 'reg-mindanao', name: 'Davao del Sur', slug: 'davao-del-sur', is_active: true, sort_order: 13, created_at: now, updated_at: now },
  ];
}

function getDefaultMvpCities(): LocationCity[] {
  const now = new Date().toISOString();
  return [
    { id: 'city-makati', province_id: 'prov-ncr', region_id: 'reg-ncr', name: 'Makati / BGC', slug: 'makati-bgc', is_active: true, sort_order: 1, created_at: now, updated_at: now },
    { id: 'city-basco', province_id: 'prov-batanes', region_id: 'reg-luzon-n', name: 'Basco', slug: 'basco', is_active: true, sort_order: 2, created_at: now, updated_at: now },
    { id: 'city-baguio', province_id: 'prov-benguet', region_id: 'reg-luzon-n', name: 'Baguio City', slug: 'baguio-city', is_active: true, sort_order: 3, created_at: now, updated_at: now },
    { id: 'city-elnido', province_id: 'prov-palawan', region_id: 'reg-mimaropa', name: 'El Nido', slug: 'el-nido', is_active: true, sort_order: 4, created_at: now, updated_at: now },
    { id: 'city-coron', province_id: 'prov-palawan', region_id: 'reg-mimaropa', name: 'Coron', slug: 'coron', is_active: true, sort_order: 5, created_at: now, updated_at: now },
    { id: 'city-legazpi', province_id: 'prov-albay', region_id: 'reg-bicol', name: 'Legazpi City', slug: 'legazpi-city', is_active: true, sort_order: 6, created_at: now, updated_at: now },
    { id: 'city-boracay', province_id: 'prov-aklan', region_id: 'reg-nir-wv', name: 'Boracay (Malay)', slug: 'boracay', is_active: true, sort_order: 7, created_at: now, updated_at: now },
    { id: 'city-bacolod', province_id: 'prov-neg-occ', region_id: 'reg-nir-wv', name: 'Bacolod City', slug: 'bacolod-city', is_active: true, sort_order: 8, created_at: now, updated_at: now },
    { id: 'city-silay', province_id: 'prov-neg-occ', region_id: 'reg-nir-wv', name: 'Silay City', slug: 'silay-city', is_active: true, sort_order: 9, created_at: now, updated_at: now },
    { id: 'city-sipalay', province_id: 'prov-neg-occ', region_id: 'reg-nir-wv', name: 'Sipalay City', slug: 'sipalay-city', is_active: true, sort_order: 10, created_at: now, updated_at: now },
    { id: 'city-iloilo', province_id: 'prov-iloilo', region_id: 'reg-nir-wv', name: 'Iloilo City', slug: 'iloilo-city', is_active: true, sort_order: 11, created_at: now, updated_at: now },
    { id: 'city-cebu', province_id: 'prov-cebu', region_id: 'reg-cv', name: 'Cebu City', slug: 'cebu-city', is_active: true, sort_order: 12, created_at: now, updated_at: now },
    { id: 'city-panglao', province_id: 'prov-bohol', region_id: 'reg-cv', name: 'Panglao', slug: 'panglao', is_active: true, sort_order: 13, created_at: now, updated_at: now },
    { id: 'city-dumaguete', province_id: 'prov-neg-or', region_id: 'reg-cv', name: 'Dumaguete City', slug: 'dumaguete-city', is_active: true, sort_order: 14, created_at: now, updated_at: now },
    { id: 'city-siargao', province_id: 'prov-surigao-n', region_id: 'reg-mindanao', name: 'Siargao (General Luna)', slug: 'siargao', is_active: true, sort_order: 15, created_at: now, updated_at: now },
    { id: 'city-davao', province_id: 'prov-davao-s', region_id: 'reg-mindanao', name: 'Davao City', slug: 'davao-city', is_active: true, sort_order: 16, created_at: now, updated_at: now },
  ];
}

function getDefaultMvpCategories(): VideoCategory[] {
  return [
    { id: 'c-mvp-1', name: 'Travel', slug: 'travel', description: 'Coastal escapes, island routes, and travel features', is_visible: true, sort_order: 1 },
    { id: 'c-mvp-2', name: 'Food', slug: 'food', description: 'Local dining, heritage delicacies, and culinary trails', is_visible: true, sort_order: 2 },
    { id: 'c-mvp-3', name: 'Lifestyle', slug: 'lifestyle', description: 'Island living, design, wellness, and hospitality', is_visible: true, sort_order: 3 },
    { id: 'c-mvp-4', name: 'Culture & Heritage', slug: 'culture-heritage', description: 'Ancestral homes, local crafts, and traditions', is_visible: true, sort_order: 4 },
    { id: 'c-mvp-5', name: 'Events', slug: 'events', description: 'Festivals, cultural gatherings, and live coverage', is_visible: true, sort_order: 5 },
    { id: 'c-mvp-6', name: 'Local Experiences', slug: 'local-experiences', description: 'Guided tours, artisan workshops, and community spots', is_visible: true, sort_order: 6 },
  ];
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
        points_balance: 120,
        created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 5 * 86400000).toISOString(),
      },
      {
        id: 'usr-merchant-001',
        email: 'merchant@islandlivingchannel.tv',
        password_hash: 'merchant123',
        display_name: 'Bob’s Cafe & Sea Breeze Grill',
        avatar_url: null,
        account_status: 'active',
        role: 'merchant',
        merchant_name: 'Bob’s Cafe & Sea Breeze Grill',
        created_at: new Date(Date.now() - 10 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 10 * 86400000).toISOString(),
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
    categories: getDefaultMvpCategories(),
    catalogVersion: 1,
    videos: buildAllSeededYouTubeVideos(),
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
    regions: getDefaultMvpRegions(),
    provinces: getDefaultMvpProvinces(),
    cities: getDefaultMvpCities(),
    partner_applications: [],
    partner_application_status_history: [],
    merchant_offers: [
      {
        id: 'offer-001',
        merchant_user_id: 'usr-merchant-001',
        merchant_name: 'Bob’s Cafe & Sea Breeze Grill',
        title: '10% OFF Signature Pastries & Iced Coffee',
        description: 'Present your ILC Obsidian Pass QR code at checkout to enjoy 10% off your cafe bill and earn ILC reward points.',
        discount_label: '10% OFF',
        offer_type: 'discount',
        points_awarded: 25,
        city: 'Bacolod City',
        is_active: true,
        created_at: new Date(Date.now() - 5 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 5 * 86400000).toISOString(),
      },
      {
        id: 'offer-002',
        merchant_user_id: 'usr-merchant-001',
        merchant_name: 'Bob’s Cafe & Sea Breeze Grill',
        title: 'Free Welcome Calamansi Cooler Voucher',
        description: 'Complimentary island cooler with any main seafood platter for registered ILC members.',
        discount_label: 'FREE DRINK',
        offer_type: 'voucher',
        points_awarded: 15,
        city: 'Bacolod City',
        is_active: true,
        created_at: new Date(Date.now() - 3 * 86400000).toISOString(),
        updated_at: new Date(Date.now() - 3 * 86400000).toISOString(),
      },
    ],
    merchant_redemptions: [],
  };
}

const requestState = new AsyncLocalStorage<{ data: DatabaseSchema; dirty: boolean }>();

class DatabaseManager {
  private snapshot: DatabaseSchema;
  private revision: number;

  constructor() {
    if (process.env.VERCEL) {
      this.snapshot = getInitialData();
      this.revision = 0;
      return;
    }
    this.snapshot = this.loadData();
    this.revision = fs.statSync(DB_FILE).mtimeMs;
  }

  // Next can load separate route modules. A stale analytics write must not undo an editorial change.
  private get data(): DatabaseSchema {
    const state = requestState.getStore();
    if (state) return state.data;
    if (process.env.VERCEL) throw new Error('Missing request storage');
    const revision = fs.statSync(DB_FILE).mtimeMs;
    if (revision !== this.revision) {
      this.snapshot = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      this.revision = revision;
    }
    return this.snapshot;
  }

  private loadData(): DatabaseSchema {
    try {
      if (!fs.existsSync(DB_DIR)) {
        fs.mkdirSync(DB_DIR, { recursive: true });
      }
      if (fs.existsSync(DB_FILE)) {
        const fileContent = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(fileContent) as Partial<DatabaseSchema>;
        let changed = false;

        // Migrate absent collections once. Empty collections are valid editorial decisions.
        for (const key of ['regions', 'provinces', 'cities', 'videos', 'categories'] as const) {
          if (!Array.isArray(parsed[key])) {
            Object.assign(parsed, { [key]: getInitialData()[key] });
            changed = true;
          }
        }
        // Import the remaining source catalog once. Editorial deletions must survive restarts.
        if (!parsed.catalogVersion && parsed.videos) {
          const ids = new Set(parsed.videos.map(v => v.id));
          const seen = new Set<string>();
          for (const video of parsed.videos) {
            const oldId = video.id;
            if (seen.has(oldId)) {
              const base = video.youtube_video_id ? 'vid-yt-' + video.youtube_video_id : oldId;
              let unique = base;
              for (let i = 2; ids.has(unique); i++) unique = base + '-' + i;
              video.id = unique;
              ids.add(unique);
              for (const event of parsed.analytics_events || []) {
                const props = event.event_properties;
                if (props?.video_id === oldId && props.video_title === video.title) props.video_id = unique;
              }
            }
            seen.add(video.id);
          }
          const imported = new Set(parsed.videos.map(v => v.youtube_video_id || extractYouTubeVideoId(v.youtube_url || v.media_path)));
          for (const video of buildAllSeededYouTubeVideos().slice(realYoutubeData.videos.length)) {
            if (video.youtube_video_id && !imported.has(video.youtube_video_id) && !ids.has(video.id)) {
              parsed.videos.push(video);
            }
          }
          parsed.catalogVersion = 1;
          changed = true;
        }
        if (!Array.isArray(parsed.partner_applications)) {
          parsed.partner_applications = [];
          changed = true;
        }
        if (!Array.isArray(parsed.partner_application_status_history)) {
          parsed.partner_application_status_history = [];
          changed = true;
        }
        if (!Array.isArray(parsed.merchant_offers)) {
          parsed.merchant_offers = getInitialData().merchant_offers;
          changed = true;
        }
        if (!Array.isArray(parsed.merchant_redemptions)) {
          parsed.merchant_redemptions = [];
          changed = true;
        }
        // Ensure seeded merchant account exists
        if (Array.isArray(parsed.users) && !parsed.users.some((u) => u.email === 'merchant@islandlivingchannel.tv')) {
          const seededMerchant = getInitialData().users.find((u) => u.email === 'merchant@islandlivingchannel.tv');
          if (seededMerchant) {
            parsed.users.push(seededMerchant);
            changed = true;
          }
        }
        for (const cat of parsed.categories || []) {
          if (cat.is_visible === undefined) {
            cat.is_visible = true;
            changed = true;
          }
          if (cat.sort_order === undefined) {
            cat.sort_order = 10;
            changed = true;
          }
        }

        if (changed) {
          this.saveData(parsed as DatabaseSchema);
        }
        return parsed as DatabaseSchema;
      }
    } catch (e) {
      throw e;
    }
    const initial = getInitialData();
    this.saveData(initial);
    return initial;
  }

  private saveData(data: DatabaseSchema): void {
    const state = requestState.getStore();
    if (state) {
      state.data = data;
      state.dirty = true;
      return;
    }
    if (process.env.VERCEL) throw new Error('Missing request storage');
    try {
      if (!fs.existsSync(DB_DIR)) {
        fs.mkdirSync(DB_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
      this.revision = fs.statSync(DB_FILE).mtimeMs;
    } catch (e) {
      throw e;
    }
  }

  // --- USERS & AUTH ---
  merchantAccessList() {
    return this.data.users.filter(u=>u.role==='merchant' && u.account_status==='active')
      .map(u=>({email:u.email,name:u.merchant_name||u.display_name,requested:u.requested||0}))
      .sort((a,b)=>b.requested-a.requested);
  }

  setMerchantAccess(id:string, fields:{password_hash?:string; requested?:number; reset_digest?:string; reset_until?:number; auth_version?:string}, actor?:string) {
    const user=this.findUserById(id);
    if(!user || user.role!=='merchant') throw Error('Merchant unavailable');
    Object.assign(user,fields,{updated_at:new Date().toISOString()});
    if(actor)this.logAuditEvent(actor,undefined,fields.password_hash?'merchant_password_changed':'merchant_link_created','merchant',id,{});
    this.saveData(this.data);
  }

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
    if (role === 'member') this.issueNewMemberGifts(userId, now);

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
  private issueNewMemberGifts(userId: string, memberCreatedAt: string, onlyId?: string) {
    const eligibleGifts = this.data.welcome_gifts.filter(g => (!onlyId || g.id === onlyId) && isGiftEligible(g, memberCreatedAt));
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

  claimWelcomeGift(giftId: string, userId: string): MemberGift {
    const member = this.findUserById(userId);
    const gift = this.data.welcome_gifts.find(g => g.id === giftId);
    if (member?.role !== 'member' || member.account_status !== 'active' || !gift ||
        !isGiftEligible(gift, member.created_at)) throw new Error('This gift is unavailable for your account.');
    this.issueNewMemberGifts(userId, member.created_at, giftId);
    const issued = this.getMemberGifts(userId).find(item => item.gift_id === giftId);
    if (!issued || issued.status !== 'active' || Date.parse(issued.expires_at) <= Date.now()) {
      throw new Error('This gift has already been used or has expired.');
    }
    return issued;
  }

  getWelcomeGifts(activeOnly = false): WelcomeGift[] {
    if (activeOnly) {
      return this.data.welcome_gifts.filter(g => isGiftEligible(g, g.starts_at));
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
    if (!mg || mg.user_id !== actorId) throw new Error('Member gift not found');
    if (!this.data.welcome_gifts.some(g => g.id === mg.gift_id && g.is_active)) throw new Error('This gift is paused.');
    if (Date.parse(mg.expires_at) <= Date.now()) throw new Error('This gift has expired.');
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
  private enrichVideo(v: Video): Video {
    const region = v.region_id ? this.data.regions.find((r) => r.id === v.region_id) : null;
    const province = v.province_id ? this.data.provinces.find((p) => p.id === v.province_id) : null;
    const city = v.city_id ? this.data.cities.find((c) => c.id === v.city_id) : null;
    const ytId = v.youtube_video_id || extractYouTubeVideoId(v.youtube_url) || extractYouTubeVideoId(v.media_path);
    return {
      ...v,
      youtube_video_id: ytId || null,
      region_name: region?.name || v.region_name || null,
      province_name: province?.name || v.province_name || null,
      city_name: city?.name || v.city_name || null,
    };
  }

  getVideos(options?: {
    publicFeed?: boolean;
    status?: Video['status'] | 'all';
    category?: string;
    search?: string;
    isFeatured?: boolean;
    regionId?: string;
    provinceId?: string;
    cityId?: string;
  }): Video[] {
    let result = [...this.data.videos];
    if (options?.publicFeed) {
      const places = this.getLocationHierarchy(true);
      const topics = new Set(this.getCategories(true).map(c => c.name));
      const hidden = new Set(this.getCategories().filter(c => !topics.has(c.name)).map(c => c.name.toLowerCase()));
      result = result.filter(v => v.status === 'published' &&
        (!v.region_id || places.regions.some(r => r.id === v.region_id)) &&
        (!v.province_id || places.provinces.some(p => p.id === v.province_id)) &&
        (!v.city_id || places.cities.some(c => c.id === v.city_id))
      ).map(v => ({ ...v, categories: v.categories.filter(name => topics.has(name)),
        tags: v.tags.filter(tag => !hidden.has(tag.toLowerCase())) }));
    }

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

    if (options?.regionId) {
      result = result.filter((v) => v.region_id === options.regionId);
    }
    if (options?.provinceId) {
      result = result.filter((v) => v.province_id === options.provinceId);
    }
    if (options?.cityId) {
      result = result.filter((v) => v.city_id === options.cityId);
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
    return result
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .map((v) => this.enrichVideo(v));
  }

  getVideoById(id: string): Video | null {
    const found = this.data.videos.find((v) => v.id === id);
    return found ? this.enrichVideo(found) : null;
  }

  createVideo(videoData: Omit<Video, 'id' | 'created_at' | 'updated_at'>, actorId: string): Video {
    const now = new Date().toISOString();
    const ytId =
      videoData.youtube_video_id ||
      extractYouTubeVideoId(videoData.youtube_url) ||
      extractYouTubeVideoId(videoData.media_path);
    const newVideo: Video = {
      ...videoData,
      youtube_video_id: ytId || null,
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
    return this.enrichVideo(newVideo);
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
    return this.enrichVideo(updated);
  }

  deleteVideo(id: string, actorId: string): void {
    const index = this.data.videos.findIndex((v) => v.id === id);
    if (index === -1) throw new Error('Video not found');
    const [removed] = this.data.videos.splice(index, 1);
    this.logAuditEvent(actorId, undefined, 'delete_video', 'video', id, { title: removed.title });
    this.saveData(this.data);
  }

  getCategories(visibleOnly = false): VideoCategory[] {
    let list = [...this.data.categories];
    if (visibleOnly) {
      list = list.filter((c) => c.is_visible !== false);
    }
    return list.sort((a, b) => (a.sort_order ?? 99) - (b.sort_order ?? 99));
  }

  createCategory(
    data: { name: string; app_label?: string; description?: string; is_visible?: boolean; sort_order?: number },
    actorId: string
  ): VideoCategory {
    const slug = data.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    if (this.data.categories.some((c) => c.slug === slug || c.name.toLowerCase() === data.name.trim().toLowerCase())) {
      throw new Error('Category already exists');
    }
    const newCat: VideoCategory = {
      id: `cat-${Date.now()}`,
      name: data.name.trim(),
      app_label: data.app_label,
      slug,
      description: data.description?.trim() || undefined,
      is_visible: data.is_visible !== undefined ? !!data.is_visible : true,
      sort_order: data.sort_order ?? this.data.categories.length + 1,
    };
    this.data.categories.push(newCat);
    this.logAuditEvent(actorId, undefined, 'create_category', 'video_category', newCat.id, { name: newCat.name });
    this.saveData(this.data);
    return newCat;
  }

  updateCategory(
    id: string,
    updates: Partial<Pick<VideoCategory, 'name' | 'app_label' | 'description' | 'is_visible' | 'sort_order'>>,
    actorId: string
  ): VideoCategory {
    const idx = this.data.categories.findIndex((c) => c.id === id);
    if (idx === -1) throw new Error('Category not found');
    const current = this.data.categories[idx];
    const nextName = updates.name ? updates.name.trim() : current.name;
    const nextSlug = updates.name
      ? nextName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '')
      : current.slug;

    const updated: VideoCategory = {
      ...current,
      ...updates,
      name: nextName,
      slug: nextSlug,
    };
    if (this.data.categories.some(c => c.id !== id && c.slug === nextSlug)) throw new Error('Category already exists');
    if (current.name !== nextName) {
      for (const video of this.data.videos) {
        video.categories = video.categories.map(name => name === current.name ? nextName : name);
        video.tags = video.tags.map(tag => tag === current.name ? nextName : tag);
      }
    }
    this.data.categories[idx] = updated;
    this.logAuditEvent(actorId, undefined, 'update_category', 'video_category', id, updates);
    this.saveData(this.data);
    return updated;
  }

  // --- HIERARCHICAL LOCATIONS (REGION -> PROVINCE -> CITY) ---
  getLocationHierarchy(activeOnly = true): LocationHierarchyResponse {
    const regions = (activeOnly ? this.data.regions.filter((r) => r.is_active) : [...this.data.regions]).sort(
      (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)
    );
    const provinces = (activeOnly ? this.data.provinces.filter((p) => p.is_active && regions.some(r => r.id === p.region_id)) : [...this.data.provinces]).sort(
      (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)
    );
    const cities = (activeOnly ? this.data.cities.filter((c) => c.is_active && provinces.some(p => p.id === c.province_id)) : [...this.data.cities]).sort(
      (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)
    );
    return { regions, provinces, cities };
  }

  validateLocationChain(regionId: string, provinceId: string, cityId: string): {
    region: LocationRegion;
    province: LocationProvince;
    city: LocationCity;
  } {
    const region = this.data.regions.find((r) => r.id === regionId);
    if (!region) throw new Error('Invalid region selected');
    const province = this.data.provinces.find((p) => p.id === provinceId);
    if (!province || province.region_id !== region.id) {
      throw new Error('Selected province does not belong to the selected region');
    }
    const city = this.data.cities.find((c) => c.id === cityId);
    if (!city || city.province_id !== province.id || city.region_id !== region.id) {
      throw new Error('Selected city does not belong to the selected province and region');
    }
    return { region, province, city };
  }

  createRegion(name: string, actorId: string): LocationRegion {
    const clean = name.trim();
    const slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
    if (this.data.regions.some((r) => r.slug === slug)) throw new Error('Region already exists');
    const now = new Date().toISOString();
    const reg: LocationRegion = {
      id: `reg-${Date.now()}`,
      name: clean,
      slug,
      is_active: actorId !== 'partner_application',
      sort_order: this.data.regions.length + 1,
      created_at: now,
      updated_at: now,
    };
    this.data.regions.push(reg);
    this.logAuditEvent(actorId, undefined, 'create_region', 'region', reg.id, { name: reg.name });
    this.saveData(this.data);
    return reg;
  }

  createProvince(name: string, regionId: string, actorId: string): LocationProvince {
    const region = this.data.regions.find((r) => r.id === regionId);
    if (!region) throw new Error('Parent region not found');
    const clean = name.trim();
    const slug = `${region.slug}-${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`;
    if (this.data.provinces.some((p) => p.region_id === regionId && p.name.toLowerCase() === clean.toLowerCase())) {
      throw new Error('Province already exists in this region');
    }
    const now = new Date().toISOString();
    const prov: LocationProvince = {
      id: `prov-${Date.now()}`,
      region_id: regionId,
      name: clean,
      slug,
      is_active: actorId !== 'partner_application',
      sort_order: this.data.provinces.length + 1,
      created_at: now,
      updated_at: now,
    };
    this.data.provinces.push(prov);
    this.logAuditEvent(actorId, undefined, 'create_province', 'province', prov.id, { name: prov.name, regionId });
    this.saveData(this.data);
    return prov;
  }

  createCity(name: string, provinceId: string, actorId: string): LocationCity {
    const province = this.data.provinces.find((p) => p.id === provinceId);
    if (!province) throw new Error('Parent province not found');
    const clean = name.trim();
    const slug = `${province.slug}-${clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')}`;
    if (this.data.cities.some((c) => c.province_id === provinceId && c.name.toLowerCase() === clean.toLowerCase())) {
      throw new Error('City already exists in this province');
    }
    const now = new Date().toISOString();
    const city: LocationCity = {
      id: `city-${Date.now()}`,
      province_id: provinceId,
      region_id: province.region_id,
      name: clean,
      slug,
      is_active: actorId !== 'partner_application',
      sort_order: this.data.cities.length + 1,
      created_at: now,
      updated_at: now,
    };
    this.data.cities.push(city);
    this.logAuditEvent(actorId, undefined, 'create_city', 'city', city.id, { name: city.name, provinceId });
    this.saveData(this.data);
    return city;
  }

  renameLocation(type: 'region' | 'province' | 'city', id: string, input: string, actorId: string) {
    const name = input.trim();
    if (name.length < 2 || name.length > 120) throw new Error('Use a location name between 2 and 120 characters.');
    const list = type === 'region' ? this.data.regions : type === 'province' ? this.data.provinces : this.data.cities;
    const item = list.find(x => x.id === id);
    if (!item) throw new Error('Location not found');
    const parent = (x: LocationRegion | LocationProvince | LocationCity) =>
      'province_id' in x ? x.province_id : 'region_id' in x ? x.region_id : '';
    if (list.some(other => other.id !== id && parent(other) === parent(item) && other.name.toLowerCase() === name.toLowerCase())) {
      throw new Error('This name is already in use in this area.');
    }
    if (type === 'city') {
      for (const offer of this.data.merchant_offers) {
        if (offer.city.trim().toLowerCase() === item.name.toLowerCase()) offer.city = name;
      }
    }
    item.name = name;
    item.updated_at = new Date().toISOString();
    for (const application of this.data.partner_applications) {
      if (application[`${type}_id`] === id) application[`${type}_name`] = name;
    }
    this.logAuditEvent(actorId, undefined, 'rename_location', type, id, {name});
    this.saveData(this.data);
    return item;
  }

  toggleLocationActive(type: 'region' | 'province' | 'city', id: string, isActive: boolean, actorId: string) {
    const list =
      type === 'region' ? this.data.regions : type === 'province' ? this.data.provinces : this.data.cities;
    const item = list.find((x) => x.id === id);
    if (!item) throw new Error(`${type} not found`);
    item.is_active = isActive;
    item.updated_at = new Date().toISOString();
    this.logAuditEvent(actorId, undefined, `toggle_${type}_active`, type, id, { is_active: isActive });
    this.saveData(this.data);
    return item;
  }

  // --- PARTNER APPLICATIONS WORKFLOW ---
  private resolveOrCreateLocationChain(data: {
    region_id?: string;
    province_id?: string;
    city_id?: string;
    region_name?: string;
    province_name?: string;
    city_name?: string;
  }): { region: LocationRegion; province: LocationProvince; city: LocationCity } {
    if (data.region_id && data.province_id && data.city_id && data.region_id !== 'other' && data.province_id !== 'other' && data.city_id !== 'other') {
      return this.validateLocationChain(data.region_id, data.province_id, data.city_id);
    }

    // Resolve or create region
    let region: LocationRegion | undefined = data.region_id && data.region_id !== 'other'
      ? this.data.regions.find((r) => r.id === data.region_id)
      : undefined;
    if (!region && data.region_name) {
      const clean = data.region_name.trim();
      region = this.data.regions.find((r) => r.name.toLowerCase() === clean.toLowerCase());
      if (!region) {
        region = this.createRegion(clean, 'partner_application');
      }
    }
    if (!region) throw new Error('Valid region is required');

    // Resolve or create province under region
    let province: LocationProvince | undefined = data.province_id && data.province_id !== 'other'
      ? this.data.provinces.find((p) => p.id === data.province_id && p.region_id === region!.id)
      : undefined;
    if (!province && data.province_name) {
      const clean = data.province_name.trim();
      province = this.data.provinces.find(
        (p) => p.region_id === region!.id && p.name.toLowerCase() === clean.toLowerCase()
      );
      if (!province) {
        province = this.createProvince(clean, region.id, 'partner_application');
      }
    }
    if (!province) throw new Error('Valid province is required');

    // Resolve or create city under province
    let city: LocationCity | undefined = data.city_id && data.city_id !== 'other'
      ? this.data.cities.find((c) => c.id === data.city_id && c.province_id === province!.id)
      : undefined;
    if (!city && data.city_name) {
      const clean = data.city_name.trim();
      city = this.data.cities.find(
        (c) => c.province_id === province!.id && c.name.toLowerCase() === clean.toLowerCase()
      );
      if (!city) {
        city = this.createCity(clean, province.id, 'partner_application');
      }
    }
    if (!city) throw new Error('Valid city / municipality is required');

    return { region, province, city };
  }

  submitPartnerApplication(data: {
    business_name: string;
    business_category: string;
    owner_representative: string;
    email: string;
    contact_number: string;
    business_address: string;
    region_id?: string;
    province_id?: string;
    city_id?: string;
    region_name?: string;
    province_name?: string;
    city_name?: string;
    business_description: string;
    social_url?: string | null;
    website_url?: string | null;
  }): PartnerApplication {
    const { region, province, city } = this.resolveOrCreateLocationChain(data);

    const normalizedEmail = data.email.trim().toLowerCase();
    const normalizedBiz = data.business_name.trim().toLowerCase();
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;

    const duplicate = this.data.partner_applications.find((app) => {
      const sameIdentity =
        app.email.toLowerCase() === normalizedEmail &&
        app.business_name.trim().toLowerCase() === normalizedBiz;
      const recent = new Date(app.created_at).getTime() >= oneDayAgo;
      const activeStatus = app.status !== 'Rejected';
      return sameIdentity && (recent || activeStatus);
    });

    if (duplicate) {
      throw new Error('A partner application for this business and email has already been submitted.');
    }

    const now = new Date().toISOString();
    const app: PartnerApplication = {
      id: `app-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      business_name: data.business_name.trim(),
      business_category: data.business_category.trim(),
      owner_representative: data.owner_representative.trim(),
      email: data.email.trim(),
      contact_number: data.contact_number.trim(),
      business_address: data.business_address.trim(),
      region_id: region.id,
      province_id: province.id,
      city_id: city.id,
      region_name: region.name,
      province_name: province.name,
      city_name: city.name,
      business_description: data.business_description.trim(),
      social_url: data.social_url?.trim() || null,
      website_url: data.website_url?.trim() || null,
      status: 'Pending',
      internal_notes: null,
      reviewed_by: null,
      reviewed_at: null,
      created_at: now,
      updated_at: now,
    };

    this.data.partner_applications.unshift(app);
    this.data.partner_application_status_history.unshift({
      id: `apphist-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      application_id: app.id,
      previous_status: null,
      new_status: 'Pending',
      internal_notes: null,
      changed_by: 'public_submission',
      changed_by_name: 'Public Applicant',
      changed_at: now,
    });
    this.saveData(this.data);
    return app;
  }

  pin(id:string) { return this.data.merchant_pins?.find(p=>p.id===id); }

  savePin(id:string,lat:number,lng:number) {
    if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>85||Math.abs(lng)>180) throw Error('Enter valid coordinates.');
    this.data.merchant_pins=[...(this.data.merchant_pins||[]).filter(p=>p.id!==id),{id,lat,lng}];
    this.saveData(this.data);
  }

  stays():StayData { return this.data.stay_inventory || {rooms:[],bookings:[]}; }

  updateStay(user:UserProfile,hotels:PartnerApplication[],body:Record<string,unknown>) {
    const inventory=this.stays();
    const result=mutateStay(inventory,user,hotels,body);
    this.data.stay_inventory=inventory;
    this.saveData(this.data);
    return result;
  }

  getPartnerApplications(filters?: {
    status?: string;
    search?: string;
    regionId?: string;
    provinceId?: string;
    cityId?: string;
  }): PartnerApplication[] {
    let list = [...this.data.partner_applications];
    if (filters?.status && filters.status !== 'all') {
      list = list.filter((a) => a.status === filters.status);
    }
    if (filters?.regionId) list = list.filter((a) => a.region_id === filters.regionId);
    if (filters?.provinceId) list = list.filter((a) => a.province_id === filters.provinceId);
    if (filters?.cityId) list = list.filter((a) => a.city_id === filters.cityId);
    if (filters?.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(
        (a) =>
          a.business_name.toLowerCase().includes(q) ||
          a.owner_representative.toLowerCase().includes(q) ||
          a.email.toLowerCase().includes(q) ||
          a.business_category.toLowerCase().includes(q) ||
          (a.city_name || '').toLowerCase().includes(q)
      );
    }
    return list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  getPartnerApplicationById(id: string): {
    application: PartnerApplication;
    history: PartnerApplicationStatusHistory[];
  } | null {
    const application = this.data.partner_applications.find((a) => a.id === id);
    if (!application) return null;
    const history = this.data.partner_application_status_history
      .filter((h) => h.application_id === id)
      .sort((a, b) => new Date(b.changed_at).getTime() - new Date(a.changed_at).getTime());
    return { application, history };
  }

  updatePartnerApplicationStatus(
    id: string,
    status: PartnerApplicationStatus,
    internalNotes: string | null | undefined,
    actorId: string
  ): PartnerApplication {
    const idx = this.data.partner_applications.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error('Partner application not found');
    const current = this.data.partner_applications[idx];
    const now = new Date().toISOString();
    const actor = this.findUserById(actorId);

    const updated: PartnerApplication = {
      ...current,
      status,
      internal_notes: internalNotes !== undefined ? internalNotes : current.internal_notes,
      reviewed_by: actorId,
      reviewed_at: now,
      updated_at: now,
    };

    this.data.partner_applications[idx] = updated;
    if (current.merchant_user_id && current.status !== status) {
      const account = this.data.users.find(u => u.id === current.merchant_user_id && u.role === 'merchant');
      if (account && account.account_status !== 'deleted') {
        account.account_status = status === 'Approved' ? 'active' : 'suspended';
        account.updated_at = now;
        if (status !== 'Approved') {
          this.data.merchant_offers.filter(o => o.merchant_user_id === account.id).forEach(o => { o.is_active = false; });
        }
      }
    }
    this.data.partner_application_status_history.unshift({
      id: `apphist-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      application_id: id,
      previous_status: current.status,
      new_status: status,
      internal_notes: internalNotes !== undefined ? internalNotes : null,
      changed_by: actorId,
      changed_by_name: actor?.display_name || 'Staff',
      changed_at: now,
    });
    this.logAuditEvent(actorId, undefined, 'update_partner_application', 'partner_application', id, {
      previous_status: current.status,
      new_status: status,
    });
    this.saveData(this.data);
    return updated;
  }

  /**
   * Creates the restricted merchant login linked to an approved application.
   * The password is already hashed by the API layer so this persistence class
   * never handles a plaintext credential.
   */
  provisionMerchantUser(applicationId: string, passwordHash: string, actorId: string): UserProfile {
    const appIndex = this.data.partner_applications.findIndex((app) => app.id === applicationId);
    if (appIndex === -1) throw new Error('Partner application not found');

    const application = this.data.partner_applications[appIndex];
    if (application.merchant_user_id) {
      const existingMerchant = this.findUserById(application.merchant_user_id);
      if (existingMerchant) {
        const { password_hash: _passwordHash, reset_digest: _digest, auth_version: _version, ...safeExisting } = existingMerchant;
        return safeExisting;
      }
    }

    if (this.findUserByEmail(application.email)) {
      throw new Error('This application email already belongs to an ILC account. Use a different business email or contact an administrator.');
    }

    const now = new Date().toISOString();
    const merchant: UserProfile & { password_hash: string } = {
      id: `usr-merchant-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      email: application.email.trim().toLowerCase(),
      password_hash: passwordHash,
      display_name: application.business_name,
      avatar_url: null,
      account_status: 'active',
      role: 'merchant',
      merchant_name: application.business_name,
      created_at: now,
      updated_at: now,
    };

    this.data.users.push(merchant);
    this.data.partner_applications[appIndex] = {
      ...application,
      merchant_user_id: merchant.id,
      updated_at: now,
    };
    this.logAuditEvent(actorId, undefined, 'provision_merchant_partner', 'partner_application', applicationId, {
      merchant_user_id: merchant.id,
      merchant_email: merchant.email,
    });
    this.saveData(this.data);

    const { password_hash: _passwordHash, ...safeMerchant } = merchant;
    return safeMerchant;
  }

  // --- STAFF USER MANAGEMENT (ADMIN ONLY) ---
  getStaffUsers(): UserProfile[] {
    return this.data.users
      .filter((u) => u.role !== 'member')
      .map(({ password_hash: _ph, ...safe }) => safe);
  }

  createStaffUser(
    email: string,
    passwordHash: string,
    displayName: string,
    role: 'staff' | 'admin',
    actorId: string
  ): UserProfile {
    const existing = this.findUserByEmail(email);
    if (existing) throw new Error('Email already registered');
    const now = new Date().toISOString();
    const newUser: UserProfile & { password_hash: string } = {
      id: `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      email: email.trim().toLowerCase(),
      password_hash: passwordHash,
      display_name: displayName.trim(),
      avatar_url: null,
      account_status: 'active',
      role,
      created_at: now,
      updated_at: now,
    };
    this.data.users.push(newUser);
    this.logAuditEvent(actorId, undefined, 'create_staff_user', 'user', newUser.id, {
      role,
    });
    this.saveData(this.data);
    const { password_hash: _ph, ...safe } = newUser;
    return safe;
  }

  updateStaffUser(
    userId: string,
    updates: { role?: UserProfile['role']; account_status?: UserProfile['account_status'] },
    actorId: string
  ): UserProfile {
    const user = this.data.users.find((u) => u.id === userId);
    if (!user) throw new Error('User not found');
    if (updates.role) user.role = updates.role;
    if (updates.account_status) user.account_status = updates.account_status;
    user.updated_at = new Date().toISOString();
    this.logAuditEvent(actorId, undefined, 'update_staff_user', 'user', userId, updates);
    this.saveData(this.data);
    const { password_hash: _ph, ...safe } = user;
    return safe;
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

  unpublishAnnouncement(id:string, actor:string) {
    const item=this.data.notification_campaigns.find(c=>c.id===id);
    if (!item || item.status!=='submitted') throw new Error('Announcement is not published.');
    item.status='cancelled';
    item.updated_at=new Date().toISOString();
    this.logAuditEvent(actor,undefined,'unpublish','notification_campaign',id,{});
    this.saveData(this.data);
    return item;
  }

  allowPushTest(user:string) {
    const times=this.data.push_test_at ??= {};
    if (Date.now()-(times[user]||0)<60000) return false;
    times[user]=Date.now();
    this.saveData(this.data);
    return true;
  }

  pushPreference(user:string, token:string, action:string) {
    const devices = this.data.push_devices || [];
    if (action === 'status') return devices.some(d=>d.user===user && d.token===token);
    const next = devices.filter(d=>d.token!==token || (action==='disable' && d.user!==user));
    if (action==='enable') {
      if (next.filter(d=>d.user===user).length>=8) throw new Error('Device limit reached.');
      next.push({user,token});
    }
    this.data.push_devices = next;
    this.saveData(this.data);
    return action==='enable';
  }

  announcementTokens() {
    const active = new Set(this.data.users.filter(u=>u.role==='member' && u.account_status==='active').map(u=>u.id));
    return (this.data.push_devices || []).filter(d=>active.has(d.user)).map(d=>d.token);
  }

  recordTickets(id:string, result:string, expired:Set<string>) {
    const campaign = this.data.notification_campaigns.find(c=>c.id===id);
    if (!campaign) return;
    campaign.provider_message_id = result;
    if (expired.size) this.data.push_devices = this.data.push_devices?.filter(d=>!expired.has(d.token));
    this.saveData(this.data);
  }

  submitNotificationBroadcast(campaignId: string, actorId: string): NotificationCampaign {
    const campaign = this.data.notification_campaigns.find((c) => c.id === campaignId);
    if (!campaign) throw new Error('Campaign not found');

    if (campaign.status !== 'draft' && campaign.status !== 'cancelled') throw new Error('Announcement already submitted.');
    if (campaign.target_audience && campaign.target_audience !== 'all') throw new Error('Only public announcements are supported.');
    campaign.status = 'submitted';
    campaign.provider_message_id = 'Inbox published';
    campaign.updated_at = new Date().toISOString();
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
        if (properties?.session_id && e.event_properties?.session_id !== properties.session_id) return false;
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

  getMerchantOverview() {
    const data = this.data;
    const activity = data.analytics_events.filter(e => e.event_properties?.source === 'mobile_app');
    const stats = (id: string) => ({
      views: activity.filter(e => e.event_name === 'promotion_viewed' && e.event_properties?.promotion_id === id).length,
      clicks: activity.filter(e => e.event_name === 'promotion_clicked' && e.event_properties?.promotion_id === id).length,
    });
    const approved = data.partner_applications.filter(a => a.status === 'Approved');
    const accounts = data.users.filter(u => u.role === 'merchant');
    const businesses = [
      ...approved.map(a => ({ id: a.id, name: a.business_name, city: a.city_name, account: a.merchant_user_id || null })),
      ...accounts.filter(u => !data.partner_applications.some(a => a.merchant_user_id === u.id))
        .map(u => ({ id: u.id, name: u.merchant_name || u.display_name, city: '', account: u.id })),
    ];
    return {
      members: data.users.filter(u => u.role === 'member').length,
      sessions: new Set(activity.map(e => e.event_properties?.session_id).filter(Boolean)).size,
      videoViews: activity.filter(e => e.event_name === 'video_viewed').length,
      merchants: businesses.map(b => {
        const offers = data.merchant_offers.filter(o => o.merchant_user_id === b.account);
        const visits = data.merchant_redemptions.filter(r => r.merchant_user_id === b.account);
        const reach = [b.id, ...offers.map(o => o.id)].map(stats);
        return { ...b, city: b.city || offers[0]?.city, active: accounts.some(u => u.id === b.account && u.account_status === 'active'),
          views: reach.reduce((n,r) => n + r.views, 0), clicks: reach.reduce((n,r) => n + r.clicks, 0),
          live: offers.filter(o => o.is_active).length, visits: visits.length, points: visits.reduce((n,r) => n + r.points_earned, 0) };
      }),
      offers: this.getMerchantOffers(true).map(o => ({ ...o, ...stats(o.id) })),
      ...this.getMerchantRedemptions(),
    };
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
      if (!this.data.videos.some(v => v.youtube_video_id === s.id)) continue;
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
      const provider = realYoutubeData.shorts.find(short => short.id === v.youtube_video_id);
      const external = provider ? parseViewString(provider.viewCount) : null;
      const vViews = videoViewEventsInPeriod.filter(
        (e) => e.event_properties?.video_id === v.id || (!!v.youtube_video_id && e.event_properties?.video_id === v.youtube_video_id)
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
        providerViews: external,
        providerViewsLabel: provider?.viewCount || null,
        engagementActions: vEngagements.length,
        totalMeasuredViews: vViews.length + (external || 0),
      });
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

  // =========================================================================
  // MERCHANT PARTNER PORTAL, QR REDEMPTION & POINTS
  // =========================================================================

  saveMerchantLogo(id: string, logo: string | null) {
    const account = this.findUserById(id);
    if (!account || account.role !== 'merchant' || account.account_status !== 'active') {
      throw new Error('Active merchant account required.');
    }
    account.avatar_url = logo;
    account.updated_at = new Date().toISOString();
    this.logAuditEvent(id, undefined, 'update_logo', 'merchant', id, {has_logo: !!logo});
    this.saveData(this.data);
  }

  getMerchantOffers(includeInactive = false, merchantUserId?: string): MerchantOffer[] {
    const visible = new Set(this.getLocationHierarchy().cities.map(c => c.name.toLowerCase()));
    return this.data.merchant_offers
      .filter(o => includeInactive || (o.is_active && visible.has(o.city.trim().toLowerCase()) &&
        this.findUserById(o.merchant_user_id)?.account_status === 'active'))
      .filter((o) => (merchantUserId ? o.merchant_user_id === merchantUserId : true))
      .map(o=>({...o, merchant_logo:this.findUserById(o.merchant_user_id)?.avatar_url || null}))
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }

  createMerchantOffer(input: {
    promotion_image_url?: string;
    merchant_user_id: string;
    merchant_name: string;
    title: string;
    description: string;
    discount_label: string;
    offer_type: MerchantOfferType;
    points_awarded: number;
    city: string;
  }): MerchantOffer {
    const now = new Date().toISOString();
    const offer: MerchantOffer = {
      promotion_image_url: input.promotion_image_url,
      id: `offer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      merchant_user_id: input.merchant_user_id,
      merchant_name: input.merchant_name,
      title: input.title,
      description: input.description,
      discount_label: input.discount_label,
      offer_type: input.offer_type,
      points_awarded: Math.max(0, Math.round(input.points_awarded || 0)),
      city: input.city || 'Philippines',
      is_active: true,
      created_at: now,
      updated_at: now,
    };
    this.data.merchant_offers.unshift(offer);
    this.logAuditEvent(
      input.merchant_user_id,
      undefined,
      'merchant_offer_created',
      'merchant_offer',
      offer.id,
      { title: offer.title, discount_label: offer.discount_label, points_awarded: offer.points_awarded }
    );
    this.saveData(this.data);
    return offer;
  }

  updateMerchantOffer(id: string, updates: Partial<MerchantOffer>, actorId: string): MerchantOffer | null {
    const idx = this.data.merchant_offers.findIndex((o) => o.id === id);
    if (idx === -1) return null;
    this.data.merchant_offers[idx] = {
      ...this.data.merchant_offers[idx],
      ...updates,
      updated_at: new Date().toISOString(),
    };
    this.logAuditEvent(
      actorId,
      undefined,
      'merchant_offer_updated',
      'merchant_offer',
      id,
      { is_active: this.data.merchant_offers[idx].is_active }
    );
    this.saveData(this.data);
    return this.data.merchant_offers[idx];
  }

  lookupMemberByQrCode(code: string): MerchantScanResult | null {
    const normalized = code.trim().toUpperCase();
    const card = this.data.membership_cards.find(
      (c) => c.public_membership_code.toUpperCase() === normalized
    );
    if (!card) return null;
    const member = this.data.users.find((u) => u.id === card.user_id);
    if (!member) return null;
    return {
      valid: card.status === 'active' && member.account_status === 'active',
      public_membership_code: card.public_membership_code,
      card_status: card.status,
      member_display_name: member.display_name,
      points_balance: member.points_balance || 0,
    };
  }

  recordMerchantRedemption(input: {
    public_membership_code: string;
    offer_id: string;
    redeemed_by_user_id: string;
    receipt_amount?: number | null;
    notes?: string | null;
  }): { redemption?: MerchantRedemption; points_balance?: number; error?: string } {
    const normalized = input.public_membership_code.trim().toUpperCase();
    const card = this.data.membership_cards.find(
      (c) => c.public_membership_code.toUpperCase() === normalized
    );
    if (!card) {
      return { error: 'Membership QR code not found.' };
    }
    if (card.status !== 'active') {
      return { error: 'Membership pass is not active.' };
    }

    const memberIdx = this.data.users.findIndex((u) => u.id === card.user_id);
    if (memberIdx === -1 || this.data.users[memberIdx].account_status !== 'active') {
      return { error: 'Member account is not active.' };
    }

    const offer = this.data.merchant_offers.find((o) => o.id === input.offer_id);
    if (!offer) {
      return { error: 'Selected merchant offer not found.' };
    }
    if (!offer.is_active) {
      return { error: 'Selected merchant offer is currently inactive.' };
    }

    const now = new Date().toISOString();
    const pointsEarned = Math.max(0, Math.round(offer.points_awarded || 0));
    const currentPoints = this.data.users[memberIdx].points_balance || 0;
    const nextPoints = currentPoints + pointsEarned;
    this.data.users[memberIdx].points_balance = nextPoints;
    this.data.users[memberIdx].updated_at = now;

    const redemption: MerchantRedemption = {
      id: `mred-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      offer_id: offer.id,
      offer_title: offer.title,
      merchant_user_id: offer.merchant_user_id,
      merchant_name: offer.merchant_name,
      member_user_id: this.data.users[memberIdx].id,
      member_display_name: this.data.users[memberIdx].display_name,
      public_membership_code: card.public_membership_code,
      discount_applied: offer.discount_label,
      points_earned: pointsEarned,
      receipt_amount: input.receipt_amount ?? null,
      notes: input.notes ?? null,
      redeemed_by_user_id: input.redeemed_by_user_id,
      redeemed_at: now,
    };

    this.data.merchant_redemptions.unshift(redemption);

    // Track in analytics so ILC Admin sees redemptions & business opportunities in real time
    this.trackAnalytics(
      'voucher_redeemed',
      {
        offer_id: offer.id,
        offer_title: offer.title,
        merchant_name: offer.merchant_name,
        city: offer.city,
        points_earned: pointsEarned,
        discount_applied: offer.discount_label,
      },
      this.data.users[memberIdx].id,
      0
    );

    this.logAuditEvent(
      input.redeemed_by_user_id,
      undefined,
      'merchant_redemption_recorded',
      'merchant_redemption',
      redemption.id,
      {
        merchant_name: offer.merchant_name,
        offer_title: offer.title,
        public_membership_code: card.public_membership_code,
        points_earned: pointsEarned,
      }
    );

    this.saveData(this.data);
    return { redemption, points_balance: nextPoints };
  }

  getMerchantRedemptions(merchantUserId?: string): {
    redemptions: MerchantRedemption[];
    summary: {
      totalRedemptions: number;
      totalPointsAwarded: number;
      uniqueMembersServed: number;
      topMerchants: Array<{ merchant_name: string; redemptions: number; points_awarded: number }>;
    };
  } {
    const redemptions = this.data.merchant_redemptions
      .filter((r) => (merchantUserId ? r.merchant_user_id === merchantUserId : true))
      .sort((a, b) => new Date(b.redeemed_at).getTime() - new Date(a.redeemed_at).getTime());

    const totalPointsAwarded = redemptions.reduce((sum, r) => sum + (r.points_earned || 0), 0);
    const uniqueMembersServed = new Set(redemptions.map((r) => r.member_user_id)).size;
    const byMerchant = new Map<string, { redemptions: number; points_awarded: number }>();
    for (const r of redemptions) {
      const cur = byMerchant.get(r.merchant_name) || { redemptions: 0, points_awarded: 0 };
      cur.redemptions += 1;
      cur.points_awarded += r.points_earned || 0;
      byMerchant.set(r.merchant_name, cur);
    }
    const topMerchants = Array.from(byMerchant.entries())
      .map(([merchant_name, stats]) => ({ merchant_name, ...stats }))
      .sort((a, b) => b.redemptions - a.redemptions);

    return {
      redemptions,
      summary: {
        totalRedemptions: redemptions.length,
        totalPointsAwarded,
        uniqueMembersServed,
        topMerchants,
      },
    };
  }

  getMemberPoints(userId: string): { points_balance: number; redemptions: MerchantRedemption[] } {
    const user = this.data.users.find((u) => u.id === userId);
    const redemptions = this.data.merchant_redemptions
      .filter((r) => r.member_user_id === userId)
      .sort((a, b) => new Date(b.redeemed_at).getTime() - new Date(a.redeemed_at).getTime());
    return {
      points_balance: user?.points_balance || 0,
      redemptions,
    };
  }
}

// Singleton database manager instance
export const db = new DatabaseManager();


// Local development uses the existing file. Hosted requests use isolated snapshots.
// Only acknowledge a mutation if the saved revision was still current.
// The edge adapter injects a server-only Postgres transport at build time.
interface HostedStore {
  read(): Promise<{data:DatabaseSchema;versions:Record<string,number>}>;
  commit(expected:Record<string,number>, changes:Record<string,unknown>): Promise<boolean>;
}
export function withStorage<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    const postgres = (globalThis as typeof globalThis & { ilcStore?: HostedStore }).ilcStore;
    if (postgres) {
      try {
        const {data,versions}=await postgres.read();
        if (!data?.users || !versions) throw new Error('Incomplete import');
        const before = new Map(Object.entries(data).map(([k,v])=>[k,JSON.stringify(v)]));
        const state = {data,dirty:false};
        const result = await requestState.run(state,()=>handler(...args));
        if (state.dirty && result.ok) {
          const changes = Object.fromEntries(Object.entries(state.data).filter(([k,v])=>before.get(k)!==JSON.stringify(v)));
          if (!await postgres.commit(versions,changes)) {
            return Response.json({error:'Another change arrived while saving. Please retry.'},{status:409});
          }
        }
        return result;
      } catch(error) {
        console.error('Storage request failed',error instanceof Error ? error.name : 'unknown');
        return Response.json({error:'Unable to access records. Please retry.'},{status:503});
      }
    }
    if (!process.env.VERCEL) return handler(...args);
    if (!process.env.BLOB_READ_WRITE_TOKEN) return Response.json({error:'Storage is not configured.'},{status:503});
    const {get, put, BlobPreconditionFailedError} = await import('@vercel/blob');
    const key = 'ilc/content-v1.json';
    try {
      let current = await get(key,{access:'private',useCache:false});
      if (!current) {
        const hash = process.env.ILC_INITIAL_ADMIN_HASH?.trim();
        if (!hash?.startsWith('scrypt:')) throw new Error('Missing administrator setup');
        const initial = getInitialData();
        const admin = initial.users.find(u=>u.role==='super_admin')!;
        admin.password_hash = hash;
        initial.users = [admin];
        initial.membership_cards = [];
        initial.analytics_events = [];
        initial.audit_events = [];
        initial.notification_campaigns = [];
        initial.feedback = [];
        initial.partner_applications = [];
        initial.partner_application_status_history = [];
        initial.welcome_gifts.forEach(g=>{g.is_active=false;});
        initial.categories = editorial.categories;
        initial.regions = editorial.regions;
        initial.provinces = editorial.provinces;
        initial.cities = editorial.cities;
        for (const video of initial.videos) {
          const saved = editorial.videos.find(v=>v.youtube_video_id===video.youtube_video_id);
          if (saved) {
            video.status = saved.status === 'published' ? 'published' : 'draft';
            video.is_featured = !!saved.is_featured;
          }
        }
        initial.member_gifts = [];
        initial.merchant_offers = [];
        initial.merchant_redemptions = [];
        try {
          await put(key,JSON.stringify(initial),{access:'private',addRandomSuffix:false,allowOverwrite:false});
        } catch (error) {
          // Another instance may have initialized the store.
          current = await get(key,{access:'private',useCache:false});
          if (!current) throw error;
        }
        if (!current) current = await get(key,{access:'private',useCache:false});
      }
      if (!current?.stream) throw new Error('Snapshot unavailable');
      const state = {data:await new Response(current.stream).json() as DatabaseSchema,dirty:false};
      const result = await requestState.run(state,()=>handler(...args));
      if (result.ok && state.dirty) {
        // Private downloads can mark the stored ETag weak during HTTP compression.
        // Match the exact version we read, never a newer value fetched after editing.
        const ifMatch = current.blob.etag.replace(/^W\/(?=")/, '');
        if (!ifMatch) throw new Error('Missing storage version');
        await put(key,JSON.stringify(state.data),{
          access:'private',addRandomSuffix:false,allowOverwrite:true,ifMatch,
        });
      }
      return result;
    } catch (e) {
      if (e instanceof BlobPreconditionFailedError) {
        return Response.json({error:'Another update arrived while saving. Please try again.'},{status:409});
      }
      console.error('CMS storage unavailable',e instanceof Error ? e.name : 'unknown');
      return Response.json({error:'Storage unavailable. Please retry.'},{status:503});
    }
  };
}
