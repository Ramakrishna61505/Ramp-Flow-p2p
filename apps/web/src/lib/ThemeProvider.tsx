'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

interface ThemeContextType {
  isDark: boolean;
  toggleTheme: (e?: React.MouseEvent | MouseEvent) => void;
  setTheme: (isDark: boolean, e?: React.MouseEvent | MouseEvent) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  isDark: true,
  toggleTheme: () => {},
  setTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [isDark, setIsDark] = useState<boolean>(true);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('rampflow_theme');
      if (stored) {
        const isDarkStored = stored === 'dark';
        setIsDark(isDarkStored);
        document.documentElement.classList.toggle('dark', isDarkStored);
      } else {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        const initialDark = prefersDark ?? true;
        setIsDark(initialDark);
        document.documentElement.classList.toggle('dark', initialDark);
      }
    } catch {}
  }, []);

  const applyThemeWithAnimation = useCallback(
    (nextDark: boolean, e?: React.MouseEvent | MouseEvent) => {
      // Fallback: If View Transitions API is not supported or user prefers reduced motion
      if (
        typeof document === 'undefined' ||
        !('startViewTransition' in document) ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        setIsDark(nextDark);
        document.documentElement.classList.toggle('dark', nextDark);
        try {
          localStorage.setItem('rampflow_theme', nextDark ? 'dark' : 'light');
        } catch {}
        return;
      }

      // Calculate origin (x, y) coordinates from click event or center of screen
      let x = window.innerWidth / 2;
      let y = window.innerHeight / 2;

      if (e && typeof e.clientX === 'number') {
        x = e.clientX;
        y = e.clientY;
      }

      // Calculate maximum distance to the furthest viewport corner
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      const transition = document.startViewTransition(() => {
        setIsDark(nextDark);
        document.documentElement.classList.toggle('dark', nextDark);
        try {
          localStorage.setItem('rampflow_theme', nextDark ? 'dark' : 'light');
        } catch {}
      });

      if (transition?.ready) {
        transition.ready.then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 450,
              easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
              pseudoElement: '::view-transition-new(root)',
            }
          );
        });
      }
    },
    []
  );

  const toggleTheme = useCallback(
    (e?: React.MouseEvent | MouseEvent) => {
      applyThemeWithAnimation(!isDark, e);
    },
    [isDark, applyThemeWithAnimation]
  );

  const setTheme = useCallback(
    (nextDark: boolean, e?: React.MouseEvent | MouseEvent) => {
      applyThemeWithAnimation(nextDark, e);
    },
    [applyThemeWithAnimation]
  );

  return (
    <ThemeContext.Provider value={{ isDark, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
