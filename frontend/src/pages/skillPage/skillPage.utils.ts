import type { TPublicUser, TSimilarUser, TSkillDetails } from '@/api/skillSwapApi';
import type { User } from '@/entities/user/model/types';
import type { TeachableSkill } from '@/widgets/skillCard/skillCard';

/**
 * В ответе навыка пока нет категории, поэтому до подключения категорий
 * используем нейтральную, чтобы карточка навыка и тег автора отрисовались.
 */
const FALLBACK_SKILL_CATEGORY = 'Остальные категории' as const;

const mapGender = (gender: TPublicUser['gender'] | undefined): User['gender'] => {
  if (gender === 'MALE') return 'male';
  if (gender === 'FEMALE') return 'female';
  return 'any';
};

const EMPTY_CAN_TEACH: User['canTeach'] = {
  category: FALLBACK_SKILL_CATEGORY,
  subcategory: '',
  subcategoryId: '',
  name: '',
  image: [],
  description: '',
  customSkillId: '',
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

/**
 * Преобразует пользователя из GET /skills/:id/similar в модель для UserCard.
 * Эндпоинт не отдаёт навыки, поэтому секции навыков в карточке не заполняются.
 */
export const toSimilarUser = (user: TSimilarUser): User => ({
  _id: String(user.id),
  name: user.name,
  image: user.avatar ?? '',
  city: user.city?.name ?? '',
  age: user.age ?? null,
  gender: mapGender(user.gender),
  birthdayDate: '',
  description: user.about ?? '',
  likes: [],
  createdAt: '',
  canTeach: EMPTY_CAN_TEACH,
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
