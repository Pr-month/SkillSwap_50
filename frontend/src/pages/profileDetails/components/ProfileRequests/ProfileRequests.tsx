import { useDispatch } from '@/services/store/store';
import { updateRequestStatus } from '@/services/slices/exchangeSlice';
import {
  acceptRequestApi,
  getIncomingRequestsApi,
  IncomingRequest,
  rejectRequestApi,
} from '@/api/skillSwapApi';
import { Button } from '@/shared/ui/button/button';
import { useNavigate } from 'react-router-dom';
import styles from './ProfileRequests.module.css';
import { getErrorMessage } from '@/shared/utils/errorMessage';
import { useCallback, useEffect, useState } from 'react';

const FALLBACK_USER_NAME = 'Пользователь';
const FALLBACK_SKILL_TITLE = 'Навык не указан';

export function ProfileRequests() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [requests, setRequests] = useState<IncomingRequest[]>([]);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadIncoming = useCallback(async () => {
    const incoming = await getIncomingRequestsApi();
    setRequests(incoming);
  }, []);

  useEffect(() => {
    setIsLoading(true);
    loadIncoming()
      .catch(err => {
        setError(getErrorMessage(err, 'Не удалось загрузить входящие заявки'));
      })
      .finally(() => setIsLoading(false));
  }, [loadIncoming]);

  const acceptRequest = async (id: number) => {
    try {
      setBusyId(id);
      setError('');
      await acceptRequestApi(id);
      dispatch(updateRequestStatus({ id, status: 'accepted' }));
      setRequests(current => current.filter(request => request.id !== id));
      await loadIncoming();
    } catch (err) {
      setError(getErrorMessage(err, 'Не удалось принять заявку'));
    } finally {
      setBusyId(null);
    }
  };

  const rejectRequest = async (id: number) => {
    try {
      setBusyId(id);
      setError('');
      await rejectRequestApi(id);
      dispatch(updateRequestStatus({ id, status: 'rejected' }));
      setRequests(current => current.filter(request => request.id !== id));
      await loadIncoming();
    } catch (err) {
      setError(getErrorMessage(err, 'Не удалось отклонить заявку'));
    } finally {
      setBusyId(null);
    }
  };

  if (isLoading) {
    return (
      <p className={styles.emptyText} role="status">
        Загрузка заявок...
      </p>
    );
  }

  if (requests.length === 0) {
    return (
      <div className={styles.emptyContainer}>
        <p className={styles.emptyText}>К сожалению, на данный момент, заявок на обмен нет</p>
        {error && (
          <p className={styles.errorText} role="alert">
            {error}
          </p>
        )}
        <Button type="primary" onClick={() => navigate('/')}>
          На главную
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {error && (
        <p className={styles.errorText} role="alert">
          {error}
        </p>
      )}
      <ul className={styles.list}>
        {requests.map(request => (
          <li key={request.id} className={styles.requestCard}>
            <h3 className={styles.senderName}>{request.sender?.name || FALLBACK_USER_NAME}</h3>
            <dl className={styles.skills}>
              <div className={styles.skillRow}>
                <dt className={styles.skillLabel}>Предлагает</dt>
                <dd className={styles.skillTitle}>
                  {request.offeredSkill?.title || FALLBACK_SKILL_TITLE}
                </dd>
              </div>
              <div className={styles.skillRow}>
                <dt className={styles.skillLabel}>Хочет научиться</dt>
                <dd className={styles.skillTitle}>
                  {request.requestedSkill?.title || FALLBACK_SKILL_TITLE}
                </dd>
              </div>
            </dl>
            {request.status === 'pending' && (
              <div className={styles.actions}>
                <Button
                  type="primary"
                  disabled={busyId !== null}
                  onClick={() => acceptRequest(request.id)}
                >
                  Принять
                </Button>
                <Button
                  type="secondary"
                  disabled={busyId !== null}
                  onClick={() => rejectRequest(request.id)}
                >
                  Отклонить
                </Button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
