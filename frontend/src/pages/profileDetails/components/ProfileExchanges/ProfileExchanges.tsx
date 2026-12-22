import { useSelector } from '@/services/store/store';
import { selectExchageRequests } from '@/services/selectors/exchangeSelectors';
import { UserCard } from '@/widgets/userCard/userCard';
import { usersData } from '@/shared/mocks/usersData';
import { Button } from '@/shared/ui/button/button';
import { useNavigate } from 'react-router-dom';
import styles from './ProfileExchanges.module.css';
import { useAuth } from '@/features/auth/context/AuthContext';

export function ProfileExchanges() {
  const { user } = useAuth();
  const allRequests = useSelector(selectExchageRequests);
  const requests = allRequests.filter(
    request =>
      request.fromUserId === user?.id ||
      (request.type === 'outgoing' && request.status === 'accepted'),
  );
  const navigate = useNavigate();

  if (requests.length === 0) {
    return (
      <div className={styles.emptyContainer}>
        <p className={styles.emptyText}>К сожалению, на данный момент, предложенных обменов нет</p>
        <Button type="primary" onClick={() => navigate('/')}>
          На главную
        </Button>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {requests.map(request => {
        const receiver = usersData.find(u => u._id === request.toUserId);
        if (!receiver) {
          return (
            <div key={request.id} className={styles.emptyContainer}>
              <p className={styles.emptyText}>
                {request.message || `Заявка на «${request.toUserName || 'навык'}» принята`}
              </p>
            </div>
          );
        }

        return <UserCard key={request.id} {...receiver} showDetails={true} />;
      })}
    </div>
  );
}
