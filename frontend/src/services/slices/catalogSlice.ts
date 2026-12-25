import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { getCatalogSkillsApi, getUsersApi } from '@/api/skillSwapApi';
import { User } from '@/entities/user/model/types';

interface CatalogState {
  users: User[];
  loading: boolean;
  error: string | null;
  searchQuery: string;
}

const initialState: CatalogState = {
  users: [],
  loading: false,
  error: null,
  searchQuery: '',
};

// Адаптируем серверные данные к существующему формату карточек.
export const fetchCatalog = createAsyncThunk<User[], void, { rejectValue: string }>(
  'catalog/fetch',
  async (_, { rejectWithValue }) => {
    try {
      const [skills, users] = await Promise.all([getCatalogSkillsApi(), getUsersApi()]);
      const authors = new Map(users.map(user => [user.id, user]));
      const cards: User[] = [];

      for (const skill of skills) {
        const author = authors.get(skill.authorId);
        if (!author) continue;

        cards.push({
          _id: String(skill.id),
          authorId: String(author.id),
          name: author.name,
          image: author.avatar ?? '',
          city: author.city?.name ?? '',
          gender: author.gender === 'MALE' ? 'male' : author.gender === 'FEMALE' ? 'female' : 'any',
          age: author.age,
          birthdayDate: '',
          description: author.about ?? '',
          createdAt: '',
          likes: skill.likedByUserIds ?? [],
          canTeach: {
            customSkillId: String(skill.id),
            name: skill.name,
            image: skill.skillImages ?? [],
            description: skill.description ?? '',
            category: 'Остальные категории',
            subcategory: '',
            subcategoryId: '',
          },
          wantsToLearn: [],
        });
      }

      return cards;
    } catch {
      return rejectWithValue('Ошибка загрузки профилей');
    }
  },
);

const catalogSlice = createSlice({
  name: 'catalog',
  initialState,
  reducers: {
    setSearchQuery(state, action) {
      state.searchQuery = action.payload.toLowerCase(); // Сохраняем в нижнем регистре
    },
  },
  extraReducers: builder => {
    builder
      .addCase(fetchCatalog.pending, state => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCatalog.fulfilled, (state, action) => {
        state.users = action.payload;
        state.loading = false;
      })
      .addCase(fetchCatalog.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

export const { setSearchQuery } = catalogSlice.actions;
export const catalogReducer = catalogSlice.reducer;
