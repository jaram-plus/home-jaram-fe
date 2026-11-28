import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/design-system';
import { useAuthStore } from '@/shared/auth/auth.store';
import {
  disablePush,
  enablePush,
  fetchPushKey,
  getPushBinding,
  getPushRegistration,
  pushStorageKey,
  supportsPush,
} from './push-subscription';

export function NotificationPushSettings() {
  const memberId = useAuthStore((state) => state.user?.id);
  const sessionVersion = useAuthStore((state) => state.sessionVersion);
  const supported = supportsPush();
  const [registration, setRegistration] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [binding, setBinding] = useState(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const changing = useRef(false);

  const publicKey = useQuery({
    queryKey: ['notifications-push-key', sessionVersion],
    queryFn: ({ signal }) => fetchPushKey(signal),
    enabled: supported && Boolean(memberId),
    retry: false,
  });

  const inspect = useCallback(async () => {
    const worker = await getPushRegistration();
    const current = await worker.pushManager.getSubscription();
    return { worker, current, saved: getPushBinding() };
  }, []);

  useEffect(() => {
    if (!supported) return;
    let active = true;
    const sync = async () => {
      try {
        const { worker, current, saved } = await inspect();
        if (!active || changing.current) return;
        setRegistration(worker);
        setSubscription(current);
        setBinding(saved);
      } catch {
        if (active) setError('브라우저 푸시 설정을 불러오지 못했습니다.');
      }
    };
    const onStorage = (event) => { if (event.key === pushStorageKey) void sync(); };
    void sync();
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', sync);
    return () => {
      active = false;
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', sync);
    };
  }, [supported, inspect]);

  const matchingBinding = subscription && binding?.endpoint === subscription.endpoint;
  const foreign = matchingBinding && binding.memberId !== memberId;
  const enabled = matchingBinding && binding.memberId === memberId && Notification.permission === 'granted';
  const canDisable = Boolean(subscription || binding?.memberId === memberId) && !foreign;

  async function change(enable) {
    if (!registration || !memberId || changing.current) return;
    changing.current = true;
    setPending(true);
    setError('');
    setNotice('');
    try {
      if (enable) {
        const permission = await enablePush(registration, subscription, publicKey.data, memberId, sessionVersion);
        if (permission === 'denied') setError('브라우저의 사이트 설정에서 알림 권한을 허용해 주세요.');
        else if (permission === 'default') setNotice('알림 권한 요청을 닫았습니다.');
        else setNotice('이 브라우저의 웹 푸시를 켰습니다.');
      } else {
        await disablePush(registration, memberId, sessionVersion);
        setNotice('이 브라우저의 웹 푸시를 껐습니다.');
      }
    } catch (error) {
      if (error.response?.status === 409) {
        setError('이 브라우저에 등록된 다른 계정에서 웹 푸시를 먼저 꺼 주세요.');
      } else {
        setError(enable ? '웹 푸시를 켜지 못했습니다. 다시 시도해 주세요.'
          : '웹 푸시 해제를 완료하지 못했습니다. 다시 시도해 주세요.');
      }
    } finally {
      try {
        const { current, saved } = await inspect();
        setSubscription(current);
        setBinding(saved);
      } catch {
        setError('브라우저 푸시 상태를 확인하지 못했습니다.');
      }
      changing.current = false;
      setPending(false);
    }
  }

  return (
    <section className="notification-push" aria-label="브라우저 푸시 설정">
      <p>{!supported ? '이 환경에서는 웹 푸시를 사용할 수 없습니다.'
        : foreign ? '다른 계정에서 이 브라우저의 웹 푸시를 사용 중입니다.'
          : enabled ? '이 브라우저의 웹 푸시가 켜져 있습니다.'
            : publicKey.isError ? '웹 푸시 서버 설정을 사용할 수 없습니다.'
              : '이 브라우저의 웹 푸시가 꺼져 있습니다.'}</p>
      <div className="notification-push__actions">
        {supported && !enabled && !foreign && (
          <Button size="sm" variant="secondary" onClick={() => change(true)}
            disabled={!registration || !publicKey.data || pending || !memberId}>
            웹 푸시 켜기
          </Button>
        )}
        {supported && canDisable && (
          <Button size="sm" variant="secondary" onClick={() => change(false)}
            disabled={!registration || pending || !memberId}>
            웹 푸시 끄기
          </Button>
        )}
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
