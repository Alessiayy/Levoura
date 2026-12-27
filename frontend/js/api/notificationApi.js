import {store} from '../state.js';export const notificationApi={list:()=>store.get().notifications,markAllRead(){store.update(s=>s.notifications.forEach(n=>n.read=true))}};
