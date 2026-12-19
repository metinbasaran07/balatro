import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface CardTooltipPortalProps {
  anchorRef: React.RefObject<HTMLElement | null>;
  visible: boolean;
  preferredSide?: 'top' | 'bottom';
  preferredAlign?: 'center' | 'left' | 'right';
  gap?: number;
  onDismiss?: () => void;
  children: React.ReactNode;
}

export const CardTooltipPortal: React.FC<CardTooltipPortalProps> = ({
  anchorRef,
  visible,
  preferredSide = 'top',
  preferredAlign = 'center',
  gap = 10,
  onDismiss,
  children,
}) => {
  const tipRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ left: number; top: number; ready: boolean }>({
    left: 0,
    top: 0,
    ready: false,
  });

  useEffect(() => {
    if (!visible || !onDismiss) return;
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (anchorRef.current && target && !anchorRef.current.contains(target)) {
        onDismiss();
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [visible, onDismiss, anchorRef]);

  useLayoutEffect(() => {
    if (!visible) {
      setCoords((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }

    const updatePosition = () => {
      const anchorEl = anchorRef.current;
      const tipEl = tipRef.current;
      if (!anchorEl || !tipEl) return;

      const a = anchorEl.getBoundingClientRect();
      const t = tipEl.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const rootStyle = getComputedStyle(document.documentElement);
      const parseInset = (name: string) => parseFloat(rootStyle.getPropertyValue(name)) || 0;
      const sat = parseInset('--sat');
      const sab = parseInset('--sab');
      const sal = parseInset('--sal');
      const sar = parseInset('--sar');
      const minLeft = sal + 8;
      const maxRight = vw - sar - 8;
      const minTop = sat + 8;
      const maxBottom = vh - sab - 8;

      let left: number;
      if (preferredAlign === 'left') {
        left = a.left;
      } else if (preferredAlign === 'right') {
        left = a.right - t.width;
      } else {
        left = a.left + a.width / 2 - t.width / 2;
      }
      left = Math.max(minLeft, Math.min(maxRight - t.width, left));

      const topIfAbove = a.top - t.height - gap;
      const topIfBelow = a.bottom + gap;

      let top: number;
      if (preferredSide === 'bottom') {
        if (topIfBelow + t.height <= maxBottom) {
          top = topIfBelow;
        } else if (topIfAbove >= minTop) {
          top = topIfAbove;
        } else {
          top = Math.max(minTop, maxBottom - t.height);
        }
      } else {
        if (topIfAbove >= minTop) {
          top = topIfAbove;
        } else if (topIfBelow + t.height <= maxBottom) {
          top = topIfBelow;
        } else {
          top = minTop;
        }
      }

      setCoords({ left: Math.round(left), top: Math.round(top), ready: true });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [visible, anchorRef, preferredSide, preferredAlign, gap, children]);

  if (!visible || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={tipRef}
      style={{
        position: 'fixed',
        left: `${coords.left}px`,
        top: `${coords.top}px`,
        maxWidth: 'calc(100vw - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px) - 16px)',
        maxHeight: 'calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px) - 16px)',
        opacity: coords.ready ? 1 : 0,
        zIndex: 120,
      }}
      className="pointer-events-none select-none overflow-y-auto"
    >
      {children}
    </div>,
    document.body
  );
};
