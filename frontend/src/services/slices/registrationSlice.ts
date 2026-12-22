import { createSkillApi, registerUserApi, uploadImagesApi } from '@/api/skillSwapApi';
import type { TRegisterResponse, TRegisterUserData } from '@/api/skillSwapApi';
import { SkillCategory, SkillSubcategory } from '@/entities/skill/model/types';
import { User } from '@/entities/user/model/types';
import { setCookie } from '@/shared/utils/cookies';
import { getErrorMessage, getErrorStatus } from '@/shared/utils/errorMessage';
import { dataUrlsToFiles } from '@/shared/utils/imageFile';
import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';

export type TFullRegistrationData = TStepOneData & TStepTwoData & TStepThreeData;

export type TRegisterUserResult = TRegisterResponse & {
  skillImages: string[];
  skillImagesError?: string;
};

export type TStepOneData = {
  email: string | undefined;
  password: string | undefined;
};

export type TStepTwoData = {
  avatar: string | undefined;
  name: string | undefined;
  birthdate: string | undefined;
  gender: 'Мужской' | 'Женский' | undefined;
  city: string | undefined;
  cityId?: number;
  categories: SkillCategory[] | undefined;
  subcategories: SkillSubcategory<SkillCategory>[] | undefined;
};

export type TStepThreeData = {
  skillName: string | undefined;
  skillCategory: string | undefined;
  skillSubCategory: string | undefined;
  description: string | undefined;
  images: string[] | undefined;
  customSkillId: string | undefined;
  subcategoryId: string | undefined;
  userId: string | undefined;
  categoryId: number | undefined;
};

type RegistrationState = {
  stepOneData: TStepOneData;
  stepTwoData: TStepTwoData;
  stepThreeData: TStepThreeData;
  error: string | undefined;
  emailConflictError: string | undefined;
  loading: boolean;
};

const initialState: RegistrationState = {
  stepOneData: {
    email: undefined,
    password: undefined,
  },
  stepTwoData: {
    name: undefined,
    birthdate: undefined,
    gender: undefined,
    city: undefined,
    cityId: undefined,
    categories: undefined,
    subcategories: undefined,
    avatar: undefined,
  },
  stepThreeData: {
    skillName: undefined,
    skillCategory: undefined,
    description: undefined,
    images: undefined,
    customSkillId: undefined,
    subcategoryId: undefined,
    skillSubCategory: undefined,
    userId: undefined,
    categoryId: undefined,
  },
  error: undefined,
  emailConflictError: undefined,
  loading: false,
};

