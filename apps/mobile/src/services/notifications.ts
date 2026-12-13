// Browsers use the in-app inbox. Metro selects notifications.native on iOS and Android.
export async function preference(action:'enable'|'disable'|'status'):Promise<boolean> {
  return false;
}
export function listenForAlerts(open:(id:string)=>void) {
  return () => {};
}
