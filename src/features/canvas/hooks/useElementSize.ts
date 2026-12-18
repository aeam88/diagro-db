"use client";

import {
  useCallback,
  useRef,
  useSyncExternalStore,
  type RefObject,
} from "react";

import type { Size } from "../camera";

const EMPTY_SIZE: Size = { width: 0, height: 0 };

/**
 * Mide un elemento con ResizeObserver sin usar setState en efectos,
 * siguiendo el patrón recomendado de useSyncExternalStore.
 */
export function useElementSize(
  ref: RefObject<HTMLElement | null>,
): Size {
  const cache = useRef<Size>(EMPTY_SIZE);

  const subscribe = useCallback(
    (onStoreChange: () => void) => {
      const element = ref.current;
      if (!element) return () => {};

      const measure = () => {
        const next = {
          width: element.clientWidth,
          height: element.clientHeight,
        };

        if (
          next.width !== cache.current.width ||
          next.height !== cache.current.height
        ) {
          cache.current = next;
          onStoreChange();
        }
      };

      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(element);
      return () => observer.disconnect();
    },
    [ref],
  );

  const getSnapshot = useCallback(() => cache.current, []);
  const getServerSnapshot = useCallback(() => EMPTY_SIZE, []);

  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
