import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { getCategoriesApi } from '@/api/skillSwapApi';
import { Category } from '@/entities/category/model/types';

type CategoryState = {
  categories: Category[];
  loaded?: boolean;
  loading: boolean;
  error: string | undefined;
};

const initialState: CategoryState = {
  categories: [],
  loading: false,
  error: undefined,
};

export const getCategories = createAsyncThunk<Category[]>('categories/getAll', getCategoriesApi,
  {
    condition: (_, { getState }) => {
      const { categories } = getState() as { categories: CategoryState };
      return !categories.loaded && !categories.loading;
    },
  },
);

const categoriesSlice = createSlice({
  name: 'categories',
  initialState,
  reducers: {},
  selectors: { selectCategories: state => state.categories },
  extraReducers: builder => {
    builder
      .addCase(getCategories.pending, state => {
        state.loading = true;
        state.error = undefined;
      })
      .addCase(getCategories.rejected, state => {
        state.loading = false;
        state.error = 'Не удалось загрузить данные о категориях';
      })
      .addCase(getCategories.fulfilled, (state, action) => {
        state.categories = action.payload;
        state.loaded = true;
        state.loading = false;
      });
  },
});

export const { selectCategories } = categoriesSlice.selectors;
export const categoriesReducer = categoriesSlice.reducer;
