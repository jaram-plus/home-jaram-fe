import { API_BASE_URL, client } from '@/shared/api/client';
import { useAuthStore } from '@/shared/auth/auth.store';

export const pushStorageKey = `jaram-web-push:${API_BASE_URL}`;

const pushApi = '/api/notifications/push';
let registrationPromise;

export function supportsPush() {
  return window.isSecureContext && 'serviceWorker' in navigator
    && 'PushManager' in window && 'Notification' in window;
}

export function getPushBinding() {
  const raw = localStorage.getItem(pushStorageKey);
  if (!raw) return null;

  try {
    const binding = JSON.parse(raw);
    return typeof binding?.id === 'string' && typeof binding?.memberId === 'string'
      && typeof binding?.endpoint === 'string' ? binding : null;
  } catch {
    return null;
  }
}

export async function getPushRegistration() {
  registrationPromise ??= navigator.serviceWorker.register('/notification-worker.js').then(async (registration) => {
    if (registration.active) return registration;

    let timeout;
    try {
      return await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Service worker timeout')), 5000); }),
      ]);
    } finally {
      clearTimeout(timeout);
    }
  }).catch((error) => {
    registrationPromise = undefined;
    throw error;
  });
  return registrationPromise;
}

export async function fetchPushKey(signal) {
  const { data } = await client.get(`${pushApi}/public-key`, { signal });
  const base64 = data.publicKey.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

function verifySession(sessionVersion) {
  const session = useAuthStore.getState();
  if (!session.isAuthenticated || session.sessionVersion !== sessionVersion) {
    throw new Error('The authenticated session changed');
  }
}

async function registerSubscription(subscription, memberId, sessionVersion) {
  verifySession(sessionVersion);
  const { data } = await client.post(`${pushApi}/subscriptions`, subscription.toJSON());
  const binding = { id: data.id, memberId, endpoint: subscription.endpoint };
  localStorage.setItem(pushStorageKey, JSON.stringify(binding));
  return binding;
}

export async function enablePush(registration, subscription, applicationServerKey, memberId, sessionVersion) {
  verifySession(sessionVersion);
  const binding = getPushBinding();
  if (subscription && binding?.endpoint === subscription.endpoint && binding.memberId !== memberId) {
    throw new Error('Subscription belongs to another account');
  }

  const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (permission !== 'granted') return permission;

  verifySession(sessionVersion);
  const current = subscription ?? await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey,
  });
  await registerSubscription(current, memberId, sessionVersion);
  return 'granted';
}

export async function disablePush(registration, memberId, sessionVersion) {
  verifySession(sessionVersion);
  const subscription = await registration.pushManager.getSubscription();
  let binding = getPushBinding();
  if (subscription && binding?.endpoint === subscription.endpoint && binding.memberId !== memberId) {
    throw new Error('Subscription belongs to another account');
  }
  if (subscription && (binding?.memberId !== memberId || binding.endpoint !== subscription.endpoint)) {
    binding = await registerSubscription(subscription, memberId, sessionVersion);
  }
  if (binding?.memberId === memberId) {
    verifySession(sessionVersion);
    await client.delete(`${pushApi}/subscriptions/${binding.id}`);
    if (getPushBinding()?.id === binding.id) localStorage.removeItem(pushStorageKey);
  }
  if (subscription) await subscription.unsubscribe();
}
