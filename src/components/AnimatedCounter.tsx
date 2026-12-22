import { useEffect, useRef, useState } from 'react';

// In-memory session-level state (persists across internal navigation, resets on full browser reload)
const sessionAnimatedSet = new Set<string>();

interface AnimatedCounterProps {
  valueStr: string;
  className?: string;
  duration?: number;
  sessionKey?: string;
}

export function AnimatedCounter({
  valueStr,
  className = '',
  duration = 2000,
  sessionKey,
}: AnimatedCounterProps) {
  const key = sessionKey ?? valueStr;
  const getZeroValue = (_val: string) => '0';

  const hasAnimated = sessionAnimatedSet.has(key);
  const [displayValue, setDisplayValue] = useState(hasAnimated ? valueStr : getZeroValue(valueStr));
  const elementRef = useRef<HTMLElement>(null);
  const hasStartedRef = useRef(hasAnimated);

  useEffect(() => {
    if (sessionAnimatedSet.has(key)) {
      setDisplayValue(valueStr);
      return;
    }

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      sessionAnimatedSet.add(key);
      setDisplayValue(valueStr);
      return;
    }

    let rafId: number | null = null;
    let isCancelled = false;

    const runAnimation = () => {
      if (hasStartedRef.current || isCancelled) return;
      hasStartedRef.current = true;

      let target = 0;
      let formatter = (v: number) => Math.round(v).toString();

      if (valueStr === '35+') {
        target = 35;
        formatter = (v) => Math.round(v) + '+';
      } else if (valueStr === '20+') {
        target = 20;
        formatter = (v) => Math.round(v) + '+';
      } else if (valueStr === '37') {
        target = 37;
        formatter = (v) => Math.round(v).toString();
      } else if (valueStr === '338') {
        target = 338;
        formatter = (v) => Math.round(v).toString();
      } else if (valueStr === '356K+') {
        target = 356000;
        formatter = (v) => (v >= 1000 ? (v / 1000).toFixed(0) + 'K+' : Math.round(v).toString());
      } else if (valueStr === '1.2K+') {
        target = 1200;
        formatter = (v) => (v >= 1000 ? (v / 1000).toFixed(1) + 'K+' : Math.round(v).toString());
      } else if (valueStr.endsWith('K+')) {
        const baseNum = parseFloat(valueStr.replace(/[^0-9.]/g, ''));
        target = isNaN(baseNum) ? 356000 : baseNum * 1000;
        formatter = (v) => (v >= 1000 ? (v / 1000).toFixed(1) + 'K+' : Math.round(v).toString());
      } else {
        const num = parseFloat(valueStr.replace(/[^0-9.]/g, ''));
        target = isNaN(num) ? 0 : num;
        formatter = (v) => Math.round(v).toString();
      }

      const startTime = performance.now();

      const updateCounter = (currentTime: number) => {
        if (isCancelled) return;
        const elapsed = currentTime - startTime;
        const progress = Math.min(1, elapsed / duration);
        const easeProgress = 1 - Math.pow(1 - progress, 3);
        const currentVal = target * easeProgress;

        if (progress < 1) {
          setDisplayValue(formatter(currentVal));
          rafId = requestAnimationFrame(updateCounter);
        } else {
          sessionAnimatedSet.add(key);
          setDisplayValue(valueStr);
        }
      };

      rafId = requestAnimationFrame(updateCounter);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (
          entry.isIntersecting &&
          entry.boundingClientRect.width > 0 &&
          entry.boundingClientRect.height > 0
        ) {
          runAnimation();
          observer.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: '50px' }
    );

    if (elementRef.current) {
      observer.observe(elementRef.current);
      const rect = elementRef.current.getBoundingClientRect();
      if (
        rect.width > 0 &&
        rect.height > 0 &&
        rect.top < window.innerHeight &&
        rect.bottom > 0
      ) {
        runAnimation();
        observer.disconnect();
      }
    }

    return () => {
      isCancelled = true;
      observer.disconnect();
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      if (!sessionAnimatedSet.has(key)) {
        hasStartedRef.current = false;
      }
    };
  }, [valueStr, duration, key]);

  return (
    <span ref={elementRef as React.RefObject<HTMLSpanElement>} className={className}>
      {displayValue}
    </span>
  );
}
