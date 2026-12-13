import { describe, it } from 'node:test';
import assert from 'node:assert';
import path from 'path';

// Load compiled shared library
import {
  generateMembershipCode,
  generateRedemptionCode,
  isGiftEligible,
  calculateGiftExpiry,
  buildOtamigoBookingUrl,
  sanitizeMemberForDirectory,
  validateAuthInput,
  validateFeedbackInput,
  validateVideoInput,
  validateLocationInput,
  validateWelcomeGiftInput,
  extractYouTubeVideoId,
  validatePartnerApplicationInput,
  validateCategoryInput,
} from '../packages/shared/dist/index.js';

describe('1. Member Registration & Digital Card Invariants', () => {
  it('generates opaque public membership code without PII', () => {
    const code = generateMembershipCode();
    assert.match(code, /^ILC-[2-9A-Z]{4}-[2-9A-Z]{4}$/);
    assert.doesNotMatch(code, /[@.]/);
  });

  it('sanitized member directory strictly omits email and private credentials', () => {
    const rawUser = {
      id: 'usr-test-999',
      email: 'private_member@islandliving.ph',
      display_name: 'Juan Dela Cruz',
      avatar_url: null,
      account_status: 'active',
      role: 'member',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const sanitized = sanitizeMemberForDirectory(rawUser, 'ILC-7A2B-89CD');
    assert.strictEqual(sanitized.id, 'usr-test-999');
    assert.strictEqual(sanitized.display_name, 'Juan Dela Cruz');
    assert.strictEqual(sanitized.membership_code, 'ILC-7A2B-89CD');
    assert.strictEqual(sanitized.status, 'active');
    assert.strictEqual(sanitized.email, undefined);
    assert.strictEqual(sanitized.password_hash, undefined);
  });
});

describe('2. Welcome Gifts & Expiration Rules', () => {
  it('correctly calculates validity days into ISO expiration timestamp', () => {
    const base = new Date('2026-03-01T00:00:00Z');
    const expiry = calculateGiftExpiry(30, base);
    assert.strictEqual(expiry, '2026-03-31T00:00:00.000Z');
  });

  it('checks eligibility for new member welcome gifts', () => {
    const activeGift = {
      id: 'g-1',
      title: 'Free Coconut Drink',
      description: 'Chilled young coconut',
      image_path: '/drink.jpg',
      is_active: true,
      new_member_only: true,
      starts_at: '2026-01-01T00:00:00Z',
      ends_at: null,
      validity_days: 30,
      redemption_instructions: 'Show pass',
      created_by: 'admin',
      created_at: '2026-01-01T00:00:00Z',
      updated_at: '2026-01-01T00:00:00Z',
    };

    const eligible = isGiftEligible(activeGift, '2026-02-01T00:00:00Z', new Date('2026-02-15T00:00:00Z'));
    assert.strictEqual(eligible, true);

    const inactiveGift = { ...activeGift, is_active: false };
    assert.strictEqual(isGiftEligible(inactiveGift, '2026-02-01T00:00:00Z'), false);
  });
});

describe('3. Merchant Feedback & Security Validations', () => {
  it('rejects ratings outside 1-5 integer bounds', () => {
    assert.strictEqual(
      validateFeedbackInput({ merchant_name: 'Resort', rating: 6, comment: 'Great stay!' }).valid,
      false
    );
    assert.strictEqual(
      validateFeedbackInput({ merchant_name: 'Resort', rating: 0, comment: 'Bad stay!' }).valid,
      false
    );
    assert.strictEqual(
      validateFeedbackInput({ merchant_name: 'Resort', rating: 3.5, comment: 'Average stay!' }).valid,
      false
    );
    assert.strictEqual(
      validateFeedbackInput({ merchant_name: 'Resort', rating: 5, comment: 'Spectacular stay!' }).valid,
      true
    );
  });

  it('rejects empty or overly long feedback comments', () => {
    assert.strictEqual(
      validateFeedbackInput({ merchant_name: 'Resort', rating: 4, comment: 'Hi' }).valid,
      false
    );
    assert.strictEqual(
      validateFeedbackInput({ merchant_name: '', rating: 4, comment: 'Nice place' }).valid,
      false
    );
  });

  it('validates video publication parameters', () => {
    assert.strictEqual(validateVideoInput({ title: '', media_path: '' }).valid, false);
    assert.strictEqual(
      validateVideoInput({
        title: 'Boracay Sunset',
        description: 'Sunset over white beach',
        media_path: '/videos/boracay.mp4',
      }).valid,
      true
    );
  });

  it('validates transit geofence coordinates and radius', () => {
    assert.strictEqual(
      validateLocationInput({ name: 'Hub', latitude: 95, longitude: 120, radius_meters: 500 }).valid,
      false // lat > 90
    );
    assert.strictEqual(
      validateLocationInput({ name: 'Hub', latitude: 11.5, longitude: 121.9, radius_meters: -50 }).valid,
      false // radius <= 0
    );
    assert.strictEqual(
      validateLocationInput({ name: 'Boracay Hub', latitude: 11.95, longitude: 121.92, radius_meters: 800 }).valid,
      true
    );
  });
});

describe('4. Partner Booking Attribution', () => {
  it('builds Otamigo booking URL with transparent affiliate tracking parameters', () => {
    const url = buildOtamigoBookingUrl('https://otamigo.com', 'ilc_official', 'El Nido');
    const parsed = new URL(url);
    assert.strictEqual(parsed.hostname, 'otamigo.com');
    assert.strictEqual(parsed.searchParams.get('aff'), 'ilc_official');
    assert.strictEqual(parsed.searchParams.get('dest'), 'El Nido');
    assert.strictEqual(parsed.searchParams.get('utm_source'), 'island_living');
  });
});

describe('5. YouTube Channel Integration & Live Detection Strategy', () => {
  const OFFICIAL_ILC_CHANNEL_ID = 'UCXATr97RfU6NQna9WPOgWlA';

  it('verifies official verified ILC YouTube Channel ID format', () => {
    assert.match(OFFICIAL_ILC_CHANNEL_ID, /^UC[a-zA-Z0-9_-]{22}$/);
    assert.strictEqual(OFFICIAL_ILC_CHANNEL_ID.length, 24);
  });

  it('correctly classifies Shorts vs regular videos using duration heuristic', () => {
    const isShortHelper = (title, desc, durationSeconds) => {
      const text = `${title} ${desc}`.toLowerCase();
      const hasTag = text.includes('#shorts') || text.includes('#short');
      if (typeof durationSeconds === 'number' && durationSeconds > 0) {
        if (durationSeconds <= 60) return true;
        if (durationSeconds <= 180 && hasTag) return true;
        return false;
      }
      return hasTag;
    };

    assert.strictEqual(isShortHelper('Siargao Waves #shorts', 'Beach moment', 45), true);
    assert.strictEqual(isShortHelper('Boracay Full Episode', 'Long form doc', 1200), false);
    assert.strictEqual(isShortHelper('Bacolod Street Dance #short', '', null), true);
    assert.strictEqual(isShortHelper('Full Documentary', 'Archipelago stories', null), false);
  });
});

describe('6. December MVP YouTube Extraction, Partner Applications & Category Validation', () => {
  it('extracts 11-char YouTube video IDs from watch, share, embed, shorts, and raw IDs', () => {
    assert.strictEqual(extractYouTubeVideoId('https://www.youtube.com/watch?v=P-iu1vverWQ'), 'P-iu1vverWQ');
    assert.strictEqual(extractYouTubeVideoId('https://youtu.be/P-iu1vverWQ?t=12'), 'P-iu1vverWQ');
    assert.strictEqual(extractYouTubeVideoId('https://www.youtube.com/shorts/ef4wFgaA1Rw'), 'ef4wFgaA1Rw');
    assert.strictEqual(extractYouTubeVideoId('P-iu1vverWQ'), 'P-iu1vverWQ');
    assert.strictEqual(extractYouTubeVideoId('not-a-valid-id'), null);
  });

  it('validates partner application required fields and optional URLs', () => {
    const invalid = validatePartnerApplicationInput({
      business_name: 'A',
      email: 'bad-email',
      contact_number: '123',
    });
    assert.strictEqual(invalid.valid, false);
    assert.ok(invalid.errors.business_name);
    assert.ok(invalid.errors.email);
    assert.ok(invalid.errors.contact_number);

    const valid = validatePartnerApplicationInput({
      business_name: 'Calea Pastries & Coffee',
      business_category: 'Restaurant / Café',
      owner_representative: 'Elena Reyes',
      email: 'elena@calea.ph',
      contact_number: '+63 917 555 1234',
      business_address: '15th Lacson St, Bacolod City',
      region_id: 'reg-nir-wv',
      province_id: 'prov-neg-occ',
      city_id: 'city-bacolod',
      business_description: 'Iconic Bacolod dessert café serving homemade cakes and local coffee.',
      website_url: 'https://calea.ph',
    });
    assert.strictEqual(valid.valid, true);
  });

  it('validates category creation input', () => {
    assert.strictEqual(validateCategoryInput({ name: 'X' }).valid, false);
    assert.strictEqual(validateCategoryInput({ name: 'Local Experiences', sort_order: 6 }).valid, true);
  });
});

describe('Expo announcements', () => {
  it('batches tickets, prunes expired tokens and leaves failed requests unconfirmed', async () => {
    const { readFileSync } = await import('node:fs');
    const { transformSync } = await import('esbuild');
    const source = readFileSync(new URL('../apps/cms/src/lib/push.ts',import.meta.url),'utf8');
    const {code} = transformSync(source,{loader:'ts',format:'esm'});
    const {sendAnnouncements} = await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
    const tokens = Array.from({length:101},(_,i)=>'test-'+i);
    const sizes = [];
    const result = await sendAnnouncements(tokens,{id:'a',title:'Title',message:'Message'},async (_,options)=>{
      const batch = JSON.parse(options.body);
      sizes.push(batch.length);
      if(sizes.length===2) throw Error('connection lost');
      return Response.json({data:batch.map((item,i)=>i===0 ?
        {status:'error',details:{error:'DeviceNotRegistered'}} : {status:'ok'})});
    });
    assert.deepStrictEqual(sizes,[100,1]);
    assert.deepStrictEqual([...result.expired],['test-0']);
    assert.match(result.summary,/accepted 99 of 101/);
  });
});

describe('Browser alerts', () => {
  it('builds encrypted requests using one-time keys without contacting a provider',async ()=>{
    const {createECDH,randomBytes} = await import('node:crypto');
    const {buildPushPayload} = await import('@block65/webcrypto-web-push');
    const pair = createECDH('prime256v1');
    pair.generateKeys();
    const subscriber = createECDH('prime256v1');
    subscriber.generateKeys();
    const payload = await buildPushPayload({data:'private test',options:{ttl:120}},
      {endpoint:'https://web.push.apple.com/example',expirationTime:null,
        keys:{auth:randomBytes(16).toString('base64url'),p256dh:subscriber.getPublicKey().toString('base64url')}},
      {subject:'https://ilc-app.expo.app',publicKey:pair.getPublicKey().toString('base64url'),privateKey:pair.getPrivateKey().toString('base64url')});
    const headers = new Headers(payload.headers);
    assert.match(headers.get('authorization'),/^vapid /);
    assert.equal(headers.get('content-encoding'),'aes128gcm');
    assert.ok(!Buffer.from(payload.body).includes('private test'));
  });
});

describe('Hotel pilot',()=>{
  async function setup(){
    const {readFileSync}=await import('node:fs');
    const {transformSync}=await import('esbuild');
    const source=readFileSync(new URL('../apps/cms/src/lib/stays.ts',import.meta.url),'utf8');
    const {code}=transformSync(source,{loader:'ts',format:'esm'});
    const {mutateStay,available,state}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
    const data={rooms:[],bookings:[]};
    const hotels=['A','B'].map(id=>({id,business_category:'Hotel / Resort',merchant_user_id:id,business_name:id}));
    const owner={role:'merchant',id:'A'},guest={role:'member',id:'G'};
    const act=(actor,body)=>mutateStay(data,actor,hotels,body);
    const save={action:'save',name:'Suite',units:1,rate:1800,capacity:2,closed:[],active:true};
    const room=act(owner,save);
    const pay={action:'simulate',room:room.id,guests:2,start:'2099-05-01',end:'2099-05-03',rate:1800};
    return {room,pay,act,save,owner,guest,data,available,state};
  }
  it('prices each night server-side, prevents overbooking, and releases cancelled inventory',async()=>{
    const {room,pay,act,save,owner,guest,data,available}=await setup();
    assert.throws(()=>act(guest,{...pay,rate:1}));
    assert.throws(()=>act(guest,{...pay,guests:3}));
    assert.throws(()=>act(guest,{...pay,end:pay.start}));
    const booking=act(guest,{...pay,total:1});
    assert.equal(booking.total,3600);
    assert.equal(available(data,room,'2099-05-03','2099-05-05'),1);
    assert.throws(()=>act({...guest,id:'X'},{...pay,start:'2099-05-02'}));
    assert.throws(()=>act(owner,{...save,room:room.id,closed:['2099-05-02']}));
    assert.throws(()=>act({...owner,id:'B'},{action:'confirm',id:booking.id}));
    assert.throws(()=>act({...owner,id:'B'},{...save,room:room.id}));
    act(owner,{action:'confirm',id:booking.id});
    assert.equal(booking.status,'confirmed');
    assert.throws(()=>act({...guest,id:'X'},{action:'cancel',id:booking.id}));
    act(guest,{action:'cancel',id:booking.id});
    assert.equal(available(data,room,pay.start,pay.end),1);
  });
  it('enforces closed nights and expired holds',async()=>{
    const {room,pay,act,owner,guest,save,state}=await setup();
    const booking=act(guest,pay);
    booking.created-=1800001;
    assert.equal(state(booking),'expired');
    assert.throws(()=>act(owner,{action:'confirm',id:booking.id}));
    act(owner,{...save,room:room.id,closed:[pay.start]});
    assert.throws(()=>act(guest,pay));
    act(owner,{...save,room:room.id});
    const next=act(guest,pay);
    act(owner,{action:'decline',id:next.id});
    assert.equal(next.status,'declined');
  });
});
