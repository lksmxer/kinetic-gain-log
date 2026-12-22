import { isNativeApp } from "@/lib/nativeOAuth";

export interface SwRegistrationEnv {
  isProd: boolean;
  isNative: boolean;
  hasServiceWorker: boolean;
  protocol?: string;
}

export function shouldRegisterServiceWorker(env: SwRegistrationEnv): boolean {
  return (
    env.isProd &&
    !env.isNative &&
    env.hasServiceWorker &&
    (env.protocol === "https:" || env.protocol === "http:")
  );
}

export function registerPwaServiceWorker(): void {
  if (typeof window === "undefined" || typeof navigator === "undefined") return;
  if (
    !shouldRegisterServiceWorker({
      isProd: import.meta.env.PROD,
      isNative: isNativeApp(),
      hasServiceWorker: "serviceWorker" in navigator,
      protocol: window.location.protocol,
    })
  ) {
    return;
  }

  const register = () => {
    void navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" }).catch(() => undefined);
  };

  if (document.readyState === "complete") {
    register();
  } else {
    window.addEventListener("load", register, { once: true });
  }
}
