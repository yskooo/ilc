export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function validateAuthInput(data: { email?: string; password?: string; display_name?: string }): ValidationResult {
  const errors: Record<string, string> = {};

  if (!data.email || !validateEmail(data.email)) {
    errors.email = 'Please provide a valid email address';
  }

  if (!data.password || data.password.length < 6) {
    errors.password = 'Password must be at least 6 characters long';
  }

  if (data.display_name !== undefined && data.display_name.trim().length === 0) {
    errors.display_name = 'Display name cannot be empty';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateFeedbackInput(data: { merchant_name?: string; rating?: number; comment?: string }): ValidationResult {
  const errors: Record<string, string> = {};

  if (!data.merchant_name || data.merchant_name.trim().length === 0) {
    errors.merchant_name = 'Merchant or location name is required';
  }

  if (typeof data.rating !== 'number' || data.rating < 1 || data.rating > 5 || !Number.isInteger(data.rating)) {
    errors.rating = 'Rating must be an integer between 1 and 5 stars';
  }

  if (!data.comment || data.comment.trim().length < 5) {
    errors.comment = 'Feedback comment must be at least 5 characters long';
  } else if (data.comment.length > 2000) {
    errors.comment = 'Feedback comment cannot exceed 2000 characters';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateVideoInput(data: {
  title?: string;
  description?: string;
  media_path?: string;
  thumbnail_path?: string;
  youtube_url?: string | null;
  youtube_video_id?: string | null;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!data.title || data.title.trim().length === 0) {
    errors.title = 'Title is required';
  }

  if (!data.description || data.description.trim().length === 0) {
    errors.description = 'Description is required';
  }

  const hasYouTube = !!(data.youtube_video_id || data.youtube_url);
  if ((!data.media_path || data.media_path.trim().length === 0) && !hasYouTube) {
    errors.media_path = 'YouTube URL/ID or video media URL is required';
  }

  if (data.youtube_url && !extractYouTubeVideoId(data.youtube_url)) {
    errors.youtube_url = 'Please provide a valid YouTube URL or 11-character video ID';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateWelcomeGiftInput(data: {
  title?: string;
  description?: string;
  validity_days?: number;
  redemption_instructions?: string;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!data.title || data.title.trim().length === 0) {
    errors.title = 'Gift title is required';
  }

  if (!data.description || data.description.trim().length === 0) {
    errors.description = 'Description is required';
  }

  if (typeof data.validity_days !== 'number' || !Number.isInteger(data.validity_days) || data.validity_days <= 0 || data.validity_days > 3650) {
    errors.validity_days = 'Validity days must be an integer between 1 and 3650';
  }

  if (!data.redemption_instructions || data.redemption_instructions.trim().length === 0) {
    errors.redemption_instructions = 'Redemption instructions are required';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateLocationInput(data: {
  name?: string;
  latitude?: number;
  longitude?: number;
  radius_meters?: number;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!data.name || data.name.trim().length === 0) {
    errors.name = 'Location name is required';
  }

  if (typeof data.latitude !== 'number' || data.latitude < -90 || data.latitude > 90) {
    errors.latitude = 'Latitude must be between -90 and 90';
  }

  if (typeof data.longitude !== 'number' || data.longitude < -180 || data.longitude > 180) {
    errors.longitude = 'Longitude must be between -180 and 180';
  }

  if (typeof data.radius_meters !== 'number' || data.radius_meters <= 0) {
    errors.radius_meters = 'Radius must be a positive number of meters';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Extracts a valid 11-character YouTube video ID from a URL or raw ID string.
 */
export function extractYouTubeVideoId(input?: string | null): string | null {
  if (!input || typeof input !== 'string') return null;
  const trimmed = input.trim();
  if (!trimmed) return null;

  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase();
    if (host === 'youtu.be' || host.endsWith('.youtu.be')) {
      const id = url.pathname.replace(/^\//, '').split('/')[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (host.includes('youtube.com') || host.includes('youtube-nocookie.com')) {
      const vParam = url.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;

      const parts = url.pathname.split('/').filter(Boolean);
      if ((parts[0] === 'embed' || parts[0] === 'shorts' || parts[0] === 'live') && parts[1]) {
        return /^[a-zA-Z0-9_-]{11}$/.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export function validateOptionalUrl(urlStr?: string | null): boolean {
  if (!urlStr || !urlStr.trim()) return true;
  try {
    const parsed = new URL(urlStr.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function validateContactNumber(phone?: string): boolean {
  if (!phone) return false;
  const digits = phone.replace(/[\s\-().+]/g, '');
  return /^\d{7,15}$/.test(digits);
}

export function validatePartnerApplicationInput(data: {
  business_name?: string;
  business_category?: string;
  owner_representative?: string;
  email?: string;
  contact_number?: string;
  business_address?: string;
  region_id?: string;
  province_id?: string;
  city_id?: string;
  region_name?: string;
  province_name?: string;
  city_name?: string;
  business_description?: string;
  social_url?: string | null;
  website_url?: string | null;
}): ValidationResult {
  const errors: Record<string, string> = {};

  if (!data.business_name || data.business_name.trim().length < 2) {
    errors.business_name = 'Business name is required (at least 2 characters)';
  } else if (data.business_name.trim().length > 160) {
    errors.business_name = 'Business name cannot exceed 160 characters';
  }

  if (!data.business_category || data.business_category.trim().length === 0) {
    errors.business_category = 'Business category is required';
  }

  if (!data.owner_representative || data.owner_representative.trim().length < 2) {
    errors.owner_representative = 'Owner or representative name is required';
  }

  if (!data.email || !validateEmail(data.email.trim())) {
    errors.email = 'Please provide a valid email address';
  }

  if (!validateContactNumber(data.contact_number)) {
    errors.contact_number = 'Please provide a valid contact number (7-15 digits)';
  }

  if (!data.business_address || data.business_address.trim().length < 5) {
    errors.business_address = 'Business address is required';
  }

  if ((!data.region_id || data.region_id.trim().length === 0) && (!data.region_name || data.region_name.trim().length < 2)) {
    errors.region_id = 'Region is required';
  }

  if ((!data.province_id || data.province_id.trim().length === 0) && (!data.province_name || data.province_name.trim().length < 2)) {
    errors.province_id = 'Province is required';
  }

  if ((!data.city_id || data.city_id.trim().length === 0) && (!data.city_name || data.city_name.trim().length < 2)) {
    errors.city_id = 'City / Municipality is required';
  }

  if (!data.business_description || data.business_description.trim().length < 15) {
    errors.business_description = 'Please describe your business in at least 15 characters';
  } else if (data.business_description.trim().length > 2000) {
    errors.business_description = 'Business description cannot exceed 2000 characters';
  }

  if (data.social_url && !validateOptionalUrl(data.social_url)) {
    errors.social_url = 'Please enter a valid Facebook/Instagram URL starting with https://';
  }

  if (data.website_url && !validateOptionalUrl(data.website_url)) {
    errors.website_url = 'Please enter a valid website URL starting with https://';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateCategoryInput(data: {
  name?: string;
  description?: string;
  sort_order?: number;
}): ValidationResult {
  const errors: Record<string, string> = {};
  if (!data.name || data.name.trim().length < 2) {
    errors.name = 'Category name is required (at least 2 characters)';
  }
  if (data.sort_order !== undefined && (!Number.isInteger(data.sort_order) || data.sort_order < 0)) {
    errors.sort_order = 'Sort order must be a non-negative integer';
  }
  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
