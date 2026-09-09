import { useCallback, useEffect, useRef, useState } from "react";

const STORAGE_KEY = "sidebar-width";

export function useResizableSidebar({ min = 220, max = 460, initial = 288 } = {}) {
  const [width, setWidth] = useState(() => {
    const stored = Number(localStorage.getItem(STORAGE_KEY));
    return stored >= min && stored <= max ? stored : initial;
  });
  const [isDragging, setIsDragging] = useState(false);
  const frameRef = useRef(null);
  const widthRef = useRef(width);

  const startDrag = useCallback((event) => {
    event.preventDefault();
    setIsDragging(true);
  }, []);

  useEffect(() => {
    if (!isDragging) return undefined;

    const handleMove = (event) => {
      const clientX = event.touches ? event.touches[0].clientX : event.clientX;
      const next = Math.min(max, Math.max(min, clientX));
      widthRef.current = next;

      if (frameRef.current) return;
      frameRef.current = requestAnimationFrame(() => {
        setWidth(widthRef.current);
        frameRef.current = null;
      });
    };

    const stopDrag = () => {
      setIsDragging(false);
      localStorage.setItem(STORAGE_KEY, String(widthRef.current));
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseup", stopDrag);
    window.addEventListener("touchmove", handleMove);
    window.addEventListener("touchend", stopDrag);

    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseup", stopDrag);
      window.removeEventListener("touchmove", handleMove);
      window.removeEventListener("touchend", stopDrag);
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    };
  }, [isDragging, min, max]);

  return { width, isDragging, startDrag };
}
