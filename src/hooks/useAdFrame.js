import { useEffect, useRef, useState } from "react";

// How long an ad frame gets to fill before it is treated as unfilled.
const CHECK_MS = 3500;
const MAX_GROW = 520;

/**
 * Mounts one ad document in a real (same-origin, unsandboxed) iframe once it
 * nears the viewport, then reports whether anything actually landed inside.
 * Ad networks refuse sandboxed frames and serve nothing when the site isn't
 * approved, so an unfilled slot is collapsed instead of leaving a blank box.
 * With `grow` the frame resizes to the ad's own height instead of clipping it.
 */
export function useAdFrame(html, frameStyle, grow = false, minHeight = 0) {
  const holderRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    const el = holderRef.current;
    if (!el || visible) return undefined;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  useEffect(() => {
    const el = holderRef.current;
    if (!el || !visible) return undefined;

    const frame = document.createElement("iframe");
    frame.title = "Advertisement";
    frame.setAttribute("scrolling", "no");
    frame.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
    frame.style.cssText = frameStyle;
    el.appendChild(frame);

    const doc = frame.contentDocument;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();
    }

    const fit = () => {
      const body = frame.contentDocument?.body;
      if (!body) return;
      if (grow) {
        const height = Math.min(MAX_GROW, Math.max(minHeight, body.scrollHeight || 0));
        if (height > 0 && Math.abs(height - frame.offsetHeight) > 4) frame.style.height = `${height}px`;
      }
      const filled = !!body.querySelector("iframe, img, ins, a") || body.textContent.trim().length > 0;
      setEmpty(!filled);
    };

    // Timed fits only — observing the body would loop, because sizing the frame
    // resizes the very element being watched.
    const timers = [400, 1200, 2400, CHECK_MS, 6000].map((ms) => setTimeout(fit, ms));

    return () => {
      timers.forEach(clearTimeout);
      frame.remove();
    };
  }, [visible, html, frameStyle, grow, minHeight]);

  return { holderRef, visible, empty };
}

export default useAdFrame;