import { useDispatch } from '@/services/store/store';
import { updateRequestStatus } from '@/services/slices/exchangeSlice';
import { acceptRequestApi, getIncomingRequestsApi, IncomingRequest } from '@/api/skillSwapApi';
import { Button } from '@/shared/ui/button/button';
import { useNavigate } from 'react-router-dom';
import styles from './ProfileRequests.module.css';
import { useAuth } from '@/features/auth/context/AuthContext';
import { useCallback, useEffect, useState } from 'react';

export function ProfileRequests() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [requests, setRequests] = useState<IncomingRequest[]>([]);
  const [acceptingId, setAcceptingId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadIncoming = useCallback(async () => {
    const incoming = await getIncomingRequestsApi();
    setRequests(incoming);
  }, []);

  useEffect(() => {
    if (!user) {
      navigate('/login');
      return;
    }

    setIsLoading(true);
    loadIncoming()
      .catch(err => {
        setError(err instanceof Error ? err.message : 'Не удалось загрузить входящие заявки');
      })
      .finally(() => setIsLoading(false));
  }, [user, navigate, loadIncoming]);

  const acceptRequest = async (id: number) => {
    try {
      setAcceptingId(id);
      setError('');
      await acceptRequestApi(id);
      dispatch(updateRequestStatus({ id, status: 'accepted' }));
      setRequests(current => current.filter(request => request.id !== id));
      await loadIncoming();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось принять заявку');
    } finally {
      setAcceptingId(null);
    }
  };

  if (isLoading) {
    return <p className={styles.emptyText}>Загрузка заявок...</p>;
  }

  if (requests.length === 0) {
    return (
      <div className={styles.emptyContainer}>
        <p className={styles.emptyText}>К сожалению, на данный момент, заявок на обмен нет</p>
        {error && <div className={styles.emptyText}>{error}</div>}
        <Button type="primary" onClick={() => navigate('/')}>
          На главную
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {error && <div className={styles.emptyText}>{error}</div>}
      {requests.map(request => (
        <div key={request.id} className={styles.container}>
          <p className={styles.emptyText}>
            {request.sender?.name || 'Пользователь'} предлагает обмен
            {request.offeredSkill?.title ? `: ${request.offeredSkill.title}` : ''}
            {request.requestedSkill?.title ? ` на ${request.requestedSkill.title}` : ''}
          </p>
          {request.status === 'pending' && (
            <Button
              type="primary"
              disabled={acceptingId === request.id}
              onClick={() => acceptRequest(request.id)}
            >
              {acceptingId === request.id ? 'Принимаем...' : 'Принять'}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
