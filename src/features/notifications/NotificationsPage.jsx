import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Button, Card } from '@/design-system';
import { useAuthStore } from '@/shared/auth/auth.store';
import { Header } from '@/shared/ui/Header';
import { useMarkNotificationRead, useNotificationPage } from './notifications.queries';
import { NotificationPushSettings } from './NotificationPushSettings';
import './notifications.css';

const dateFormat = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' });

export default function NotificationsPage() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const sessionVersion = useAuthStore((state) => state.sessionVersion);

  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <NotificationInbox key={sessionVersion} />;
}

function NotificationInbox() {
  const navigate = useNavigate();
  const [page, setPage] = useState(0);
  const notifications = useNotificationPage(page);
  const markRead = useMarkNotificationRead();
  const data = notifications.data;
  const hasNext = data && (page + 1) * data.size < data.totalElements;

  async function openNotification(event, item) {
    if (item.readAt !== null || event.defaultPrevented) return;

    if (event.button === 1 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      markRead.mutate(item.id);
      return;
    }

    event.preventDefault();
    if (markRead.isPending) return;

    const origin = window.location.href;
    const { sessionVersion } = useAuthStore.getState();
    try {
      await markRead.mutateAsync(item.id);
    } catch {
      return; // Keep the inbox open so the user can retry.
    }
    if (window.location.href === origin && useAuthStore.getState().sessionVersion === sessionVersion) {
      navigate(item.targetPath);
    }
  }

  return (
    <>
      <Header />
      <main className="notification-inbox">
        <h1>알림함</h1>
        <NotificationPushSettings />
        {notifications.isPending && <p role="status">알림을 불러오는 중입니다.</p>}
        {notifications.isError && (
          <div role="alert">
            <p>알림을 불러오지 못했습니다.</p>
            <Button size="sm" variant="secondary" onClick={() => notifications.refetch()}>다시 시도</Button>
          </div>
        )}
        {data?.items.length === 0 && <p>표시할 알림이 없습니다.</p>}
        {data?.items.length > 0 && (
          <ul className="notification-inbox__list">
            {data.items.map((item) => (
              <li key={item.id}>
                {item.signupApproved ? (
                  <NotificationCard item={item}>
                    {item.readAt === null && (
                      <button
                        type="button"
                        className="notification-inbox__read-action"
                        aria-label={`${item.title}, 승인 완료 알림 읽기`}
                        aria-disabled={markRead.isPending}
                        onClick={() => { if (!markRead.isPending) markRead.mutate(item.id); }}
                      />
                    )}
                  </NotificationCard>
                ) : (
                  <Link
                    className="notification-inbox__link"
                    to={item.targetPath}
                    onClick={(event) => openNotification(event, item)}
                    onAuxClick={(event) => { if (event.button === 1) openNotification(event, item); }}
                  >
                    <NotificationCard item={item} />
                  </Link>
                )}
                {markRead.isError && markRead.variables === item.id && (
                  <p role="alert">읽음 처리에 실패했습니다. 알림을 다시 눌러 주세요.</p>
                )}
              </li>
            ))}
          </ul>
        )}
        {(page > 0 || hasNext) && (
          <nav className="notification-inbox__pagination" aria-label="알림 페이지">
            <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>
              이전
            </Button>
            <span aria-current="page">{page + 1}페이지</span>
            <Button size="sm" variant="secondary" disabled={!hasNext} onClick={() => setPage(page + 1)}>
              다음
            </Button>
          </nav>
        )}
      </main>
    </>
  );
}

function NotificationCard({ item, children }) {
  return (
    <Card className="notification-inbox__item" style={{ padding: 'var(--space-4)' }}>
      <div className="notification-inbox__meta">
        {item.readAt === null && <span className="notification-inbox__unread">읽지 않은 알림</span>}
        {item.signupApproved && <span className="notification-inbox__completed">승인 완료</span>}
        <time dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))}</time>
      </div>
      <h2>{item.title}</h2>
      <p>{item.message}</p>
      {children}
    </Card>
  );
}
