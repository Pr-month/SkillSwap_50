import { useEffect } from 'react';
import { io } from 'socket.io-client';
import { useDispatch, useSelector } from '@/services/store/store';
import { outgoingRequestAccepted } from '@/services/slices/exchangeSlice';
import { userSliceSelectors } from '@/services/slices/authSlice';
import { useAuth } from '@/features/auth/context/AuthContext';
import { getCookie } from '@/shared/utils/cookies';

type AcceptedRequestPayload = {
  requestId: number;
  message: string;
  offeredSkillTitle: string;
  requestedSkillTitle: string;
};

export function useAcceptedRequestNotifications() {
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

    const onAccepted = (payload: AcceptedRequestPayload) => {
      dispatch(
        outgoingRequestAccepted({
          ...payload,
          currentUserId,
        }),
      );
    };

    socket.on('notificateRequestAccepted', onAccepted);

    return () => {
      socket.off('notificateRequestAccepted', onAccepted);
      socket.disconnect();
    };
  }, [dispatch, currentUserId]);
}
