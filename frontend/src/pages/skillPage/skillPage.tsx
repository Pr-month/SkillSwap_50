import { Modal } from '@/features/modal/modal';
import { Button } from '@/shared/ui/button/button';
import { RadioUI } from '@/shared/ui/radio/radio';
import { useExchange } from '@/shared/hooks/useExchange';
import { getErrorStatus } from '@/shared/utils/errorMessage';
import { useNavigate } from 'react-router-dom';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import SkillCard from '@/widgets/skillCard/skillCard';
import SameOffers from '@/widgets/sameOffers/sameOffers';
import UserInfo from '@/widgets/userInfo/userInfo';
import ErrorPage from '@/pages/ErrorPage/ErrorPage';
import styles from './skillPage.module.css';
import { LoginRequiredModal } from '@/features/loginRequiredModal/loginRequiredModal';
import { AlreadyProposedModal } from '@/features/alreadyProposedModal/alreadyProposedModal';
import {
  addSkillToFavoriteApi,
  getSimilarUsersApi,
  getSkillByIdApi,
  getUserByIdApi,
} from '@/api/skillSwapApi';
import type { TPublicUser, TSkillDetails } from '@/api/skillSwapApi';
import type { User } from '@/entities/user/model/types';
import { toAuthorUser, toSimilarUser, toTeachableSkill } from './skillPage.utils';
import { useDispatch, useSelector } from '@/services/store/store';
import { removeFavorite, setLike } from '@/services/slices/likeSlice';

const SkillPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const dispatch = useDispatch();
  const currentUserId = useSelector(state => state.authUser.data?._id);
  const [modalState, setModalState] = useState<
    'none' | 'login' | 'chooseSkill' | 'alreadyProposed'
  >('none');
  const [skill, setSkill] = useState<TSkillDetails | null>(null);
  const [author, setAuthor] = useState<TPublicUser | null>(null);
  const [similarUsers, setSimilarUsers] = useState<User[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isNotFound, setIsNotFound] = useState(false);
  const [error, setError] = useState('');
  const [favoriteError, setFavoriteError] = useState('');

  useEffect(() => {
    if (!id) {
      setSkill(null);
      setAuthor(null);
      setIsNotFound(false);
      setIsLoading(false);
      return;
    }

    localStorage.setItem('lastViewedSkillId', id);
    let cancelled = false;

    setIsLoading(true);
    setIsNotFound(false);
    setError('');
    setFavoriteError('');
    setSkill(null);
    setAuthor(null);

    const loadSkillAndAuthor = async () => {
      try {
        let loadedSkill: TSkillDetails;
        try {
          loadedSkill = await getSkillByIdApi(id);
        } catch (skillError) {
          if (cancelled) return;
          if (getErrorStatus(skillError) === 404) {
            setIsNotFound(true);
            return;
          }
          throw skillError;
        }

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

  useEffect(() => {
    if (!id) {
      setSimilarUsers([]);
      return;
    }

    let cancelled = false;
    setSimilarUsers([]);

    getSimilarUsersApi(id)
      .then(users => {
        if (cancelled) return;
        setSimilarUsers(users.map(toSimilarUser));
      })
      .catch(() => {
        if (cancelled) return;
        // Блок похожих пользователей необязателен: при ошибке просто не показываем его.
        setSimilarUsers([]);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  const navigate = useNavigate();
  const authUser = useSelector(state => state.authUser.data);
  const [selectedSkillId, setSelectedSkillId] = useState('');
  const { sendExchangeRequest, hasSentRequest } = useExchange();
  const ownSkill = authUser?.canTeach;
  const ownSkills = ownSkill?.customSkillId && ownSkill.name?.trim() ? [ownSkill] : [];

  const handleExchangeProposal = useCallback(() => {
    setSelectedSkillId('');
    setModalState(authUser ? 'chooseSkill' : 'login');
  }, [authUser]);

  const handleConfirmExchange = () => {
    if (!authUser || !authorUser?.canTeach) return;
    const ownerId = authorUser._id;
    if (
      authUser._id === ownerId ||
      !ownSkills.some(skill => skill.customSkillId === selectedSkillId) ||
      hasSentRequest(ownerId)
    ) {
      return;
    }

    sendExchangeRequest(ownerId, selectedSkillId, authorUser.canTeach.customSkillId);
    setModalState('alreadyProposed');
  };

  const renderModal = () => {
    const closeModal = () => setModalState('none');
    switch (modalState) {
      case 'login':
        return <LoginRequiredModal onClose={closeModal} />;
      case 'chooseSkill':
        return ownSkills.length ? (
          <Modal type="info" title="Выберите навык для обмена" onClose={closeModal}>
            <div className={styles.exchangeSkills}>
              {ownSkills.map(skill => (
                <RadioUI
                  key={skill.customSkillId}
                  id={`exchange-skill-${skill.customSkillId}`}
                  name="exchange-skill"
                  label={skill.name}
                  checked={selectedSkillId === skill.customSkillId}
                  onChange={() => setSelectedSkillId(skill.customSkillId)}
                />
              ))}
            </div>
            <div className={styles.exchangeButtons}>
              <Button type="secondary" onClick={closeModal}>
                Отмена
              </Button>
              <Button
                disabled={!ownSkills.some(skill => skill.customSkillId === selectedSkillId)}
                onClick={handleConfirmExchange}
              >
                Предложить обмен
              </Button>
            </div>
          </Modal>
        ) : (
          <Modal
            type="confirmation"
            title="У вас нет навыков"
            description="Добавьте свой навык, чтобы предложить обмен"
            onClose={closeModal}
            primaryButtonText="Добавить навык"
            primaryButtonAction={() => navigate('/profile/skills')}
            secondaryButtonText="Отмена"
            secondaryButtonAction={closeModal}
          />
        );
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

  useEffect(() => {
    if (!skill || !currentUserId) return;

    const liked = (skill.likedByUserIds ?? []).some(
      likedUserId => String(likedUserId) === String(currentUserId),
    );

    dispatch(setLike({ itemId: String(skill.id), liked }));
  }, [currentUserId, dispatch, skill]);

  const currentUserLiked = Boolean(
    currentUserId &&
    skill?.likedByUserIds?.some(likedUserId => String(likedUserId) === String(currentUserId)),
  );

  const handleAddFavorite = async () => {
    if (!id || !currentUserId) return;
    setFavoriteError('');
    try {
      setSkill(await addSkillToFavoriteApi(id));
    } catch {
      setFavoriteError('Не удалось добавить навык в избранное');
    }
  };
  const handleRemoveFavorite = useCallback(async () => {
    if (!id || !skill || !currentUserLiked) return;

    setFavoriteError('');
    try {
      const { skill: updatedSkill } = await dispatch(removeFavorite(id)).unwrap();
      setSkill(updatedSkill);
    } catch (removeError) {
      setFavoriteError(
        typeof removeError === 'string' ? removeError : 'Не удалось убрать навык из избранного',
      );
    }
  }, [currentUserLiked, dispatch, id, skill]);

  const authorUser = useMemo(
    () => (author && skill ? toAuthorUser(author, skill) : null),
    [author, skill],
  );

  if (!id) {
    return <div className={styles.error}>Неверный ID</div>;
  }
  if (isLoading) {
    return <div className={styles.loading}>Загрузка навыка...</div>;
  }
  if (isNotFound) {
    return <ErrorPage type="404" />;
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
            {...(currentUserLiked
              ? { isLiked: true, onLikeClick: () => void handleRemoveFavorite() }
              : currentUserId
                ? { isLiked: false, onLikeClick: () => void handleAddFavorite() }
                : {})}
          />
        </div>
        {similarUsers.length > 0 && <SameOffers users={similarUsers} />}
        {favoriteError && <div className={styles.error}>{favoriteError}</div>}
      </div>

      {modalState !== 'none' && renderModal()}
    </>
  );
};

export default SkillPage;
