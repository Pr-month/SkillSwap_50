import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { useDispatch, useSelector } from '@/services/store/store';
import { requestRejected } from '@/services/slices/exchangeSlice';
import { userSliceSelectors } from '@/services/slices/authSlice';
import { getCookie } from '@/shared/utils/cookies';

function readAuthUserId(): string | undefined {
  try {
    const saved = localStorage.getItem('auth');
    if (!saved) return undefined;
    const userId = JSON.parse(saved)?.user?.id;
    return typeof userId === 'string' || typeof userId === 'number' ? String(userId) : undefined;
  } catch {
    return undefined;
  }
}

type RejectedRequestPayload = {
  requestId: number;
  message: string;
  offeredSkillTitle: string;
  requestedSkillTitle: string;
};

export function useRejectedRequestNotifications() {
  const dispatch = useDispatch();
  const reduxUser = useSelector(userSliceSelectors.selectUser);
  const currentUserId = reduxUser?._id || readAuthUserId();

  useEffect(() => {
    const token = getCookie('accessToken');
    if (!token) return;

    const socket = io(import.meta.env.VITE_WS_URL || 'http://localhost:3000', {
      query: { token },
    });

    const onRejected = (payload: RejectedRequestPayload) => {
      dispatch(
        requestRejected({
          ...payload,
          currentUserId,
        }),
      );
    };

    socket.on('notificateRequestRejected', onRejected);

    return () => {
      socket.off('notificateRequestRejected', onRejected);
      socket.disconnect();
    };
  }, [dispatch, currentUserId]);
}
