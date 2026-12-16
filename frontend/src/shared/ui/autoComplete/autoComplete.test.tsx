import { useCallback, useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Autocomplete, type AutocompleteOption } from './autoComplete';

const cities: AutocompleteOption[] = [{ id: 42, label: 'Казань' }];

type HarnessProps = {
  onSearch: (query: string) => void;
  onSelect: (option: AutocompleteOption) => void;
};

const AutocompleteHarness = ({ onSearch, onSelect }: HarnessProps) => {
  const [value, setValue] = useState('');
  const [suggestions, setSuggestions] = useState<AutocompleteOption[]>([]);

  const handleSearch = useCallback(
    (query: string) => {
      onSearch(query);
      setSuggestions(query === 'Каз' ? cities : []);
    },
    [onSearch],
  );

  return (
    <Autocomplete
      id="city"
      title="Город"
      placeholder="Не указан"
      value={value}
      suggestions={suggestions}
      error=""
      onChange={setValue}
      onSearch={handleSearch}
      onSelect={onSelect}
      onBlur={() => undefined}
    />
  );
};

describe('Autocomplete', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test('запрашивает подсказки после ввода с задержкой и сохраняет выбранный id', () => {
    const onSearch = vi.fn();
    const onSelect = vi.fn();

    render(<AutocompleteHarness onSearch={onSearch} onSelect={onSelect} />);
    onSearch.mockClear();

    const input = screen.getByLabelText('Город');
    fireEvent.change(input, { target: { value: 'Каз' } });

    expect(onSearch).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(300);
    });

    expect(onSearch).toHaveBeenCalledWith('Каз');

    fireEvent.click(screen.getByText('Казань'));

    expect(onSelect).toHaveBeenCalledWith({ id: 42, label: 'Казань' });
    expect(input).toHaveValue('Казань');
  });
});
