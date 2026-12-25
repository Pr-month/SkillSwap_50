import { FC, memo, useEffect } from 'react';
import { createPortal } from 'react-dom';

import { TModalProps } from './type';
import { ModalUI } from '@/shared/ui/modal/modalUi';

// В тестовом окружении контейнера #modals может не быть,
// поэтому используем body как запасной вариант.
const getModalRoot = () => document.getElementById('modals') ?? document.body;

export const Modal: FC<TModalProps> = memo(props => {
  const { onClose } = props;

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('keydown', handleEsc);
    };
  }, [onClose]);

  const modalRoot = getModalRoot();
  if (!modalRoot) return null;

  return createPortal(<ModalUI {...props} />, modalRoot);
});