const formatBirthdateForApi = (birthdate?: string): string | undefined => {
  if (!birthdate) return undefined;

  if (/^\d{4}-\d{2}-\d{2}/.test(birthdate)) {
    return birthdate.slice(0, 10);
  }

  const [day, month, year] = birthdate.split('.');
  if (!day || !month || !year) return birthdate;

  return `${year.padStart(4, '0')}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
};

const mapGenderToApi = (gender: TStepTwoData['gender']): TRegisterUserData['gender'] => {
  if (!gender) return undefined;
  return gender === 'Мужской' ? 'MALE' : 'FEMALE';
};

/**
 * Собирает тело POST /auth/register только из данных профиля.
 * Данные навыка с третьего шага в регистрацию не отправляются.
 */
export const getRegisterUserData = (data: TFullRegistrationData): TRegisterUserData => {
  const payload: TRegisterUserData = {
    name: data.name ?? '',
    email: data.email ?? '',
    password: data.password ?? '',
  };

  if (data.avatar) payload.avatar = data.avatar;

  const birthdate = formatBirthdateForApi(data.birthdate);
  if (birthdate) payload.birthdate = birthdate;

  const gender = mapGenderToApi(data.gender);
  if (gender) payload.gender = gender;

  if (data.cityId !== undefined) payload.cityId = data.cityId;

  return payload;
};

export const mapRegisteredUserToUser = (registeredUser: TRegisterResponse['user'] | User): User => {
  if ('_id' in registeredUser) {
    return registeredUser;
  }

  const gender =
    registeredUser.gender === 'MALE'
      ? 'male'
      : registeredUser.gender === 'FEMALE'
        ? 'female'
        : 'any';

  return {
    _id: String(registeredUser.id),
    name: registeredUser.name,
    email: registeredUser.email,
    image: registeredUser.avatar ?? '',
    city: registeredUser.city?.name ?? '',
    gender,
    birthdayDate: registeredUser.birthdate ?? '',
    description: registeredUser.about ?? '',
    likes: [],
    wantsToLearn: [],
    createdAt: '',
  } as unknown as User;
};

/**
 * Загружает картинки навыка после того, как регистрация уже создала аккаунт
 * и сохранила токены. Ошибка загрузки не отменяет регистрацию: её можно
 * обработать отдельно, как и ошибку создания навыка.
 */
const uploadRegistrationImages = async (
  images: string[] | undefined,
): Promise<Pick<TRegisterUserResult, 'skillImages' | 'skillImagesError'>> => {
  if (!images?.length) {
    return { skillImages: [] };
  }

  try {
    return { skillImages: await uploadImagesApi(dataUrlsToFiles(images)) };
  } catch (error) {
    return {
      skillImages: [],
      skillImagesError: getErrorMessage(error, 'Не удалось загрузить изображения навыка'),
    };
  }
};

export const registerUser = createAsyncThunk<TRegisterUserResult, TFullRegistrationData>(
  'registration/submit',
  async (data, { rejectWithValue }) => {
    try {
      const response = await registerUserApi(getRegisterUserData(data));

      setCookie('accessToken', response.accessToken);
      localStorage.setItem('refreshToken', response.refreshToken);

      const imagesResult = await uploadRegistrationImages(data.images);

      if (data.skillName && data.categoryId) {
        try {
          await createSkillApi({
            name: data.skillName,
            description: data.description ?? '',
            categoryId: data.categoryId,
            skillImages: imagesResult.skillImages,
          });
        } catch {
          return {
            ...response,
            ...imagesResult,
            skillImagesError: 'Аккаунт создан, но не удалось сохранить навык',
          };
        }
      }
      return { ...response, ...imagesResult };
    } catch (error) {
      return rejectWithValue(error);
    }
  },
);

const registrationSlice = createSlice({
  name: 'registration',
  initialState,
  selectors: {
    getAllRegistrationInfo: state => ({
      data: [state.stepOneData, state.stepTwoData, state.stepThreeData],
    }),
    getStepThreeData: state => state.stepThreeData,
  },
  reducers: {
    updateStepOneData: (
      state,
      action: PayloadAction<Partial<RegistrationState['stepOneData']>>,
    ) => {
      state.stepOneData = { ...state.stepOneData, ...action.payload };
    },
    updateStepTwoData: (
      state,
      action: PayloadAction<Partial<RegistrationState['stepTwoData']>>,
    ) => {
      state.stepTwoData = { ...state.stepTwoData, ...action.payload };
    },
    updateStepThreeData: (
      state,
      action: PayloadAction<Partial<RegistrationState['stepThreeData']>>,
    ) => {
      state.stepThreeData = { ...state.stepThreeData, ...action.payload };
    },
    resetStepOneData: state => {
      state.stepOneData = initialState.stepOneData;
    },
    resetStepTwoData: state => {
      state.stepTwoData = initialState.stepTwoData;
    },
    resetStepThreeData: state => {
      state.stepThreeData = initialState.stepThreeData;
    },
    clearEmailConflictError: state => {
      state.emailConflictError = undefined;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(registerUser.pending, state => {
        state.loading = true;
        state.error = undefined;
        state.emailConflictError = undefined;
      })
      .addCase(registerUser.fulfilled, () => {
        return initialState;
      })
      .addCase(registerUser.rejected, (state, action) => {
        const error = action.payload ?? action.error;

        state.loading = false;
        state.error = getErrorMessage(error);

        if (getErrorStatus(error) === 409) {
          state.emailConflictError = state.error;
        }
      });
  },
});

export const {
  updateStepOneData,
  updateStepTwoData,
  updateStepThreeData,
  resetStepOneData,
  resetStepTwoData,
  resetStepThreeData,
  clearEmailConflictError,
} = registrationSlice.actions;

export const registrationReducer = registrationSlice.reducer;
export const registrationSelectors = registrationSlice.selectors;
