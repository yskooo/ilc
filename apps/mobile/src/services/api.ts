import { Platform } from 'react-native';

// Use configured URL or environment-appropriate local host
// For Android emulator, 10.0.2.2 maps to the host machine's localhost
const DEFAULT_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:3000/api' : 'http://localhost:3000/api';

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || (__DEV__ ? DEFAULT_URL : 'https://ilc-admin.pages.dev/api');

class ApiClient {
  onExpired?:()=>void;
  private token: string | null = null;

  setToken(token: string | null) {
    this.token = token;
  }

  getToken(): string | null {
    return this.token;
  }

  async fetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const session=this.token;
    const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      ...(options.headers as Record<string, string>),
    };

    const gatewayKey = process.env.EXPO_PUBLIC_ILC_ANON;
    if (gatewayKey && API_BASE_URL === 'https://dcbzmaavsbevytffodhk.supabase.co/functions/v1/ilc') {
      headers.Authorization = 'Bearer ' + gatewayKey;
      if (this.token) headers['x-ilc-session'] = 'Bearer ' + this.token;
    } else if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      const data = await response.json();

      if(response.status===401 && session && session===this.token && !endpoint.startsWith('/auth/')){
        this.token=null;
        this.onExpired?.();
      }
      if (!response.ok) {
        throw new Error(data.error || `Request failed with status ${response.status}`);
      }

      return data as T;
    } catch (err: any) {
      // In mobile, log and rethrow with clear diagnostic
      console.warn(`[ILC API] Request error on ${url}:`, err.message);
      throw err;
    }
  }
}

export const api = new ApiClient();
