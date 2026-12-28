import { useEffect, useRef, useState } from 'react';

/** Fades content up the first time it scrolls into view. */
const Reveal = ({ children, className = '' }) => {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShown(true);
        observer.disconnect();
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className={`transition duration-700 ease-out ${shown ? '' : 'translate-y-6 opacity-0'} ${className}`}
    >
      {children}
    </div>
  );
};

export default Reveal;
