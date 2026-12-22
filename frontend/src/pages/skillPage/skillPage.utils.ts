import type { TPublicUser, TSkillDetails } from '@/api/skillSwapApi';
import type { User } from '@/entities/user/model/types';
import type { TeachableSkill } from '@/widgets/skillCard/skillCard';

/**
 * В ответе навыка пока нет категории, поэтому до подключения категорий
 * используем нейтральную, чтобы карточка навыка и тег автора отрисовались.
 */
const FALLBACK_SKILL_CATEGORY = 'Остальные категории' as const;

const mapGender = (gender: TPublicUser['gender']): User['gender'] => {
  if (gender === 'MALE') return 'male';
  if (gender === 'FEMALE') return 'female';
  return 'any';
};

/** Преобразует публичный профиль автора в модель пользователя для UserCard. */
export const toAuthorUser = (author: TPublicUser, skill: TSkillDetails): User => ({
  _id: String(author.id),
  name: author.name,
  image: author.avatar ?? '',
  city: author.city?.name ?? '',
  age: author.age,
  gender: mapGender(author.gender),
  birthdayDate: '',
  description: author.about ?? '',
  likes: [],
  createdAt: '',
  canTeach: {
    category: FALLBACK_SKILL_CATEGORY,
    subcategory: '',
    subcategoryId: '',
    name: skill.name,
    image: skill.skillImages ?? [],
    description: skill.description ?? '',
    customSkillId: String(skill.id),
  },
  wantsToLearn: [],
});

/** Преобразует ответ GET /skills/:id в модель карточки навыка. */
export const toTeachableSkill = (skill: TSkillDetails): TeachableSkill => ({
  customSkillId: String(skill.id),
  name: skill.name,
  category: FALLBACK_SKILL_CATEGORY,
  description: skill.description ?? '',
  image: skill.skillImages ?? [],
});
