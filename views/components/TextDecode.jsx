import { useEffect, useState } from 'react';

const DECODE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#$%&*';
const TICK_INTERVAL_MS = 34; // 0.5x of a 60fps scramble cadence while preserving durationMs

/**
 * Decodes hero heading text left-to-right on mount after SSR hydration.
 * Keeps initial render identical to SSR output and respects prefers-reduced-motion.
 */
export default function TextDecode({ text, durationMs = 600 }) {
  const [displayText, setDisplayText] = useState(text);

  useEffect(() => {
    setDisplayText(text);

    if (typeof window === 'undefined') {
      return undefined;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return undefined;
    }

    let frameId = null;
    const startedAt = performance.now();
    let lastTickAt = -Infinity;
    const chars = Array.from(text);

    function step(now) {
      const elapsed = now - startedAt;
      const progress = Math.min(1, elapsed / durationMs);

      if (progress >= 1) {
        setDisplayText(text);
        return;
      }

      if (now - lastTickAt >= TICK_INTERVAL_MS) {
        lastTickAt = now;
        const resolvedCount = Math.floor(progress * chars.length);

        const nextText = chars
          .map((char, index) => {
            if (char === ' ') {
              return ' ';
            }
            if (index < resolvedCount) {
              return char;
            }
            const glyphIndex = Math.floor(Math.random() * DECODE_GLYPHS.length);
            return DECODE_GLYPHS[glyphIndex];
          })
          .join('');

        setDisplayText(nextText);
      }

      frameId = requestAnimationFrame(step);
    }

    frameId = requestAnimationFrame(step);

    return () => {
      if (frameId !== null) {
        cancelAnimationFrame(frameId);
      }
    };
  }, [text, durationMs]);

  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{displayText}</span>
    </>
  );
}
