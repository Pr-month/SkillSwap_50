import { ProposalPreviewModal } from '@/features/auth/proposalPreviewModal/proposalPreviewModal';
import { registerUser } from '@/services/slices/registrationSlice';
import { stepActions } from '@/services/slices/stepSlice';
import { useDispatch, useSelector } from '@/services/store/store';
import { getErrorStatus } from '@/shared/utils/errorMessage';
import { TeachableSkill } from '@/widgets/skillCard/skillCard';
import { FC } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const RegisterPreviewPage: FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { stepOneData, stepTwoData, stepThreeData } = useSelector(state => state.register);
  const isOpen = Object.values(stepThreeData).every(
    value => value !== undefined && (Array.isArray(value) ? value.length > 0 : true),
  );
  const skill = {
    name: stepThreeData.skillName,
    category: stepThreeData.skillCategory,
    subcategory: stepThreeData.skillSubCategory,
    subcategoryId: stepThreeData.subcategoryId,
    description: stepThreeData.description,
    image: stepThreeData.images,
    customSkillId: stepThreeData.customSkillId,
  } as TeachableSkill;

  const handleSuccess = async () => {
    try {
      await dispatch(
        registerUser({
          ...stepOneData,
          ...stepTwoData,
          ...stepThreeData,
        }),
      ).unwrap();

      navigate('/register/success', {
        state: { background: location },
      });
    } catch (error) {
      // Занятый email — единственная ошибка, при которой возвращаем пользователя
      // к первому шагу. Остальные данные регистрации при этом сохраняются.
      if (getErrorStatus(error) === 409) {
        dispatch(stepActions.goToStep(0));
        navigate('/register');
      }
    }
  };

  return (
    <ProposalPreviewModal
      userId={stepThreeData.userId || ''}
      skill={skill}
      isOpen={isOpen}
      onClose={() => {
        navigate('/register');
      }}
      onEdit={() => {
        navigate('/register');
      }}
      onSuccess={handleSuccess}
    />
  );
};

export default RegisterPreviewPage;
