import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL } from '@/shared/api/client';
import { useAuthStore } from '@/shared/auth/auth.store';

async function readChanges(body, refresh) {
  const reader = body.pipeThrough(new TextDecoderStream()).getReader();
  let pending = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return;
      pending += value;
      const frames = pending.split(/\r?\n\r?\n/);
      pending = frames.pop();
      if (frames.some((frame) => /^event: *notifications\.changed\r?$/m.test(frame))) refresh();
    }
  } finally {
    reader.releaseLock();
  }
}

export function NotificationStream() {
  const token = useAuthStore((state) => state.accessToken);
  const session = useAuthStore((state) => state.sessionVersion);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer;
    let delay = 1000;
    const refresh = async () => {
      if (signal.aborted) return;
      const filter = { queryKey: ['notifications', session] };
      await queryClient.cancelQueries(filter);
      if (!signal.aborted) await queryClient.invalidateQueries(filter);
    };

    async function connect() {
      try {
        const response = await fetch(API_BASE_URL.replace(/\/$/, '') + '/api/notifications/stream', {
          headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' },
          cache: 'no-store',
          signal,
        });
        if (response.status === 401) {
          if (!signal.aborted && useAuthStore.getState().sessionVersion === session) useAuthStore.getState().clear();
          return;
        }
        if (response.ok && response.headers.get('content-type')?.startsWith('text/event-stream')) {
          delay = 1000;
          refresh();
          await readChanges(response.body, refresh);
        }
      } catch {
        // 네트워크가 복구되면 재연결 후 알림함을 다시 조회합니다.
      }
      if (!signal.aborted) {
        timer = setTimeout(connect, delay);
        delay = Math.min(delay * 2, 30000);
      }
    }
    connect();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [token, session, queryClient]);
  return null;
}
