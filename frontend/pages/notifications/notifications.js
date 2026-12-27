export function notificationList(state){return `<div class="notification-list">${state.notifications.map(n=>`<div class="setting"><strong>${n.text}</strong></div>`).join('')}</div>`}
