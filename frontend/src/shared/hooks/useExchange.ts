import { useCallback } from 'react';

import { createRequestApi } from '@/api/skillSwapApi';
import { addRequest } from '@/services/slices/exchangeSlice';
import { useDispatch, useSelector } from '@/services/store/store';

export const useExchange = () => {
  const dispatch = useDispatch();
  const currentUser = useSelector(state => state.authUser.data);
  const exchangeRequests = useSelector(state => state.exchange.requests);

  // Мемоизированная функция для проверки заявок
  const hasSentRequest = useCallback(
    (toUserId: string) => {
      if (!currentUser) return false;
      return exchangeRequests.some(
        req => req.fromUserId === currentUser._id && req.toUserId === toUserId,
      );
    },
    [currentUser, exchangeRequests],
  );

  const sendExchangeRequest = useCallback(
    async (toUserId: string, offeredSkillId: string, requestedSkillId: string) => {
      if (!currentUser) {
        throw new Error('Cannot send request: user not authenticated');
      }

      const numericOfferedSkillId = Number(offeredSkillId);
      const numericRequestedSkillId = Number(requestedSkillId);

      if (
        !Number.isInteger(numericOfferedSkillId) ||
        numericOfferedSkillId <= 0 ||
        !Number.isInteger(numericRequestedSkillId) ||
        numericRequestedSkillId <= 0
      ) {
        throw new Error('Некорректный навык для обмена');
      }

      const createdRequest = await createRequestApi({
        offeredSkillId: numericOfferedSkillId,
        requestedSkillId: numericRequestedSkillId,
      });

      const newRequest = {
        id: createdRequest.id,
        fromUserId: currentUser._id,
        fromUserName: currentUser.name,
        toUserId,
        offeredSkillId: String(numericOfferedSkillId),
        requestedSkillId: String(numericRequestedSkillId),
        isRead: createdRequest.isRead ?? false,
        createdAt: createdRequest.createdAt ?? new Date().toISOString(),
      };

      dispatch(addRequest(newRequest));

      return newRequest;
    },
    [currentUser, dispatch],
  );

  return {
    sendExchangeRequest,
    hasSentRequest,
  };
};
