import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import SkillCard from '@/widgets/skillCard/skillCard';
import SameOffers from '@/widgets/sameOffers/sameOffers';
import UserInfo from '@/widgets/userInfo/userInfo';
import { usersData } from '@/shared/mocks/usersData';
import styles from './skillPage.module.css';
import { LoginRequiredModal } from '@/features/loginRequiredModal/loginRequiredModal';
import { AlreadyProposedModal } from '@/features/alreadyProposedModal/alreadyProposedModal';
import { getSkillByIdApi, getUserByIdApi } from '@/api/skillSwapApi';
import type { TPublicUser, TSkillDetails } from '@/api/skillSwapApi';
import { toAuthorUser, toTeachableSkill } from './skillPage.utils';

const SkillPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [modalState, setModalState] = useState<'none' | 'login' | 'alreadyProposed'>('none');
  const [skill, setSkill] = useState<TSkillDetails | null>(null);
  const [author, setAuthor] = useState<TPublicUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) {
      setSkill(null);
      setAuthor(null);
      setIsLoading(false);
      return;
    }

    localStorage.setItem('lastViewedSkillId', id);
    let cancelled = false;

    setIsLoading(true);
    setError('');
    setSkill(null);
    setAuthor(null);

    const loadSkillAndAuthor = async () => {
      try {
        const loadedSkill = await getSkillByIdApi(id);
        if (cancelled) return;
        setSkill(loadedSkill);

        const loadedAuthor = await getUserByIdApi(loadedSkill.authorId);
        if (cancelled) return;
        setAuthor(loadedAuthor);
      } catch (loadError) {
        if (cancelled) return;
        setSkill(null);
        setAuthor(null);
        setError(
          loadError instanceof Error && loadError.message
            ? loadError.message
            : 'Не удалось загрузить навык',
        );
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    void loadSkillAndAuthor();

    return () => {
      cancelled = true;
    };
  }, [id]);

  const isAuthenticated = true;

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

  const authorUser = useMemo(
    () => (author && skill ? toAuthorUser(author, skill) : null),
    [author, skill],
  );

  if (!id) {
    return <div className={styles.error}>Неверный ID</div>;
  }
  if (isLoading) {
    return <div className={styles.error}>Загрузка навыка...</div>;
  }
  if (!skill || !authorUser) {
    return <div className={styles.error}>{error || 'Навык не найден'}</div>;
  }

  const teachableSkill = toTeachableSkill(skill);

  return (
    <>
      <div className={styles.skillPage}>
        <div className={styles.userOffer}>
          <UserInfo user={authorUser} />
          <SkillCard
            skill={teachableSkill}
            ownerId={String(skill.authorId)}
            ownerName={authorUser.name}
            onExchangeClick={handleExchangeProposal}
          />
        </div>
        <SameOffers currentUser={authorUser} users={usersData} />
      </div>

      {modalState !== 'none' && renderModal()}
    </>
  );
};

export default SkillPage;
