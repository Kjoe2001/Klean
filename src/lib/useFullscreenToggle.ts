'use client';
import { useCallback, useEffect, useState, type RefObject } from 'react';

/**
 * Toggles the Fullscreen API on a given element ref (e.g. an embedded studio
 * iframe) rather than navigating away — keeps postMessage-injected state
 * (brand kit, auth bridge) intact, unlike opening the tool in a new tab.
 */
export function useFullscreenToggle(ref: RefObject<HTMLElement | null>) {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    const doc = document as any;
    setSupported(!!(doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled));
    const onChange = () => {
      const el = (document.fullscreenElement || doc.webkitFullscreenElement) as HTMLElement | null;
      setIsFullscreen(!!el && el === ref.current);
    };
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
    };
  }, [ref]);

  const toggle = useCallback(() => {
    const el = ref.current as any;
    if (!el) return;
    const doc = document as any;
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      doc.exitFullscreen ? doc.exitFullscreen() : doc.webkitExitFullscreen?.();
    } else {
      const request = el.requestFullscreen ? el.requestFullscreen() : el.webkitRequestFullscreen?.();
      request?.catch?.(() => {});
    }
  }, [ref]);

  return { isFullscreen, supported, toggle };
}
