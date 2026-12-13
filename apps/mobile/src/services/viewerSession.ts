import { Platform } from 'react-native';
import { api } from './api';
import type { AuthResponse } from './auth';

const key='ilc.viewer.session';
export async function remember(token:string|null) {
  try {
    if (Platform.OS==='web') {
      if (token) localStorage.setItem(key,token);
      else localStorage.removeItem(key);
    } else {
      const store=await import('expo-secure-store');
      if (token) await store.setItemAsync(key,token);
      else await store.deleteItemAsync(key);
    }
  } catch { /* Private browsing can restrict persistence. */ }
}

export async function restoreViewer():Promise<AuthResponse|null> {
  const token=Platform.OS==='web' ? localStorage.getItem(key) : await (await import('expo-secure-store')).getItemAsync(key);
  if(!token) return null;
  const session=await api.fetch<AuthResponse & {authenticated:boolean}>('/auth/session',
    {headers:{[process.env.EXPO_PUBLIC_ILC_ANON?'x-ilc-session':'Authorization']:'Bearer '+token}});
  if(!session.authenticated || session.user?.role!=='member'){
    await remember(null);
    return null;
  }
  return {...session,token,success:true};
}
