import { Children, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import styles from './Slider.module.css';

/** A row that scrolls sideways. Arrows show while there is more on that side. Other props go to the row. */
export default function Slider({ as: Row = 'div', outerClass = '', className = '', children, ...props }) {
  const row = useRef(null);
  const [more, setMore] = useState({ left: false, right: false });
  const count = Children.count(children);

  useEffect(() => {
    const node = row.current;
    const update = () => {
      const left = node.scrollLeft > 8;
      const right = node.scrollWidth - node.clientWidth - node.scrollLeft > 8;
      setMore((now) => (now.left === left && now.right === right ? now : { left, right }));
    };
    const observer = new ResizeObserver(update);
    for (const item of [node, ...node.children]) observer.observe(item);
    node.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      node.removeEventListener('scroll', update);
    };
  }, [count]);

  const slide = (direction) => row.current.scrollBy({ left: direction * row.current.clientWidth * 0.7, behavior: 'smooth' });
  // For touch and mouse only: the keyboard already moves through the items themselves.
  const arrow = { type: 'button', tabIndex: -1, 'aria-hidden': true };

  return (
    <div className={`${styles.slider} ${outerClass}`}>
      <Row ref={row} className={`${className} ${styles.track}`} data-left={more.left || undefined} data-right={more.right || undefined} {...props}>
        {children}
      </Row>
      <button {...arrow} className={`${styles.arrow} ${styles.left}`} data-shown={more.left || undefined} onClick={() => slide(-1)}><ChevronLeft size={20} /></button>
      <button {...arrow} className={`${styles.arrow} ${styles.right}`} data-shown={more.right || undefined} onClick={() => slide(1)}><ChevronRight size={20} /></button>
    </div>
  );
}
