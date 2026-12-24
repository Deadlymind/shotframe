"use client";
import { useEffect, useRef } from "react";

/**
 * The headline, painted like the sign over a shop: one line that is exactly as wide as the wall. The
 * same words are longer in German and shorter in Chinese, so the size is measured, not guessed.
 * The size in the style sheet fits the English words, so nothing moves when the page wakes up.
 */
export function Sign({ children }: { children: string }) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const sign = heading.current;
    if (!sign) return;
    let frame = 0;
    let room = 0;
    const words = document.createRange();
    const fit = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const { style } = sign;
        const { innerWidth: width, innerHeight: height } = window;
        style.fontSize = "";
        room = sign.clientWidth;
        words.selectNodeContents(sign);
        if (width <= 560 || (width <= 760 && height > 500)) {
          // Two lines on a phone held upright. Step down until the longest word and the line count fit.
          style.whiteSpace = "normal";
          for (let size = 18; size >= 7; size -= 0.25) {
            style.fontSize = `${size}vw`;
            const line = Number.parseFloat(getComputedStyle(sign).lineHeight);
            if (sign.scrollWidth <= sign.clientWidth && sign.clientHeight < line * 2.6) break;
          }
          return;
        }
        style.whiteSpace = "nowrap";
        const now = Number.parseFloat(getComputedStyle(sign).fontSize);
        const wanted = (now * room) / Math.max(1, words.getBoundingClientRect().width);
        if (wanted < width * 0.048) {
          style.whiteSpace = "normal";
          style.fontSize = `${Math.min(width * 0.068, height * 0.12)}px`;
        } else style.fontSize = `${Math.min(wanted, height * 0.2, width * 0.115)}px`;
      });
    };
    const resized = new ResizeObserver(() => {
      if (sign.clientWidth !== room) fit();
    });
    resized.observe(sign);
    // Another language replaces the words after the page has loaded.
    const reworded = new MutationObserver(fit);
    reworded.observe(sign, { characterData: true, childList: true, subtree: true });
    document.fonts.addEventListener("loadingdone", fit);
    window.addEventListener("resize", fit);
    fit();
    return () => {
      cancelAnimationFrame(frame);
      resized.disconnect();
      reworded.disconnect();
      document.fonts.removeEventListener("loadingdone", fit);
      window.removeEventListener("resize", fit);
    };
  }, []);

  return (
    <div className="sign-room">
      <h1 ref={heading} className="sign">
        {children}
      </h1>
    </div>
  );
}
