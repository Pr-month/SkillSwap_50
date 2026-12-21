import { ProposalPreviewModal } from '@/features/auth/proposalPreviewModal/proposalPreviewModal';
import {
  createSkillApi,
  getCategoriesApi,
  registerAccountApi,
} from '@/api/skillSwapApi';
import { registerUser, TFullRegistrationData } from '@/services/slices/registrationSlice';
import { useDispatch, useSelector } from '@/services/store/store';
import { loginUser } from '@/services/thunk/authUser';
import { TeachableSkill } from '@/widgets/skillCard/skillCard';
import { FC, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

const toIsoDate = (birthdate?: string) => {
  if (!birthdate) return undefined;
  const [day, month, year] = birthdate.split('.');
  if (!day || !month || !year) return undefined;
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
};

const resolveCategoryId = async (categoryName?: string, subcategoryName?: string) => {
  const categories = await getCategoriesApi();
  const subcategory = categories
    .flatMap(category => category.children)
    .find(child => child.name === subcategoryName);
  if (subcategory) return subcategory.id;

  const category = categories.find(item => item.name === categoryName);
  if (category) return category.id;

  throw new Error('Не удалось определить категорию навыка');
};

const RegisterPreviewPage: FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { stepOneData, stepTwoData, stepThreeData } = useSelector(state => state.register);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const registrationDone = useRef(false);
  const accessToken = useRef('');
  const registrationSnapshot = useRef<TFullRegistrationData | null>(null);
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

  const createSkill = async (data: TFullRegistrationData) => {
    const categoryId = await resolveCategoryId(data.skillCategory, data.skillSubCategory);
    await createSkillApi(accessToken.current, {
      name: data.skillName || '',
      description: data.description || '',
      categoryId,
      skillImages: data.images || [],
    });
  };

  const handleConfirm = async () => {
    if (isSubmitting) return;

    const data =
      registrationSnapshot.current ??
      ({
        ...stepOneData,
        ...stepTwoData,
        ...stepThreeData,
      } as TFullRegistrationData);

    setIsSubmitting(true);
    setError('');

    try {
      if (!registrationDone.current) {
        registrationSnapshot.current = data;
        const registered = await registerAccountApi({
          name: data.name || '',
          email: data.email || '',
          password: data.password || '',
          birthdate: toIsoDate(data.birthdate),
          gender: data.gender === 'Мужской' ? 'MALE' : data.gender === 'Женский' ? 'FEMALE' : undefined,
          avatar: data.avatar,
        });
        accessToken.current = registered.accessToken;
        registrationDone.current = true;
        await dispatch(registerUser(data)).unwrap();
      }

      await createSkill(data);
      dispatch(
        loginUser({
          email: data.email || '',
          password: data.password || '',
        }),
      );
      navigate('/register/success', {
        state: { background: location },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось создать навык');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <ProposalPreviewModal
        userId={stepThreeData.userId || registrationSnapshot.current?.userId || ''}
        skill={
          registrationSnapshot.current
            ? ({
                name: registrationSnapshot.current.skillName,
                category: registrationSnapshot.current.skillCategory,
                subcategory: registrationSnapshot.current.skillSubCategory,
                subcategoryId: registrationSnapshot.current.subcategoryId,
                description: registrationSnapshot.current.description,
                image: registrationSnapshot.current.images,
                customSkillId: registrationSnapshot.current.customSkillId,
              } as TeachableSkill)
            : skill
        }
        isOpen={isOpen || registrationDone.current}
        onClose={() => {
          navigate('/register');
        }}
        onEdit={() => {
          navigate('/register');
        }}
        onSuccess={() => {
          void handleConfirm();
        }}
      />
      {error && (
        <div>
          <p>{error}</p>
          {registrationDone.current && (
            <button type="button" onClick={() => void handleConfirm()} disabled={isSubmitting}>
              Повторить создание навыка
            </button>
          )}
        </div>
      )}
    </>
  );
};

export default RegisterPreviewPage;
