import { describe, expect, test } from "bun:test";
import {
  attachSwUpdateFlow,
  shouldRegisterServiceWorker,
  type SwContainerLike,
  type SwRegistrationLike,
  type SwWorkerLike,
} from "./pwa";

describe("shouldRegisterServiceWorker", () => {
  test("returns true for production web on https and http", () => {
    expect(
      shouldRegisterServiceWorker({
        isProd: true,
        isNative: false,
        hasServiceWorker: true,
        protocol: "https:",
      })
    ).toBe(true);
    expect(
      shouldRegisterServiceWorker({
        isProd: true,
        isNative: false,
        hasServiceWorker: true,
        protocol: "http:",
      })
    ).toBe(true);
  });

  test("returns false in dev, native app, missing API, or unsupported protocol", () => {
    expect(
      shouldRegisterServiceWorker({
        isProd: false,
        isNative: false,
        hasServiceWorker: true,
        protocol: "https:",
      })
    ).toBe(false);
    expect(
      shouldRegisterServiceWorker({
        isProd: true,
        isNative: true,
        hasServiceWorker: true,
        protocol: "https:",
      })
    ).toBe(false);
    expect(
      shouldRegisterServiceWorker({
        isProd: true,
        isNative: false,
        hasServiceWorker: false,
        protocol: "https:",
      })
    ).toBe(false);
    expect(
      shouldRegisterServiceWorker({
        isProd: true,
        isNative: false,
        hasServiceWorker: true,
        protocol: "file:",
      })
    ).toBe(false);
    expect(
      shouldRegisterServiceWorker({
        isProd: true,
        isNative: false,
        hasServiceWorker: true,
        protocol: "capacitor:",
      })
    ).toBe(false);
  });
});

function createFakeSwHarness(controller: unknown) {
  const regListeners = new Map<string, Array<() => void>>();
  const containerListeners = new Map<string, Array<() => void>>();
  const registration: SwRegistrationLike = {
    waiting: null,
    installing: null,
    addEventListener(type, listener) {
      regListeners.set(type, [...(regListeners.get(type) ?? []), listener]);
    },
  };
  const container: SwContainerLike = {
    controller,
    addEventListener(type, listener) {
      containerListeners.set(type, [...(containerListeners.get(type) ?? []), listener]);
    },
  };
  return {
    registration,
    container,
    emitReg(type: string) {
      for (const fn of regListeners.get(type) ?? []) fn();
    },
    emitContainer(type: string) {
      for (const fn of containerListeners.get(type) ?? []) fn();
    },
  };
}

describe("attachSwUpdateFlow", () => {
  test("does not notify on first install when no controller exists", () => {
    const harness = createFakeSwHarness(null);
    harness.registration.waiting = { postMessage: () => {} };
    let notified = 0;

    attachSwUpdateFlow(
      harness.registration,
      harness.container,
      () => {
        notified += 1;
      },
      () => {}
    );

    expect(notified).toBe(0);
  });

  test("notifies for waiting worker, posts SKIP_WAITING, and reloads once on controllerchange", () => {
    const harness = createFakeSwHarness({ active: true });
    const messages: unknown[] = [];
    const waitingWorker: SwWorkerLike = {
      state: "installed",
      postMessage: (msg) => messages.push(msg),
    };
    harness.registration.waiting = waitingWorker;

    let applyFn: (() => void) | null = null;
    let reloads = 0;

    attachSwUpdateFlow(
      harness.registration,
      harness.container,
      (applyUpdate) => {
        applyFn = applyUpdate;
      },
      () => {
        reloads += 1;
      }
    );

    expect(applyFn).not.toBeNull();
    harness.emitContainer("controllerchange");
    expect(reloads).toBe(0);

    applyFn!();
    expect(messages).toEqual([{ type: "SKIP_WAITING" }]);

    harness.emitContainer("controllerchange");
    harness.emitContainer("controllerchange");
    expect(reloads).toBe(1);
  });

  test("notifies when updatefound finishes installing while controlled", () => {
    const harness = createFakeSwHarness({ active: true });
    let stateListener: (() => void) | null = null;
    const installingWorker: SwWorkerLike = {
      state: "installing",
      postMessage: () => {},
      addEventListener(type, listener) {
        if (type === "statechange") stateListener = listener;
      },
    };

    let notified = 0;
    attachSwUpdateFlow(
      harness.registration,
      harness.container,
      () => {
        notified += 1;
      },
      () => {}
    );

    harness.registration.installing = installingWorker;
    harness.emitReg("updatefound");
    expect(notified).toBe(0);

    installingWorker.state = "installed";
    harness.registration.waiting = installingWorker;
    stateListener?.();
    expect(notified).toBe(1);
  });
});
