import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const PORT = 3005;
const BASE_URL = `http://127.0.0.1:${PORT}/api`;
const DB_FILE = path.resolve(process.cwd(), 'apps/cms/data/db.json');

describe('End-to-End Mobile & CMS Integrated API Tests', () => {
  let serverProcess = null;
  let originalDbSnapshot = '';
  let adminToken = '';
  let memberToken = '';
  let createdVideoId = '';
  let createdFeedbackId = '';

  before(async () => {
    if (fs.existsSync(DB_FILE)) {
      originalDbSnapshot = fs.readFileSync(DB_FILE, 'utf-8');
    }
    // Start Next.js server with Node binary
    console.log(`Starting CMS server on port ${PORT}...`);
    const nextBin = path.resolve(process.cwd(), 'apps/cms/node_modules/next/dist/bin/next');
    serverProcess = spawn(process.execPath, [nextBin, 'start', '-p', String(PORT)], {
      cwd: path.resolve(process.cwd(), 'apps/cms'),
      env: {
        ...process.env,
        PORT: String(PORT),
        JWT_SECRET: 'e2e_test_hmac_secret_key_at_least_32_chars_long',
        ILC_ALLOW_DEV_SEED_PASSWORDS: 'true',
      },
    });

    serverProcess.stdout?.on('data', (d) => {
      // console.log('[Server stdout]', d.toString());
    });
    serverProcess.stderr?.on('data', (d) => {
      // console.error('[Server stderr]', d.toString());
    });

    // Wait for server ready
    let attempts = 0;
    while (attempts < 30) {
      try {
        const res = await fetch(`${BASE_URL}/settings`);
        if (res.ok) {
          console.log('CMS Server ready on port', PORT);
          return;
        }
      } catch {
        // waiting
      }
      await new Promise((r) => setTimeout(r, 1000));
      attempts++;
    }
    throw new Error('CMS Server failed to start within 30 seconds');
  });

  after(() => {
    if (serverProcess) {
      serverProcess.kill();
    }
    if (originalDbSnapshot) {
      fs.writeFileSync(DB_FILE, originalDbSnapshot, 'utf-8');
    }
  });

  it('1. Public settings returns brand and partner links', async () => {
    const res = await fetch(`${BASE_URL}/settings`);
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.ok(data.settings.youtube_live_stream_id);
    assert.ok(data.settings.otamigo_booking_base_url);
  });

  it('2. Admin logs in with credentials and receives token', async () => {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin@islandlivingchannel.tv', password: 'admin123' }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.user.role, 'super_admin');
    assert.ok(data.token);
    adminToken = data.token;
  });

  it('3. New traveller registers, receives opaque membership pass and welcome gift', async () => {
    const email = `tourist_${Date.now()}@islandliving.ph`;
    const res = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password: 'password123',
        display_name: 'Isla Explorer',
      }),
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.user.role, 'member');
    assert.ok(data.token);
    memberToken = data.token;

    // Check membership card
    assert.ok(data.membership);
    assert.match(data.membership.public_membership_code, /^ILC-[2-9A-Z]{4}-[2-9A-Z]{4}$/);
  });

  it('4. Member can view their auto-issued welcome gifts', async () => {
    const res = await fetch(`${BASE_URL}/member-gifts`, {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.ok(Array.isArray(data.member_gifts));
    assert.ok(data.member_gifts.length >= 1);
    assert.strictEqual(data.member_gifts[0].status, 'active');
  });

  it('5. Admin uploads and publishes video; video immediately appears in mobile VOD feed', async () => {
    // Admin posts video
    const postRes = await fetch(`${BASE_URL}/videos`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        title: 'Coron: Hidden Twin Lagoons 4K',
        description: 'Explore the freshwater and saltwater thermal thermoclines of Coron Island.',
        media_path: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
        thumbnail_path: 'https://images.unsplash.com/photo-1518509562904-e7ef99cdcc86?q=80&w=1200',
        status: 'published',
        categories: ['Islands & Beaches'],
        tags: ['Coron', 'Palawan', 'Lagoons'],
      }),
    });
    assert.strictEqual(postRes.status, 201);
    const postData = await postRes.json();
    createdVideoId = postData.video.id;
    assert.strictEqual(postData.video.status, 'published');

    // Public/Mobile fetches VOD feed
    const vodRes = await fetch(`${BASE_URL}/videos`);
    assert.strictEqual(vodRes.status, 200);
    const vodData = await vodRes.json();
    const found = vodData.videos.find((v) => v.id === createdVideoId);
    assert.ok(found, 'Newly published video must appear in the public/mobile feed');
    assert.strictEqual(found.title, 'Coron: Hidden Twin Lagoons 4K');
  });

  it('6. Admin unpublishes video; video immediately disappears from public/mobile feed', async () => {
    const putRes = await fetch(`${BASE_URL}/videos/${createdVideoId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: 'unpublished' }),
    });
    assert.strictEqual(putRes.status, 200);

    // Public feed should no longer contain it
    const vodRes = await fetch(`${BASE_URL}/videos`);
    const vodData = await vodRes.json();
    const found = vodData.videos.find((v) => v.id === createdVideoId);
    assert.strictEqual(found, undefined, 'Unpublished video must not appear in the mobile feed');
  });

  it('7. Member submits merchant feedback and admin reviews it', async () => {
    // Member submits feedback
    const fbRes = await fetch(`${BASE_URL}/feedback`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${memberToken}`,
      },
      body: JSON.stringify({
        merchant_name: 'Apo Reef Island Divers',
        rating: 5,
        comment: 'Pristine corals and exceptional dive guides!',
      }),
    });
    assert.strictEqual(fbRes.status, 201);
    const fbData = await fbRes.json();
    createdFeedbackId = fbData.feedback.id;
    assert.strictEqual(fbData.feedback.status, 'new');

    // Admin reviews feedback
    const reviewRes = await fetch(`${BASE_URL}/feedback/${createdFeedbackId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        status: 'reviewed',
        admin_notes: 'Partner verified with local marine reservation desk.',
      }),
    });
    assert.strictEqual(reviewRes.status, 200);
    const reviewData = await reviewRes.json();
    assert.strictEqual(reviewData.feedback.status, 'reviewed');
    assert.strictEqual(reviewData.feedback.admin_notes, 'Partner verified with local marine reservation desk.');
  });

  it('8. Sanitized member directory strictly protects member email and private fields', async () => {
    const memRes = await fetch(`${BASE_URL}/members`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(memRes.status, 200);
    const memData = await memRes.json();
    assert.ok(Array.isArray(memData.members));
    assert.ok(memData.members.length >= 1);

    for (const member of memData.members) {
      assert.ok(member.id);
      assert.ok(member.display_name);
      assert.ok(member.membership_code);
      assert.strictEqual(member.email, undefined, 'Email must NOT be exposed in member directory');
      assert.strictEqual(member.password_hash, undefined);
    }
  });

  it('9. Unauthorized member cannot access admin endpoints', async () => {
    const badRes = await fetch(`${BASE_URL}/campaigns/notifications`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${memberToken}`,
      },
      body: JSON.stringify({ title: 'Hack', message: 'Fake message' }),
    });
    assert.strictEqual(badRes.status, 403, 'Regular member must receive 403 Forbidden for admin operations');

    // Also verify unauthorized member cannot access aggregate analytics endpoint
    const badAnalyticsRes = await fetch(`${BASE_URL}/analytics`, {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    assert.strictEqual(badAnalyticsRes.status, 403, 'Regular member must receive 403 Forbidden for GET /api/analytics');
  });

  it('10. Analytics & Insights tracks audience events, deduplicates, excludes admin activity, and computes verified KPIs', async () => {
    // 1. Member watches a video (video_viewed)
    const viewRes1 = await fetch(`${BASE_URL}/analytics`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${memberToken}`,
      },
      body: JSON.stringify({
        event_name: 'video_viewed',
        event_properties: {
          video_id: 'vid-001',
          video_title: 'Edge of the North: Whispers of the Ivatan',
          category: 'Culture & Festivals',
        },
      }),
    });
    assert.strictEqual(viewRes1.status, 200);
    const viewData1 = await viewRes1.json();
    assert.strictEqual(viewData1.success, true);

    // 2. Immediate duplicate submission within deduplication window returns same event ID without double-counting
    const viewRes2 = await fetch(`${BASE_URL}/analytics`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${memberToken}`,
      },
      body: JSON.stringify({
        event_name: 'video_viewed',
        event_properties: {
          video_id: 'vid-001',
          video_title: 'Edge of the North: Whispers of the Ivatan',
          category: 'Culture & Festivals',
        },
      }),
    });
    const viewData2 = await viewRes2.json();
    assert.strictEqual(viewData2.event.id, viewData1.event.id, 'Duplicate event within 10s must be deduplicated');

    // 3. Member clicks promotional offer
    const promoRes = await fetch(`${BASE_URL}/analytics`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${memberToken}`,
      },
      body: JSON.stringify({
        event_name: 'promotion_clicked',
        event_properties: {
          promotion_id: 'otamigo-offer',
          promotion_title: 'Fastcraft Ferries & Island Flights',
        },
      }),
    });
    assert.strictEqual(promoRes.status, 200);

    // 4. Admin session events are ignored so admin activity never inflates audience metrics
    const adminEvtRes = await fetch(`${BASE_URL}/analytics`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        event_name: 'video_viewed',
        event_properties: { video_id: 'vid-001' },
      }),
    });
    const adminEvtData = await adminEvtRes.json();
    assert.strictEqual(adminEvtData.ignored, true, 'Admin activity must not be counted as audience activity');

    // 5. Authorized Admin fetches Analytics Dashboard Summary across presets and aggregations
    const summaryRes = await fetch(`${BASE_URL}/analytics?preset=30d&aggregation=daily`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(summaryRes.status, 200);
    const summaryData = await summaryRes.json();
    assert.strictEqual(summaryData.success, true);

    const { summary } = summaryData;
    assert.ok(summary.kpis.totalMembers.value >= 2, 'Total members must reflect registered members');
    assert.ok(summary.kpis.monthlyActiveMembers.value >= 1, 'Monthly active members must include active member');
    assert.ok(summary.kpis.videoViews.value >= 1, 'Video views must reflect tracked view');
    assert.ok(summary.kpis.promotionalEngagement.promotionClicks >= 1, 'Promotional clicks must reflect tracked click');

    // Verify uploaded video without views honestly reports 0 trackedViews
    const draftOrUnwatchedVideo = summary.contentPerformance.items.find((i) => i.id === createdVideoId);
    assert.ok(draftOrUnwatchedVideo, 'Uploaded video must appear in content performance list');
    assert.strictEqual(draftOrUnwatchedVideo.trackedViews, 0, 'Unwatched uploaded video must report 0 tracked views');

    // Verify voucher issued vs redeemed distinction
    assert.ok(
      summary.promotionalPerformance.totals.vouchersIssued >= summary.promotionalPerformance.totals.vouchersRedeemed,
      'Vouchers issued and vouchers redeemed must be tracked distinctly'
    );

    // Verify Recent Platform Activity contains no member emails or passwords
    for (const act of summary.recentActivity) {
      assert.doesNotMatch(act.actorDisplay, /@/, 'Recent activity actorDisplay must never expose member email');
      assert.doesNotMatch(act.summary, /@/, 'Recent activity summary must never expose member email');
    }
  });

  it('11. Hierarchical locations & categories APIs return Bacolod/Negros Occidental and enforce admin permissions', async () => {
    const locRes = await fetch(`${BASE_URL}/locations`);
    assert.strictEqual(locRes.status, 200);
    const locData = await locRes.json();
    assert.ok(locData.regions.length >= 1);
    assert.ok(locData.provinces.some((p) => p.name.includes('Negros Occidental')));
    assert.ok(locData.cities.some((c) => c.name.includes('Bacolod')));

    const catRes = await fetch(`${BASE_URL}/categories`);
    assert.strictEqual(catRes.status, 200);
    const catData = await catRes.json();
    assert.ok(catData.categories.some((c) => c.name === 'Travel'));
    assert.ok(catData.categories.some((c) => c.name === 'Food'));

    // Member cannot create locations
    const badLocRes = await fetch(`${BASE_URL}/locations`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}` },
      body: JSON.stringify({ type: 'region', name: 'Unauthorized Region' }),
    });
    assert.strictEqual(badLocRes.status, 403);
  });

  it('12. Partner Application submission validates, prevents duplicates, and hides internal notes', async () => {
    // Invalid payload rejected
    const badRes = await fetch(`${BASE_URL}/partner-applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ business_name: 'X', email: 'not-an-email' }),
    });
    assert.strictEqual(badRes.status, 400);

    const payload = {
      business_name: 'Negros Artisan Roasters',
      business_category: 'Restaurant / Café',
      owner_representative: 'Marco Villanueva',
      email: `marco_${Date.now()}@roasters.ph`,
      contact_number: '+63 917 888 1234',
      business_address: 'Lacson Street, Bacolod City',
      region_id: 'reg-nir-wv',
      province_id: 'prov-neg-occ',
      city_id: 'city-bacolod',
      business_description: 'Specialty Negros coffee roaster and community tasting bar.',
      website_url: 'https://roasters.ph',
    };

    const okRes = await fetch(`${BASE_URL}/partner-applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.strictEqual(okRes.status, 201);
    const okData = await okRes.json();
    assert.strictEqual(okData.application.status, 'Pending');
    assert.strictEqual(okData.application.internal_notes, undefined);

    // Duplicate submission rejected
    const dupRes = await fetch(`${BASE_URL}/partner-applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    assert.strictEqual(dupRes.status, 409);
  });

  it('13. Two-role RBAC: Content & Review Staff can review applications but cannot manage staff or settings', async () => {
    const staffEmail = `staff_${Date.now()}@islandlivingchannel.tv`;
    const createStaffRes = await fetch(`${BASE_URL}/admin/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        email: staffEmail,
        password: 'staffPassword123',
        display_name: 'Bacolod Reviewer',
        role: 'staff',
      }),
    });
    assert.strictEqual(createStaffRes.status, 201);

    const staffLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: staffEmail, password: 'staffPassword123' }),
    });
    assert.strictEqual(staffLoginRes.status, 200);
    const { token: staffToken } = await staffLoginRes.json();

    // Staff CAN list and update partner applications
    const listRes = await fetch(`${BASE_URL}/partner-applications`, {
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    assert.strictEqual(listRes.status, 200);
    const { applications } = await listRes.json();
    assert.ok(applications.length >= 1);

    const targetId = applications[0].id;
    const updRes = await fetch(`${BASE_URL}/partner-applications/${targetId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({
        status: 'Under Review',
        internal_notes: 'Verified Bacolod business address.',
      }),
    });
    assert.strictEqual(updRes.status, 200);
    const updData = await updRes.json();
    assert.strictEqual(updData.application.status, 'Under Review');
    assert.ok(updData.history.length >= 2);

    // CSV export excludes internal notes
    const csvRes = await fetch(`${BASE_URL}/partner-applications?format=csv`, {
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    assert.strictEqual(csvRes.status, 200);
    const csvText = await csvRes.text();
    assert.ok(csvText.includes('Business Name'));
    assert.ok(!csvText.includes('Verified Bacolod business address'), 'Internal notes must NOT be exported in CSV');

    // Staff CANNOT access admin user management or settings
    const forbiddenUsersRes = await fetch(`${BASE_URL}/admin/users`, {
      headers: { Authorization: `Bearer ${staffToken}` },
    });
    assert.strictEqual(forbiddenUsersRes.status, 403);

    const forbiddenSettingsRes = await fetch(`${BASE_URL}/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staffToken}` },
      body: JSON.stringify({ brand_name: 'Hacked' }),
    });
    assert.strictEqual(forbiddenSettingsRes.status, 403);
  });

  it('14. YouTube video with Bacolod location filters properly in public Explore API', async () => {
    const postRes = await fetch(`${BASE_URL}/videos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        title: 'Bacolod Heritage Walk & Chicken Inasal',
        description: 'Discovering ancestral homes and local dining in Bacolod City.',
        youtube_url: 'https://www.youtube.com/watch?v=P-iu1vverWQ',
        status: 'published',
        is_featured: true,
        categories: ['Culture & Heritage'],
        region_id: 'reg-nir-wv',
        province_id: 'prov-neg-occ',
        city_id: 'city-bacolod',
      }),
    });
    assert.strictEqual(postRes.status, 201);
    const { video } = await postRes.json();
    assert.strictEqual(video.youtube_video_id, 'P-iu1vverWQ');

    const filterRes = await fetch(`${BASE_URL}/videos?city_id=city-bacolod`);
    assert.strictEqual(filterRes.status, 200);
    const filterData = await filterRes.json();
    assert.ok(filterData.videos.some((v) => v.id === video.id));
  });

  it('15. Merchant Partner Portal: create offer, scan QR pass, record redemption, award points, and enforce RBAC', async () => {
    // Unauthorized member cannot scan QR or view merchant redemptions
    const unauthScan = await fetch(`${BASE_URL}/merchant/scan?code=ILC-7B9A-24E8`, {
      headers: { Authorization: `Bearer ${memberToken}` },
    });
    assert.strictEqual(unauthScan.status, 403);

    // Merchant logs in
    const mLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'merchant@islandlivingchannel.tv',
        password: 'merchant123',
      }),
    });
    assert.strictEqual(mLoginRes.status, 200);
    const { token: merchantToken } = await mLoginRes.json();

    // Merchant creates an offer
    const offerRes = await fetch(`${BASE_URL}/merchant/offers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${merchantToken}` },
      body: JSON.stringify({
        title: '20% Off Sunset Grill Platter',
        discount_label: '20% OFF',
        offer_type: 'discount',
        points_awarded: 40,
        city: 'Bacolod City',
      }),
    });
    assert.strictEqual(offerRes.status, 201);
    const { offer } = await offerRes.json();

    // Merchant scans seeded member QR pass
    const scanRes = await fetch(`${BASE_URL}/merchant/scan?code=ILC-7B9A-24E8`, {
      headers: { Authorization: `Bearer ${merchantToken}` },
    });
    assert.strictEqual(scanRes.status, 200);
    const scanData = await scanRes.json();
    assert.strictEqual(scanData.member.valid, true);
    const prevPoints = scanData.member.points_balance;

    // Merchant records redemption & awards points
    const redeemRes = await fetch(`${BASE_URL}/merchant/redemptions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${merchantToken}` },
      body: JSON.stringify({
        public_membership_code: 'ILC-7B9A-24E8',
        offer_id: offer.id,
        receipt_amount: 850,
      }),
    });
    assert.strictEqual(redeemRes.status, 201);
    const redeemData = await redeemRes.json();
    assert.strictEqual(redeemData.redemption.points_earned, 40);
    assert.strictEqual(redeemData.member_points_balance, prevPoints + 40);

    // Admin sees the redemption in monitoring endpoint
    const adminMonitorRes = await fetch(`${BASE_URL}/merchant/redemptions`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.strictEqual(adminMonitorRes.status, 200);
    const adminMonitorData = await adminMonitorRes.json();
    assert.ok(adminMonitorData.summary.totalRedemptions >= 1);
    assert.ok(adminMonitorData.redemptions.some((r) => r.id === redeemData.redemption.id));
  });

  it('16. Administrator approval provisions a merchant portal account and merchants cannot redeem another partner’s offer', async () => {
    const approvedMerchantEmail = `approved_partner_${Date.now()}@example.ph`;
    const temporaryPassword = 'ApprovedPartner!2026';
    const applicationRes = await fetch(`${BASE_URL}/partner-applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        business_name: 'Talisay Heritage Kitchen',
        business_category: 'Restaurant / Café',
        owner_representative: 'Ana Cruz',
        email: approvedMerchantEmail,
        contact_number: '+63 917 333 4567',
        business_address: 'Heritage District, Talisay City',
        region_id: 'reg-nir-wv',
        province_id: 'prov-neg-occ',
        city_id: 'city-bacolod',
        business_description: 'A local restaurant serving heritage Negrense recipes.',
      }),
    });
    assert.strictEqual(applicationRes.status, 201);
    const { application } = await applicationRes.json();

    const approvalRes = await fetch(`${BASE_URL}/partner-applications/${application.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        status: 'Approved',
        merchant_password: temporaryPassword,
        internal_notes: 'Verified business registration and partner terms.',
      }),
    });
    assert.strictEqual(approvalRes.status, 200);
    const approvalData = await approvalRes.json();
    assert.strictEqual(approvalData.application.status, 'Approved');
    assert.strictEqual(approvalData.merchant_account.email, approvedMerchantEmail);
    assert.strictEqual(approvalData.merchant_account.role, 'merchant');
    assert.ok(approvalData.application.merchant_user_id);

    const merchantLoginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: approvedMerchantEmail, password: temporaryPassword }),
    });
    assert.strictEqual(merchantLoginRes.status, 200);
    const { token: approvedMerchantToken } = await merchantLoginRes.json();

    const ownOfferRes = await fetch(`${BASE_URL}/merchant/offers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${approvedMerchantToken}` },
      body: JSON.stringify({
        title: 'Free Kansi Upgrade',
        discount_label: 'FREE UPGRADE',
        offer_type: 'reward',
        points_awarded: 30,
        city: 'Talisay City',
      }),
    });
    assert.strictEqual(ownOfferRes.status, 201);

    const foreignRedemptionRes = await fetch(`${BASE_URL}/merchant/redemptions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${approvedMerchantToken}` },
      body: JSON.stringify({ public_membership_code: 'ILC-7B9A-24E8', offer_id: 'offer-001' }),
    });
    assert.strictEqual(foreignRedemptionRes.status, 403);
  });
});
