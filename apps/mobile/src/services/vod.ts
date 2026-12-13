import { api } from './api';
import {
  Video,
  VideoCategory,
  LocationHierarchyResponse,
  PartnerApplicationStatus,
} from '@ilc/shared';

export interface VodResponse {
  success: boolean;
  videos: Video[];
  categories: VideoCategory[];
}

export const vodService = {
  async fetchVideos(options?: {
    category?: string;
    search?: string;
    regionId?: string;
    provinceId?: string;
    cityId?: string;
  }): Promise<{ videos: Video[]; categories: VideoCategory[] }> {
    const params = new URLSearchParams();
    if (options?.category && options.category !== 'All') {
      params.append('category', options.category);
    }
    if (options?.search) params.append('search', options.search);
    if (options?.regionId) params.append('region_id', options.regionId);
    if (options?.provinceId) params.append('province_id', options.provinceId);
    if (options?.cityId) params.append('city_id', options.cityId);

    const query = params.toString() ? `?${params.toString()}` : '';
    const res = await api.fetch<VodResponse>(`/videos${query}`);
    return {
      videos: res.videos || [],
      categories: res.categories ?? [],
    };
  },

  async fetchVideoById(id: string): Promise<Video> {
    const res = await api.fetch<{ success: boolean; video: Video }>(`/videos/${id}`);
    return res.video;
  },

  async fetchLocations(): Promise<LocationHierarchyResponse> {
    const { regions, provinces, cities } = await api.fetch<LocationHierarchyResponse>('/locations');
    return { regions, provinces, cities };
  },

  async submitPartnerApplication(payload: {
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
  }): Promise<{
    success: boolean;
    application: { id: string; business_name: string; status: PartnerApplicationStatus; created_at: string };
  }> {
    return api.fetch('/partner-applications', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
