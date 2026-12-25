import { describe, it, expect, beforeEach, vi } from 'vitest';
import { catalogReducer, fetchCatalog, setSearchQuery } from '../catalogSlice';
import { configureStore } from '@reduxjs/toolkit';
import { getCatalogSkillsApi, getUsersApi } from '@/api/skillSwapApi';

vi.mock('@/api/skillSwapApi', () => ({
  getCatalogSkillsApi: vi.fn(),
  getUsersApi: vi.fn(),
}));

const author = {
  id: 7,
  name: 'Анна',
  about: 'Преподаватель',
  city: { id: 1, name: 'Москва' },
  gender: 'FEMALE' as const,
  avatar: '/uploads/avatar.png',
  age: 24,
};

const skill = {
  id: 21,
  authorId: 7,
  name: 'React',
  description: 'Основы React',
  skillImages: ['/uploads/react.png'],
  likedByUserIds: ['2'],
};

const makeStore = () => configureStore({ reducer: { catalog: catalogReducer } });

const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  clear: vi.fn(),
  removeItem: vi.fn(),
  key: vi.fn(),
  length: 0,
};

global.localStorage = localStorageMock;

describe('catalogSlice', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should return initial state', () => {
    const state = catalogReducer(undefined, { type: 'unknown' });
    expect(state).toEqual({
      users: [],
      loading: false,
      error: null,
      searchQuery: '',
    });
  });

  describe('setSearchQuery', () => {
    it('should set search query in lowercase', () => {
      const state = catalogReducer(undefined, setSearchQuery('JavaScript'));
      expect(state.searchQuery).toBe('javascript');
    });

    it('should handle empty string', () => {
      const state = catalogReducer(undefined, setSearchQuery(''));
      expect(state.searchQuery).toBe('');
    });
  });

  describe('fetchCatalog', () => {
    describe('fetchCatalog.pending', () => {
      it('should set loading to true and clear error', () => {
        const action = { type: fetchCatalog.pending.type };
        const state = catalogReducer(undefined, action);

        expect(state.loading).toBe(true);
        expect(state.error).toBeNull();
      });
    });

    describe('fetchCatalog.fulfilled', () => {
      it('loads skills and matches authors without reading or writing the cache', async () => {
        vi.mocked(getCatalogSkillsApi).mockResolvedValue([skill, { ...skill, id: 22, name: 'TypeScript' }]);
        vi.mocked(getUsersApi).mockResolvedValue([author]);
        const store = makeStore();
        await store.dispatch(fetchCatalog());

        const state = store.getState().catalog;
        expect(state.loading).toBe(false);
        expect(state.users).toHaveLength(2);
        expect(state.users.map(card => card._id)).toEqual(['21', '22']);
        expect(state.users[0]).toMatchObject({
          authorId: '7', name: 'Анна', image: '/uploads/avatar.png',
          age: 24, city: 'Москва', gender: 'female', likes: ['2'],
          canTeach: { name: 'React', image: ['/uploads/react.png'], customSkillId: '21' },
          wantsToLearn: [],
        });
        expect(localStorageMock.getItem).not.toHaveBeenCalled();
        expect(localStorageMock.setItem).not.toHaveBeenCalled();
      });

      it('ignores a skill with a missing author and handles nullable fields', async () => {
        vi.mocked(getCatalogSkillsApi).mockResolvedValue([
          { ...skill, skillImages: null, likedByUserIds: null },
          { ...skill, id: 22, authorId: 999 },
        ]);
        vi.mocked(getUsersApi).mockResolvedValue([{ ...author, city: null, gender: null, age: null }]);
        const store = makeStore();
        await store.dispatch(fetchCatalog());
        const { users } = store.getState().catalog;
        expect(users).toHaveLength(1);
        expect(users[0]).toMatchObject({ city: '', gender: 'any', age: null, likes: [], canTeach: { image: [] } });
      });

      it('returns an empty list when no skills exist', async () => {
        vi.mocked(getCatalogSkillsApi).mockResolvedValue([]);
        vi.mocked(getUsersApi).mockResolvedValue([author]);
        const store = makeStore();
        await store.dispatch(fetchCatalog());
        expect(store.getState().catalog.users).toEqual([]);
      });

      it('reports an API error without falling back to mocks', async () => {
        vi.mocked(getCatalogSkillsApi).mockRejectedValue(new Error('HTTP error'));
        vi.mocked(getUsersApi).mockResolvedValue([author]);
        const store = makeStore();
        await store.dispatch(fetchCatalog());
        expect(store.getState().catalog).toMatchObject({ users: [], loading: false, error: 'Ошибка загрузки профилей' });
      });
    });

    describe('fetchCatalog.rejected', () => {
      it('should handle error and set error message', () => {
        const action = {
          type: fetchCatalog.rejected.type,
          payload: 'Ошибка загрузки профилей',
        };

        const state = catalogReducer(undefined, action);

        expect(state.loading).toBe(false);
        expect(state.error).toBe('Ошибка загрузки профилей');
        expect(state.users).toEqual([]);
      });
    });
  });
});
