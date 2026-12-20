import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import SkillCard, { TeachableSkill } from '@/widgets/skillCard/skillCard';
import SameOffers from '@/widgets/sameOffers/sameOffers';
import UserInfo from '@/widgets/userInfo/userInfo';
import { usersData } from '@/shared/mocks/usersData';
import styles from './skillPage.module.css';
import { LoginRequiredModal } from '@/features/loginRequiredModal/loginRequiredModal';
import { AlreadyProposedModal } from '@/features/alreadyProposedModal/alreadyProposedModal';
import { Modal } from '@/features/modal/modal';
import { Button } from '@/shared/ui/button/button';
import { RadioUI } from '@/shared/ui/radio/radio';
import { useSelector } from '@/services/store/store';
import { useExchange } from '@/shared/hooks/useExchange';
import { userSliceSelectors } from '@/services/slices/authSlice';

const SkillPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const authUser = useSelector(userSliceSelectors.selectUser);
  const { sendExchangeRequest, hasSentRequest } = useExchange();
  const [modalState, setModalState] = useState<'none' | 'login' | 'chooseSkill' | 'alreadyProposed'>(
    'none',
  );
  const [selectedSkillId, setSelectedSkillId] = useState('');

  useEffect(() => {
    if (id) {
      localStorage.setItem('lastViewedSkillId', id);
    }
  }, [id]);

  const currentUser = useMemo(() => {
    return usersData.find(user => user._id === id);
  }, [id]);

  const ownSkill = authUser?.canTeach;
  const ownSkills = ownSkill?.customSkillId && ownSkill.name?.trim() ? [ownSkill] : [];

  const handleExchangeProposal = useCallback(() => {
    setSelectedSkillId('');
    setModalState(authUser ? 'chooseSkill' : 'login');
  }, [authUser]);

  const handleConfirmExchange = () => {
    if (!authUser || !currentUser?.canTeach) return;
    const ownerId = currentUser._id;
    if (
      authUser._id === ownerId ||
      !ownSkills.some(skill => skill.customSkillId === selectedSkillId) ||
      hasSentRequest(ownerId)
    ) {
      return;
    }

    sendExchangeRequest(ownerId, selectedSkillId, currentUser.canTeach.customSkillId);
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

  if (!id) {
    return <div className={styles.error}>Неверный ID</div>;
  }
  if (!currentUser) {
    return <div className={styles.error}>Пользователь не найден</div>;
  }
  if (!currentUser.canTeach) {
    return <div className={styles.error}>Нет доступного навыка</div>;
  }

  const teachableSkill: TeachableSkill = {
    customSkillId: currentUser.canTeach.customSkillId,
    name: currentUser.canTeach.name,
    category: currentUser.canTeach.category,
    description: currentUser.canTeach.description,

    image: currentUser.canTeach.image as string[],
  };

  return (
    <>
      <div className={styles.skillPage}>
        <div className={styles.userOffer}>
          <UserInfo user={currentUser} />
          <SkillCard
            skill={teachableSkill}
            ownerId={currentUser._id}
            ownerName={currentUser.name}
            onExchangeClick={handleExchangeProposal}
          />
        </div>
        <SameOffers currentUser={currentUser} users={usersData} />
      </div>

      {modalState !== 'none' && renderModal()}
    </>
  );
};

export default SkillPage;
