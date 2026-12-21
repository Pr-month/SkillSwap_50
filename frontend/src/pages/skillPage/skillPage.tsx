import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import SkillCard, { TeachableSkill } from '@/widgets/skillCard/skillCard';
import SameOffers from '@/widgets/sameOffers/sameOffers';
import UserInfo from '@/widgets/userInfo/userInfo';
import { usersData } from '@/shared/mocks/usersData';
import styles from './skillPage.module.css';
import { LoginRequiredModal } from '@/features/loginRequiredModal/loginRequiredModal';
import { AlreadyProposedModal } from '@/features/alreadyProposedModal/alreadyProposedModal';
import { addSkillToFavoriteApi, getSkillByIdApi, SkillById } from '@/api/skillSwapApi';
import { useAuth } from '@/features/auth/context/AuthContext';
import { getCookie } from '@/shared/utils/cookies';

const SkillPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { isAuthenticated, user } = useAuth();
  const [modalState, setModalState] = useState<'none' | 'login' | 'alreadyProposed'>('none');
  const [skill, setSkill] = useState<SkillById | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isFavoritePending, setIsFavoritePending] = useState(false);

  useEffect(() => {
    if (!id) {
      setIsLoading(false);
      setSkill(null);
      return;
    }

    localStorage.setItem('lastViewedSkillId', id);
    let cancelled = false;
    setIsLoading(true);
    setError('');

    getSkillByIdApi(id)
      .then(data => {
        if (!cancelled) setSkill(data);
      })
      .catch(err => {
        if (!cancelled) {
          setSkill(null);
          setError(err instanceof Error ? err.message : 'Навык не найден');
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const currentUser = useMemo(() => {
    return usersData.find(item => item._id === id);
  }, [id]);

  const isLiked = Boolean(user?.id && skill?.likedByUserIds?.includes(String(user.id)));

  const handleLikeClick = useCallback(async () => {
    if (!isAuthenticated) {
      setModalState('login');
      return;
    }

    if (!id || !skill || isLiked || isFavoritePending) return;

    const token = getCookie('accessToken');
    if (!token) {
      setModalState('login');
      return;
    }

    setIsFavoritePending(true);
    try {
      const updatedSkill = await addSkillToFavoriteApi(id, token);
      setSkill(updatedSkill);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось добавить навык в избранное');
    } finally {
      setIsFavoritePending(false);
    }
  }, [id, isAuthenticated, isFavoritePending, isLiked, skill]);

  const handleExchangeProposal = useCallback(() => {
    if (!isAuthenticated) {
      setModalState('login');
    } else {
      setModalState('alreadyProposed');
    }
  }, [isAuthenticated]);

  const renderModal = () => {
    const closeModal = () => setModalState('none');
    switch (modalState) {
      case 'login':
        return <LoginRequiredModal onClose={closeModal} />;
      case 'alreadyProposed':
        return <AlreadyProposedModal onClose={closeModal} />;
      case 'none':
      default:
        return null;
    }
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [id]);

  if (!id) {
    return <div className={styles.error}>Неверный ID</div>;
  }
  if (isLoading) {
    return <div className={styles.error}>Загрузка навыка...</div>;
  }
  if (!skill) {
    return <div className={styles.error}>{error || 'Навык не найден'}</div>;
  }

  const teachableSkill: TeachableSkill = {
    customSkillId: String(skill.id),
    name: skill.name,
    category: currentUser?.canTeach?.category ?? 'Навык',
    description: skill.description ?? '',
    image: skill.skillImages ?? [],
  };

  return (
    <>
      <div className={styles.skillPage}>
        <div className={styles.userOffer}>
          {currentUser && <UserInfo user={currentUser} />}
          <SkillCard
            skill={teachableSkill}
            ownerId={String(skill.authorId)}
            ownerName={currentUser?.name}
            onExchangeClick={handleExchangeProposal}
            isLiked={isLiked}
            onLikeClick={() => {
              void handleLikeClick();
            }}
          />
        </div>
        {currentUser && <SameOffers currentUser={currentUser} users={usersData} />}
        {error && <div className={styles.error}>{error}</div>}
      </div>

      {modalState !== 'none' && renderModal()}
    </>
  );
};

export default SkillPage;
