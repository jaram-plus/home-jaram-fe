import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { client } from '@/shared/api/client';
import { useAuthStore } from '@/shared/auth/auth.store';

export function useUnreadNotifications() {
  const sessionVersion = useAuthStore((state) => state.sessionVersion);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return useQuery({
    queryKey: ['notifications', sessionVersion, 'unread-count'],
    queryFn: async ({ signal }) => {
      const { data } = await client.get('/api/notifications/unread-count', { signal });
      return data.count;
    },
    enabled: isAuthenticated,
  });
}

export function useNotificationPage(page) {
  const sessionVersion = useAuthStore((state) => state.sessionVersion);
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return useQuery({
    queryKey: ['notifications', sessionVersion, 'page', page],
    queryFn: async ({ signal }) => {
      const { data } = await client.get('/api/notifications', { params: { page }, signal });
      return data;
    },
    enabled: isAuthenticated,
  });
}

export function useMarkNotificationRead() {
  const sessionVersion = useAuthStore((state) => state.sessionVersion);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => client.patch(`/api/notifications/${id}/read`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications', sessionVersion] }),
  });
}
