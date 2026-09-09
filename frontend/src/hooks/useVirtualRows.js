import { useEffect, useRef, useState } from "react";

// Renders only the rows visible in the viewport (plus overscan) instead
// of the whole table at once. This is what keeps scrolling smooth for
// files with thousands of rows and dozens of columns — the DOM never
// holds more than a couple dozen <tr>-equivalents regardless of how
// much data has been loaded.
export function useVirtualRows({ rowHeight, total, overscan = 6 }) {
  const containerRef = useRef(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);
  const frameRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const updateHeight = () => setViewportHeight(el.clientHeight);
    updateHeight();

    const resizeObserver = new ResizeObserver(updateHeight);
    resizeObserver.observe(el);

    const handleScroll = () => {
      if (frameRef.current) return;
      frameRef.current = requestAnimationFrame(() => {
        setScrollTop(el.scrollTop);
        frameRef.current = null;
      });
    };
    el.addEventListener("scroll", handleScroll);

    return () => {
      resizeObserver.disconnect();
      el.removeEventListener("scroll", handleScroll);
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, []);

  const startIndex = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const visibleCount = Math.ceil(viewportHeight / rowHeight) + overscan * 2;
  const endIndex = Math.min(total, startIndex + visibleCount);

  return { containerRef, startIndex, endIndex, totalHeight: total * rowHeight };
}
