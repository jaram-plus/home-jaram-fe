import { create } from 'zustand';
import { persist } from 'zustand/middleware';

/**
 * Auth state — single source of truth for the JWT access token and the
 * signed-in user. Persisted to localStorage so a reload keeps the session.
 *
 * The token is read by the axios request interceptor (shared/api/client.js)
 * to set the `Authorization: Bearer` header, and cleared by the response
 * interceptor on a 401 (expired/invalid token).
 *
 *   const token = useAuthStore.getState().accessToken;        // outside React
 *   const user  = useAuthStore((s) => s.user);                // inside React
 */
export const useAuthStore = create(
  persist(
    (set) => ({
      accessToken: null,
      user: null,
      isAuthenticated: false,
      // 인증 세션이 바뀌면 이전 세션의 알림 캐시를 다시 사용하지 않습니다.
      sessionVersion: 0,
      setAuth: (accessToken, user = null) =>
        set((state) => ({
          accessToken,
          user,
          isAuthenticated: Boolean(accessToken),
          sessionVersion: state.sessionVersion + 1,
        })),
      // 토큰은 그대로 두고 user 만 갈아 끼운다 (features/profile/SessionSync).
      // 저장된 user 는 로그인 시점의 사진이라, 권한이 바뀌면 낡는다.
      setUser: (user) => set({ user }),
      clear: () => set((state) => ({
        accessToken: null,
        user: null,
        isAuthenticated: false,
        sessionVersion: state.sessionVersion + 1,
      })),
    }),
    {
      name: 'jaram-auth',
      partialize: (s) => ({ accessToken: s.accessToken, user: s.user }),
      onRehydrateStorage: () => (state) => {
        if (state) state.isAuthenticated = Boolean(state.accessToken);
      },
    },
  ),
);
