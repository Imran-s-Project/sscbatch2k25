"use client";
import { useEffect, useRef } from "react";

/**
 * For a menu that scrolls sideways on a phone: after each navigation, centre the current item so nobody has to hunt
 * for it. Put the returned ref on the scrolling element (it must be `position: relative`). `ready` is true once the
 * menu is on screen, since a menu that is still loading has nothing to scroll to.
 */
export function useScrollToCurrent<T extends HTMLElement>(key: string, ready: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const bar = ref.current;
    const current = bar?.querySelector<HTMLElement>('[aria-current="page"]');
    if (bar && current) bar.scrollLeft = current.offsetLeft - (bar.clientWidth - current.offsetWidth) / 2;
  }, [key, ready]);
  return ref;
}
