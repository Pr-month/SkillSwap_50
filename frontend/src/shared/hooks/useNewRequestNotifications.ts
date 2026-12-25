import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { useDispatch, useSelector } from '@/services/store/store';
import { incomingRequestReceived } from '@/services/slices/exchangeSlice';
import { userSliceSelectors } from '@/services/slices/authSlice';
import { useAuth } from '@/features/auth/context/AuthContext';
import { getCookie } from '@/shared/utils/cookies';

type NewRequestPayload = {
  requestId: number;
  senderId: number;
  senderName: string | null;
  message: string;
};

export function useNewRequestNotifications() {
  const dispatch = useDispatch();
  const reduxUser = useSelector(userSliceSelectors.selectUser);
  const { user } = useAuth();
  const currentUserId = reduxUser?._id || user?.id;

  useEffect(() => {
    const token = getCookie('accessToken');
    if (!token) return;

    const socket = io(import.meta.env.VITE_WS_URL || 'http://localhost:3000', {
      query: { token },
    });

    const onNewRequest = (payload: NewRequestPayload) => {
      dispatch(
        incomingRequestReceived({
          ...payload,
          currentUserId,
        }),
      );
    };

    socket.on('notificateNewRequest', onNewRequest);

    return () => {
      socket.off('notificateNewRequest', onNewRequest);
      socket.disconnect();
    };
  }, [dispatch, currentUserId]);
}
