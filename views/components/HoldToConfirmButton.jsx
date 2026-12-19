import { useEffect, useRef, useState } from 'react';

const HOLD_DURATION_MS = 850;

/**
 * Button that requires pressing and holding (pointer or Space/Enter key) to confirm removal.
 * Shows an inline left-to-right fill bar during the hold and a brief hint on early release.
 */
export default function HoldToConfirmButton({
  label = 'Remove',
  holdingLabel = 'Hold…',
  ariaLabel = 'Hold to remove selected file',
  onConfirm,
  onEarlyRelease,
  className = '',
}) {
  const frameRef = useRef(null);
  const startTimeRef = useRef(null);
  const holdingRef = useRef(false);
  const completedRef = useRef(false);

  const [isHolding, setIsHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const hintTimeoutRef = useRef(null);

  function stopHold({ resetHint = false } = {}) {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }
    const wasHolding = holdingRef.current;
    const completed = completedRef.current;
    holdingRef.current = false;
    startTimeRef.current = null;
    setIsHolding(false);
    setHoldProgress(0);

    if (resetHint && hintTimeoutRef.current !== null) {
      clearTimeout(hintTimeoutRef.current);
      hintTimeoutRef.current = null;
      setShowHint(false);
    }

    if (wasHolding && !completed) {
      setShowHint(true);
      onEarlyRelease?.();
      if (hintTimeoutRef.current !== null) {
        clearTimeout(hintTimeoutRef.current);
      }
      hintTimeoutRef.current = setTimeout(() => {
        hintTimeoutRef.current = null;
        setShowHint(false);
      }, 1500);
    }
  }

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
      }
      if (hintTimeoutRef.current !== null) {
        clearTimeout(hintTimeoutRef.current);
      }
    };
  }, []);

  function startHold() {
    if (holdingRef.current) {
      return;
    }
    if (hintTimeoutRef.current !== null) {
      clearTimeout(hintTimeoutRef.current);
      hintTimeoutRef.current = null;
    }
    setShowHint(false);
    completedRef.current = false;
    holdingRef.current = true;
    startTimeRef.current = performance.now();
    setIsHolding(true);

    function tick(now) {
      if (!holdingRef.current || startTimeRef.current === null) {
        return;
      }
      const elapsed = now - startTimeRef.current;
      const ratio = Math.min(1, elapsed / HOLD_DURATION_MS);
      setHoldProgress(ratio);

      if (ratio >= 1) {
        completedRef.current = true;
        holdingRef.current = false;
        frameRef.current = null;
        setIsHolding(false);
        setHoldProgress(0);
        onConfirm?.();
        return;
      }

      frameRef.current = requestAnimationFrame(tick);
    }

    frameRef.current = requestAnimationFrame(tick);
  }

  function handlePointerDown(event) {
    if (event.button !== undefined && event.button !== 0) {
      return;
    }
    event.currentTarget.setPointerCapture?.(event.pointerId);
    startHold();
  }

  function handleKeyDown(event) {
    if (event.repeat) {
      return;
    }
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      startHold();
    }
  }

  function handleKeyUp(event) {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      stopHold();
    }
  }

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      title="Press and hold to remove"
      onPointerDown={handlePointerDown}
      onPointerUp={() => stopHold()}
      onPointerCancel={() => stopHold()}
      onLostPointerCapture={() => stopHold()}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={() => stopHold({ resetHint: true })}
      className={`relative overflow-hidden select-none touch-none ${className}`}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-0 left-0 bg-soft-icon transition-opacity duration-100 motion-reduce:transition-none"
        style={{
          width: `${(holdProgress * 100).toFixed(1)}%`,
          opacity: isHolding ? 1 : 0,
        }}
      />
      <span
        aria-hidden="true"
        className="absolute bottom-0 left-0 h-[3px] bg-primary"
        style={{
          width: `${(holdProgress * 100).toFixed(1)}%`,
          opacity: isHolding ? 1 : 0,
        }}
      />
      <span className="relative z-10 pointer-events-none">
        {isHolding ? holdingLabel : showHint ? 'Hold to remove' : label}
      </span>
    </button>
  );
}
