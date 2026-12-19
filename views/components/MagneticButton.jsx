import { useEffect, useRef, useState } from 'react';

const DEFAULT_PROXIMITY_RADIUS = 90;

/**
 * Primary action button with wide-proximity magnetic pull and playful spring physics.
 * Respects prefers-reduced-motion and resets cleanly when pointer leaves the proximity zone.
 */
export default function MagneticButton({
  children,
  className = '',
  maxOffsetX = 18,
  maxOffsetY = 12,
  proximityRadius = DEFAULT_PROXIMITY_RADIUS,
  type = 'button',
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onBlur,
  style,
  ...props
}) {
  const buttonRef = useRef(null);
  const offsetRef = useRef({ x: 0, y: 0, active: false });
  const [offset, setOffset] = useState({ x: 0, y: 0, active: false });
  const [isPressed, setIsPressed] = useState(false);

  function updateOffset(next) {
    const prev = offsetRef.current;
    if (
      Math.abs(prev.x - next.x) < 0.05 &&
      Math.abs(prev.y - next.y) < 0.05 &&
      prev.active === next.active
    ) {
      return;
    }
    offsetRef.current = next;
    setOffset(next);
  }

  function resetOffset() {
    setIsPressed(false);
    updateOffset({ x: 0, y: 0, active: false });
  }

  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    function handleWindowPointerMove(event) {
      if (event.pointerType !== 'mouse' || reducedMotion.matches) {
        return;
      }

      const node = buttonRef.current;
      if (!node) {
        return;
      }

      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        return;
      }

      // Measure against resting button center so current pull doesn't cause edge jitter.
      const restCenterX = rect.left + rect.width / 2 - offsetRef.current.x;
      const restCenterY = rect.top + rect.height / 2 - offsetRef.current.y;
      const dx = event.clientX - restCenterX;
      const dy = event.clientY - restCenterY;

      const zoneHalfW = rect.width / 2 + proximityRadius;
      const zoneHalfH = rect.height / 2 + proximityRadius;
      const normDist = Math.hypot(dx / zoneHalfW, dy / zoneHalfH);

      if (normDist > 1) {
        if (offsetRef.current.active) {
          resetOffset();
        }
        return;
      }

      const falloff = normDist <= 0.65 ? 1 : Math.max(0, 1 - (normDist - 0.65) / 0.35);
      const nx = Math.max(-1, Math.min(1, dx / zoneHalfW));
      const ny = Math.max(-1, Math.min(1, dy / zoneHalfH));

      updateOffset({
        x: nx * maxOffsetX * falloff,
        y: ny * maxOffsetY * falloff,
        active: true,
      });
    }

    window.addEventListener('pointermove', handleWindowPointerMove, { passive: true });
    window.addEventListener('blur', resetOffset);
    document.addEventListener('mouseleave', resetOffset);

    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('blur', resetOffset);
      document.removeEventListener('mouseleave', resetOffset);
    };
  }, [maxOffsetX, maxOffsetY, proximityRadius]);

  const rotationDeg = offset.x * 0.14;
  const scale = isPressed ? 0.96 : offset.active ? 1.04 : 1;

  return (
    <button
      ref={buttonRef}
      type={type}
      onPointerDown={(event) => {
        setIsPressed(true);
        onPointerDown?.(event);
      }}
      onPointerUp={(event) => {
        setIsPressed(false);
        onPointerUp?.(event);
      }}
      onPointerCancel={(event) => {
        resetOffset();
        onPointerCancel?.(event);
      }}
      onBlur={(event) => {
        resetOffset();
        onBlur?.(event);
      }}
      style={{
        ...style,
        transform: `translate3d(${offset.x.toFixed(2)}px, ${offset.y.toFixed(2)}px, 0) rotate(${rotationDeg.toFixed(2)}deg) scale(${scale})`,
        transition: offset.active
          ? 'transform 95ms cubic-bezier(0.22, 1, 0.36, 1), background-color 150ms ease'
          : 'transform 460ms cubic-bezier(0.34, 1.56, 0.64, 1), background-color 150ms ease',
      }}
      className={`motion-reduce:transform-none! motion-reduce:transition-none ${className}`}
      {...props}
    >
      <span
        className="inline-flex items-center justify-center pointer-events-none motion-reduce:transform-none!"
        style={{
          transform: `translate3d(${(offset.x * 0.45).toFixed(2)}px, ${(offset.y * 0.45).toFixed(2)}px, 0)`,
          transition: offset.active
            ? 'transform 95ms cubic-bezier(0.22, 1, 0.36, 1)'
            : 'transform 460ms cubic-bezier(0.34, 1.56, 0.64, 1)',
        }}
      >
        {children}
      </span>
    </button>
  );
}
