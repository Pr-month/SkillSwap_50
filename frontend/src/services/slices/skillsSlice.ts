import { createAsyncThunk, createSelector, createSlice } from '@reduxjs/toolkit';
import { ApiError, getSkillsApi } from '@/api/skillSwapApi';
import { Skill, SkillCategory } from '@/entities/skill/model/types';

type SkillsState = {
  skills: Skill[];
  loading: boolean;
  error: string | undefined;
  errorStatus?: number;
  requestId?: string;
};

const initialState: SkillsState = {
  skills: [],
  loading: false,
  error: undefined,
  errorStatus: undefined,
};
export const getSkills = createAsyncThunk<Skill[], void, { rejectValue: number | undefined }>(
  'skills/getAll',
  async (_, { rejectWithValue }) => {
    try {
      const response = await getSkillsApi();
      return Array.isArray(response) ? response : response.skills;
    } catch (error) {
      return rejectWithValue(error instanceof ApiError ? error.status : undefined);
    }
  },
);

const skillsSlice = createSlice({
  name: 'skills',
  initialState,
  reducers: {},
  selectors: {
    getSkillsSelector: state => state.skills,
    getSkillsErrorStatusSelector: state => state.errorStatus,
  },
  extraReducers: builder => {
    builder
      .addCase(getSkills.pending, (state, action) => {
        state.requestId = action.meta?.requestId;
        state.loading = true;
        state.error = undefined;
        state.errorStatus = undefined;
      })
      .addCase(getSkills.rejected, (state, action) => {
        if (action.meta?.requestId && action.meta.requestId !== state.requestId) return;
        state.requestId = undefined;
        state.loading = false;
        state.error = 'Не удалось загрузить данные о навыках';
        state.errorStatus = action.payload;
      })
      .addCase(getSkills.fulfilled, (state, action) => {
        if (action.meta?.requestId && action.meta.requestId !== state.requestId) return;
        state.error = undefined;
        state.errorStatus = undefined;
        state.skills = action.payload;
        state.requestId = undefined;
        state.loading = false;
      });
  },
});

export const { getSkillsSelector, getSkillsErrorStatusSelector } = skillsSlice.selectors;
export const skillsReducer = skillsSlice.reducer;

export const getCategoriesSelector = createSelector(getSkillsSelector, skills =>
  Array.from(new Set(skills.map(skill => skill.category))),
); // отдельный селектор с мемоизацией

export const getSkillsBySubcategoryPrefixSelector = createSelector(
  [getSkillsSelector, (_, prefix: string) => prefix],
  (skills, prefix) => skills.filter(skill => skill.subcategoryId.startsWith(prefix)),
);

export const getSubcategoriesByCategory = createSelector(
  [
    getSkillsSelector,
    (_, selectedCategories: SkillCategory[] | SkillCategory) => selectedCategories,
  ],
  (skills, selectedCategories) => {
    const filtered = skills.filter(skill => selectedCategories.includes(skill.category));
    return Array.from(new Set(filtered.map(skill => skill.subcategory)));
  },
);

export const getSubcategoryIdByName = createSelector(
  [getSkillsSelector, (_, subcategoryName: string) => subcategoryName],
  (skills, subcategoryName) => {
    const skill = skills.find(s => s.subcategory === subcategoryName);
    return skill ? skill.subcategoryId : undefined;
  },
);
