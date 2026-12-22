export const ACTIVE_VIEW_STORAGE_KEY = "kinetic-active-view";

const VALID_APP_ROUTES = new Set([
  "/",
  "/log",
  "/history",
  "/timer",
  "/progress",
  "/settings",
  "/data",
]);

export function isValidAppRoute(path: string): boolean {
  return VALID_APP_ROUTES.has(path);
}

export interface InitialRouteResolution {
  initialEntry: string;
  shouldClearHash: boolean;
}

export function resolveInitialRoute(
  hash: string,
  storedView: string | null,
  isStandaloneOrNative: boolean = false
): InitialRouteResolution {
  if (hash.startsWith("#/")) {
    const route = hash.slice(1);
    return {
      initialEntry: route,
      shouldClearHash: !route.startsWith("/auth-callback"),
    };
  }
  if (storedView && isValidAppRoute(storedView)) {
    return { initialEntry: storedView, shouldClearHash: false };
  }
  return { initialEntry: isStandaloneOrNative ? "/log" : "/", shouldClearHash: false };
}

export function readStoredActiveView(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(ACTIVE_VIEW_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function persistActiveView(pathname: string): void {
  if (typeof window === "undefined") return;
  if (pathname.startsWith("/auth-callback") || !isValidAppRoute(pathname)) return;
  try {
    window.sessionStorage.setItem(ACTIVE_VIEW_STORAGE_KEY, pathname);
  } catch {
    // Ignore storage errors (private mode / blocked storage)
  }
}
