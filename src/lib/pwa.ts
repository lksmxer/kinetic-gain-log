import { isNativeApp } from "@/lib/nativeOAuth";

export interface SwRegistrationEnv {
  isProd: boolean;
  isNative: boolean;
  hasServiceWorker: boolean;
  protocol?: string;
}

export interface SwWorkerLike {
  state?: string;
  postMessage: (message: unknown) => void;
  addEventListener?: (type: string, listener: () => void) => void;
}

export interface SwRegistrationLike {
  waiting: SwWorkerLike | null;
  installing: SwWorkerLike | null;
  addEventListener: (type: string, listener: () => void) => void;
  update?: () => Promise<unknown>;
}

export interface SwContainerLike {
  controller: unknown;
  addEventListener: (type: string, listener: () => void) => void;
}

export function shouldRegisterServiceWorker(env: SwRegistrationEnv): boolean {
  return (
    env.isProd &&
    !env.isNative &&
    env.hasServiceWorker &&
    (env.protocol === "https:" || env.protocol === "http:")
  );
}

export function attachSwUpdateFlow(
  registration: SwRegistrationLike,
  swContainer: SwContainerLike,
  onUpdateReady: (applyUpdate: () => void) => void,
  onReload: () => void
): () => void {
  let reloadRequested = false;
  let reloading = false;
  let notifiedWorker: SwWorkerLike | null = null;

  const notify = (worker: SwWorkerLike | null) => {
    if (!worker || !swContainer.controller || notifiedWorker === worker) return;
    notifiedWorker = worker;
    onUpdateReady(() => {
      reloadRequested = true;
      worker.postMessage({ type: "SKIP_WAITING" });
    });
  };

  const handleUpdateFound = () => {
    const installing = registration.installing;
    if (!installing) return;
    const onStateChange = () => {
      if (installing.state === "installed") {
        notify(registration.waiting ?? installing);
      }
    };
    if (installing.state === "installed") {
      onStateChange();
    } else {
      installing.addEventListener?.("statechange", onStateChange);
    }
  };

  const handleControllerChange = () => {
    if (reloadRequested && !reloading) {
      reloading = true;
      onReload();
    }
  };

  if (registration.waiting) {
    notify(registration.waiting);
  }
  registration.addEventListener("updatefound", handleUpdateFound);
  swContainer.addEventListener("controllerchange", handleControllerChange);

  return () => {
    // Listeners follow the registration/container lifetime in production.
  };
}

export function registerPwaServiceWorker(
  onUpdateReady?: (applyUpdate: () => void) => void
): () => void {
  if (typeof window === "undefined" || typeof navigator === "undefined") return () => {};
  if (
    !shouldRegisterServiceWorker({
      isProd: import.meta.env.PROD,
      isNative: isNativeApp(),
      hasServiceWorker: "serviceWorker" in navigator,
      protocol: window.location.protocol,
    })
  ) {
    return () => {};
  }

  let disposed = false;
  let detachVisibility: (() => void) | null = null;

  const register = () => {
    void navigator.serviceWorker
      .register("./sw.js", { updateViaCache: "none" })
      .then((registration) => {
        if (disposed) return;
        if (onUpdateReady) {
          attachSwUpdateFlow(
            registration,
            navigator.serviceWorker,
            onUpdateReady,
            () => window.location.reload()
          );
        }
        const onVisibilityChange = () => {
          if (document.visibilityState === "visible") {
            void registration.update().catch(() => undefined);
          }
        };
        document.addEventListener("visibilitychange", onVisibilityChange);
        detachVisibility = () => document.removeEventListener("visibilitychange", onVisibilityChange);
      })
      .catch(() => undefined);
  };

  if (document.readyState === "complete") {
    register();
  } else {
    window.addEventListener("load", register, { once: true });
  }

  return () => {
    disposed = true;
    window.removeEventListener("load", register);
    detachVisibility?.();
  };
}
