import { useDispatch } from '@/services/store/store';
import { updateRequestStatus } from '@/services/slices/exchangeSlice';
import {
  acceptRequestApi,
  deleteRequestApi,
  getIncomingRequestsApi,
  getOutgoingRequestsApi,
  IncomingRequest,
  OutgoingRequest,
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
  const [incomingRequests, setIncomingRequests] = useState<IncomingRequest[]>([]);
  const [outgoingRequests, setOutgoingRequests] = useState<OutgoingRequest[]>([]);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadIncoming = useCallback(async () => {
    const incoming = await getIncomingRequestsApi();
    setIncomingRequests(incoming);
  }, []);

  const loadOutgoing = useCallback(async () => {
    const outgoing = await getOutgoingRequestsApi();
    setOutgoingRequests(outgoing);
  }, []);

  useEffect(() => {
    setIsLoading(true);
    Promise.allSettled([loadIncoming(), loadOutgoing()])
      .then(([incomingResult, outgoingResult]) => {
        const messages: string[] = [];

        if (incomingResult.status === 'rejected') {
          messages.push(
            getErrorMessage(incomingResult.reason, 'Не удалось загрузить входящие заявки'),
          );
        }

        if (outgoingResult.status === 'rejected') {
          messages.push(
            getErrorMessage(outgoingResult.reason, 'Не удалось загрузить исходящие заявки'),
          );
        }

        setError(messages.join(' '));
      })
      .finally(() => setIsLoading(false));
  }, [loadIncoming, loadOutgoing]);

  const acceptRequest = async (id: number) => {
    try {
      setBusyId(id);
      setError('');
      await acceptRequestApi(id);
      dispatch(updateRequestStatus({ id, status: 'accepted' }));
      setIncomingRequests(current => current.filter(request => request.id !== id));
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
      setIncomingRequests(current => current.filter(request => request.id !== id));
      await loadIncoming();
    } catch (err) {
      setError(getErrorMessage(err, 'Не удалось отклонить заявку'));
    } finally {
      setBusyId(null);
    }
  };

  const cancelRequest = async (id: number) => {
    try {
      setBusyId(id);
      setError('');
      await deleteRequestApi(id);
      setOutgoingRequests(current => current.filter(request => request.id !== id));
    } catch (err) {
      setError(getErrorMessage(err, 'Не удалось отменить заявку'));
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

  if (incomingRequests.length === 0 && outgoingRequests.length === 0) {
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
      {incomingRequests.length > 0 && (
        <section className={styles.section} aria-labelledby="incoming-requests-title">
          <h2 id="incoming-requests-title" className={styles.sectionTitle}>
            Входящие заявки
          </h2>
          <ul className={styles.list}>
            {incomingRequests.map(request => (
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
        </section>
      )}
      {outgoingRequests.length > 0 && (
        <section className={styles.section} aria-labelledby="outgoing-requests-title">
          <h2 id="outgoing-requests-title" className={styles.sectionTitle}>
            Исходящие заявки
          </h2>
          <ul className={styles.list}>
            {outgoingRequests.map(request => (
              <li key={request.id} className={styles.requestCard}>
                <h3 className={styles.senderName}>
                  {request.receiver?.name || FALLBACK_USER_NAME}
                </h3>
                <dl className={styles.skills}>
                  <div className={styles.skillRow}>
                    <dt className={styles.skillLabel}>Вы предлагаете</dt>
                    <dd className={styles.skillTitle}>
                      {request.offeredSkill?.title || FALLBACK_SKILL_TITLE}
                    </dd>
                  </div>
                  <div className={styles.skillRow}>
                    <dt className={styles.skillLabel}>Хотите научиться</dt>
                    <dd className={styles.skillTitle}>
                      {request.requestedSkill?.title || FALLBACK_SKILL_TITLE}
                    </dd>
                  </div>
                </dl>
                {request.status === 'pending' && (
                  <div className={styles.actions}>
                    <Button
                      type="secondary"
                      disabled={busyId !== null}
                      onClick={() => cancelRequest(request.id)}
                    >
                      Отменить
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
