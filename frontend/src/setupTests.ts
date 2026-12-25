import '@testing-library/jest-dom';

// Node 26 can expose an undefined localStorage instead of jsdom's storage.
if (!globalThis.localStorage) {
  const dom = (globalThis as typeof globalThis & { jsdom: { window: Window } }).jsdom;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: dom.window.localStorage,
  });
}
