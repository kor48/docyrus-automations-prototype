import "@testing-library/jest-dom";

class ResizeObserver {
  observe() {
    // no-op for jsdom tests
  }

  unobserve() {
    // no-op for jsdom tests
  }

  disconnect() {
    // no-op for jsdom tests
  }
}

globalThis.ResizeObserver = ResizeObserver as unknown as typeof globalThis.ResizeObserver;

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {
      // deprecated API shim for UI libraries
    },
    removeListener: () => {
      // deprecated API shim for UI libraries
    },
    addEventListener: () => {
      // modern API shim for UI libraries
    },
    removeEventListener: () => {
      // modern API shim for UI libraries
    },
    dispatchEvent: () => false
  })
});
