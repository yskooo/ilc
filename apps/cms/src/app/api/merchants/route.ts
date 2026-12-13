import { withStorage } from '@/lib/db';
import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

async function handleGET() {
  // Publish only listing fields. Applications and reviewer notes stay in the admin API.
  const { cities } = db.getLocationHierarchy(true);
  const merchants = db.getPartnerApplications({ status: 'Approved' })
    .filter(app => !app.city_id || cities.some(city => city.id === app.city_id)).map(application => ({
    id: application.id,
    name: application.business_name,
    pin: db.pin(application.id),
    logo: application.merchant_user_id ? db.findUserById(application.merchant_user_id)?.avatar_url : null,
    category: application.business_category,
    city: application.city_name || '',
    province: application.province_name || '',
    description: application.business_description,
    website: application.business_category==='Hotel / Resort' && /^https:\/\//i.test(application.website_url || '')
      ? application.website_url : undefined,
  }));
  return NextResponse.json({ merchants });
}

export const GET = withStorage(handleGET);
