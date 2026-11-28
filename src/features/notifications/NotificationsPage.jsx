import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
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
  const [page, setPage] = useState(0);
  const notifications = useNotificationPage(page);
  const markRead = useMarkNotificationRead();
  const data = notifications.data;
  const hasNext = data && (page + 1) * data.size < data.totalElements;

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
                <Card className="notification-inbox__item" style={{ padding: 'var(--space-4)' }}>
                  <div>
                    <div className="notification-inbox__meta">
                      {item.readAt === null && <span className="notification-inbox__unread">미읽음</span>}
                      <time dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))}</time>
                    </div>
                    <h2><Link to={item.targetPath}>{item.title}</Link></h2>
                    <p>{item.message}</p>
                    {markRead.isError && markRead.variables === item.id && (
                      <p role="alert">읽음 처리에 실패했습니다. 다시 시도해 주세요.</p>
                    )}
                  </div>
                  {item.readAt === null && (
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={markRead.isPending}
                      aria-label={`${item.title} 읽음 처리`}
                      onClick={() => markRead.mutate(item.id)}
                    >
                      읽음 처리
                    </Button>
                  )}
                </Card>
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
