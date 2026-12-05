import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from 'react';

const STORAGE_KEY = 'rampflow_theme';

interface AdminThemeContextValue {
  isDark: boolean;
  toggleTheme: (event?: ReactMouseEvent | MouseEvent) => void;
  setTheme: (nextDark: boolean, event?: ReactMouseEvent | MouseEvent) => void;
}

const AdminThemeContext = createContext<AdminThemeContextValue>({
  isDark: true,
  toggleTheme: () => {},
  setTheme: () => {},
});

function syncDomTheme(nextDark: boolean) {
  if (typeof document === 'undefined') return;
  document.documentElement.classList.toggle('dark', nextDark);
  document.documentElement.style.colorScheme = nextDark ? 'dark' : 'light';
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', nextDark ? '#09090b' : '#fafafa');
  }
}

function readInitialDarkPreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'light') return false;
    if (stored === 'dark') return true;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  } catch {
    return true;
  }
}

export function AdminThemeProvider({ children }: { children: ReactNode }) {
  const [isDark, setIsDark] = useState<boolean>(readInitialDarkPreference);

  useEffect(() => {
    syncDomTheme(isDark);
  }, [isDark]);

  const applyThemeWithAnimation = useCallback(
    (nextDark: boolean, event?: ReactMouseEvent | MouseEvent) => {
      const commit = () => {
        setIsDark(nextDark);
        syncDomTheme(nextDark);
        try {
          window.localStorage.setItem(STORAGE_KEY, nextDark ? 'dark' : 'light');
        } catch {}
      };

      const docWithTransition = document as Document & {
        startViewTransition?: (update: () => void) => { ready?: Promise<void> };
      };

      if (
        typeof document === 'undefined' ||
        typeof docWithTransition.startViewTransition !== 'function' ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        commit();
        return;
      }

      const x =
        event && typeof event.clientX === 'number' ? event.clientX : window.innerWidth / 2;
      const y =
        event && typeof event.clientY === 'number' ? event.clientY : window.innerHeight / 2;

      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y),
      );

      const transition = docWithTransition.startViewTransition(commit);

      if (transition?.ready) {
        void transition.ready.then(() => {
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
            },
          );
        });
      }
    },
    [],
  );

  const toggleTheme = useCallback(
    (event?: ReactMouseEvent | MouseEvent) => {
      applyThemeWithAnimation(!isDark, event);
    },
    [isDark, applyThemeWithAnimation],
  );

  const setTheme = useCallback(
    (nextDark: boolean, event?: ReactMouseEvent | MouseEvent) => {
      applyThemeWithAnimation(nextDark, event);
    },
    [applyThemeWithAnimation],
  );

  return (
    <AdminThemeContext.Provider value={{ isDark, toggleTheme, setTheme }}>
      {children}
    </AdminThemeContext.Provider>
  );
}

export function useAdminTheme() {
  return useContext(AdminThemeContext);
}

export function AdminThemeToggle({ className = '' }: { className?: string }) {
  const { isDark, toggleTheme } = useAdminTheme();

  return (
    <button
      type="button"
      onClick={(event) => toggleTheme(event)}
      className={`admin-theme-toggle${className ? ` ${className}` : ''}`}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      aria-pressed={isDark}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {isDark ? (
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2" />
          <path d="M12 20v2" />
          <path d="m4.93 4.93 1.41 1.41" />
          <path d="m17.66 17.66 1.41 1.41" />
          <path d="M2 12h2" />
          <path d="M20 12h2" />
          <path d="m6.34 17.66-1.41 1.41" />
          <path d="m19.07 4.93-1.41 1.41" />
        </svg>
      ) : (
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      )}
    </button>
  );
}
