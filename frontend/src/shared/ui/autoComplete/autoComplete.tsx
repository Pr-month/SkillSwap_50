import { useState, useRef, useEffect, forwardRef } from 'react';
import { TextInput, TextInputProps } from '../textInput/textInput.tsx';
import styles from './autoComplete.module.css';
import { useClickOutside } from '@/shared/hooks/useClickOutside.ts';
import { useDebounce } from '@/shared/hooks/useDebounce.ts';

export type AutocompleteOption = {
  id: number;
  label: string;
};

export type AutocompleteProps = Omit<TextInputProps, 'onChange' | 'onBlur'> & {
  suggestions: AutocompleteOption[];
  onChange?: (value: string) => void;
  onSelect?: (option: AutocompleteOption) => void;
  onSearch?: (query: string) => void;
  className?: string;
  error: string;
  value: string;
  onBlur?: (value: string) => void;
};

export const Autocomplete = forwardRef<HTMLInputElement, AutocompleteProps>(
  (
    { suggestions, onChange, onSelect, onSearch, value = '', className, onBlur, ...textInputProps },
    ref,
  ) => {
    const [isOpen, setIsOpen] = useState(false);
    const [selectedIndex, setSelectedIndex] = useState(-1);
    const containerRef = useRef<HTMLDivElement>(null);
    const [selectionMade, setSelectionMade] = useState(() => Boolean(value));
    const selectionMadeRef = useRef(selectionMade);
    const debouncedInputValue = useDebounce(value, 300);

    useClickOutside(containerRef, () => setIsOpen(false));

    useEffect(() => {
      selectionMadeRef.current = selectionMade;
    }, [selectionMade]);

    useEffect(() => {
      if (selectionMadeRef.current) return;
      onSearch?.(debouncedInputValue);
    }, [debouncedInputValue, onSearch]);

    useEffect(() => {
      setSelectedIndex(-1);
      setIsOpen(!selectionMade && Boolean(value) && suggestions.length > 0);
    }, [suggestions, selectionMade, value]);

    const handleInputChange = (newValue: string) => {
      if (selectionMade) {
        setSelectionMade(false);
      }
      onChange?.(newValue);
    };

    const handleSelect = (option: AutocompleteOption) => {
      onChange?.(option.label);
      onSelect?.(option);
      setIsOpen(false);
      setSelectedIndex(-1);
      onBlur?.(option.label);
      setSelectionMade(true);
    };

    const handleInputClick = () => {
      if (!selectionMade && suggestions.length > 0) {
        setIsOpen(true);
      }
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
      if (!isOpen) return;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setSelectedIndex(prev => (prev < suggestions.length - 1 ? prev + 1 : prev));
          break;

        case 'ArrowUp':
          e.preventDefault();
          setSelectedIndex(prev => (prev > 0 ? prev - 1 : -1));
          break;

        case 'Enter':
          e.preventDefault();
          if (selectedIndex >= 0) {
            const option = suggestions[selectedIndex];
            if (option) handleSelect(option);
          }
          break;

        case 'Escape':
          setIsOpen(false);
          setSelectedIndex(-1);
          break;
      }
    };

    return (
      <div
        ref={containerRef}
        className={`${styles.container} ${className} ${isOpen ? styles.containerOpen : ''}`}
      >
        <div onKeyDown={handleKeyDown}>
          <TextInput
            {...textInputProps}
            ref={ref}
            value={value}
            onClick={handleInputClick}
            inputClassName={`${styles.wrapper} ${isOpen ? styles.wrapperOpen : ''}`}
            onChange={e => handleInputChange(e.target.value)}
            hideError={isOpen}
          />
        </div>

        {isOpen && (
          <ul className={styles.ul}>
            {suggestions.map((option, index) => (
              <li
                key={option.id}
                className={`${styles.li} ${index === selectedIndex ? styles.selected : ''}`}
                onClick={() => handleSelect(option)}
                onMouseEnter={() => setSelectedIndex(index)}
              >
                {option.label}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  },
);
