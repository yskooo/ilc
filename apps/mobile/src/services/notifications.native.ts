import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { expo } from '../../app.json';
import { api } from './api';

Notifications.setNotificationHandler({
  handleNotification:async()=>({shouldShowAlert:true,shouldPlaySound:true,shouldSetBadge:false}),
});

export async function preference(action:'enable'|'disable'|'status') {
  if (action==='enable' && Platform.OS==='android') {
    await Notifications.setNotificationChannelAsync('announcements',{
      name:'Island announcements', importance:Notifications.AndroidImportance.DEFAULT,
    });
  }
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && action==='enable') permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) {
    if (action==='status') return false;
    throw new Error('Allow notifications in your device settings first.');
  }
  const {data:token} = await Notifications.getExpoPushTokenAsync({projectId:expo.extra.eas.projectId});
  const result = await api.fetch<{enabled:boolean}>('/announcements',{
    method:'POST', body:JSON.stringify({token,action}),
  });
  return result.enabled;
}

export function listenForAlerts(open:(id:string)=>void) {
  let active=true;
  const tapped=(response:Notifications.NotificationResponse|null)=>{
    const id=response?.notification.request.content.data.announcement;
    if (active && typeof id==='string') open(id);
  };
  const sub=Notifications.addNotificationResponseReceivedListener(tapped);
  void Notifications.getLastNotificationResponseAsync().then(tapped).catch(()=>{});
  return ()=>{active=false;sub.remove();};
}
