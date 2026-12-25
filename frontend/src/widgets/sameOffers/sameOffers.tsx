import { useRef, useState, useEffect } from 'react';
import { UserCard } from '../userCard/userCard';
import arrowLeft from '@/app/assets/static/images/icons/arrow-chevron-left.svg';
import arrowRight from '@/app/assets/static/images/icons/arrow-chevron-right.svg';
import styles from './sameOffers.module.css';
import { User } from '@/entities/user/model/types';

interface SameOffersProps {
  users: User[];
}

const SameOffers: React.FC<SameOffersProps> = ({ users }) => {
  const sliderRef = useRef<HTMLDivElement>(null);
  const cardsContainerRef = useRef<HTMLDivElement>(null);

  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(true);

  // === Получаем точный шаг прокрутки ===
  const getScrollStep = (): number => {
    if (!cardsContainerRef.current || !styles.cardWrapper) return 348;

    const firstCard = cardsContainerRef.current.querySelector<HTMLElement>(
      `.${styles.cardWrapper}`,
    );
    if (!firstCard) return 348;

    const cardRect = firstCard.getBoundingClientRect();
    const style = getComputedStyle(cardsContainerRef.current);
    const gap = parseFloat(style.gap || style.columnGap) || 16;

    return Math.round(cardRect.width + gap);
  };

  // === Проверка видимости стрелок ===
  const checkArrows = () => {
    const slider = sliderRef.current;
    if (!slider) return;

    const isAtStart = slider.scrollLeft < 1;
    const isAtEnd = slider.scrollWidth - slider.scrollLeft - slider.clientWidth < 1;

    setShowLeftArrow(!isAtStart);
    setShowRightArrow(!isAtEnd);
  };

  // === Прокрутка с точным выравниванием ===
  const scroll = (direction: 'left' | 'right') => {
    const slider = sliderRef.current;
    if (!slider) return;

    const step = getScrollStep();
    let targetScrollLeft = slider.scrollLeft;

    if (direction === 'right') {
      targetScrollLeft = Math.ceil((targetScrollLeft + step) / step) * step;
    } else {
      targetScrollLeft = Math.floor((targetScrollLeft - step) / step) * step;
    }

    targetScrollLeft = Math.max(
      0,
      Math.min(targetScrollLeft, slider.scrollWidth - slider.clientWidth),
    );

    slider.scrollTo({
      left: targetScrollLeft,
      behavior: 'smooth',
    });

    // Убрали setTimeout — checkArrows вызывается через scroll
  };

  const scrollLeft = () => scroll('left');
  const scrollRight = () => scroll('right');

  // === Инициализация и отслеживание ===
  useEffect(() => {
    checkArrows();

    const slider = sliderRef.current;
    if (!slider) return;

    const handleScroll = () => {
      requestAnimationFrame(checkArrows);
    };

    slider.addEventListener('scroll', handleScroll);
    const resizeObserver = new ResizeObserver(checkArrows);
    resizeObserver.observe(slider);

    return () => {
      slider.removeEventListener('scroll', handleScroll);
      resizeObserver.unobserve(slider);
    };
  }, [users.length]);

  if (users.length === 0) return null;

  return (
    <div className={styles.sameOffers}>
      <h2>Похожие предложения</h2>

      <div className={styles.sliderContainer}>
        {showLeftArrow && (
          <button
            type="button"
            className={styles.arrowLeft}
            onClick={scrollLeft}
            aria-label="Прокрутить влево"
          >
            <img src={arrowLeft} alt="" aria-hidden="true" />
          </button>
        )}

        <div ref={sliderRef} className={styles.cardsSlider}>
          <div ref={cardsContainerRef} className={styles.cards}>
            {users.map(user => (
              <div className={styles.cardWrapper} key={user._id}>
                <UserCard {...user} />
              </div>
            ))}
          </div>
        </div>

        {showRightArrow && (
          <button
            type="button"
            className={styles.arrowRight}
            onClick={scrollRight}
            aria-label="Прокрутить вправо"
          >
            <img src={arrowRight} alt="" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};

export default SameOffers;
