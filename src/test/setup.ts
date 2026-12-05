import '@testing-library/jest-dom/vitest'

// jsdom has no ResizeObserver; TanStack Virtual needs one to measure rows.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver
