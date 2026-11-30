import { NavLink } from 'react-router-dom';
import { useUnreadNotifications } from './notifications.queries';
import './notifications.css';

export function NotificationInboxLink() {
  const { data: count } = useUnreadNotifications();

  return (
    <NavLink
      to="/notifications"
      className="notification-inbox-link"
      aria-label={count === undefined ? '알림함' : `알림함, 읽지 않은 알림 ${count}개`}
    >
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12a2 2 0 0 0 4 0" />
      </svg>
      {count > 0 && (
        <span className="notification-inbox-link__badge" aria-hidden="true">{count > 99 ? '99+' : count}</span>
      )}
    </NavLink>
  );
}
