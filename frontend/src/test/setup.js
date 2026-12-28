import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

// Pages are loaded on demand, and the first import of one can be slow
configure({ asyncUtilTimeout: 5000 });

// No test opens a real connection. test/live.test.jsx plays the server with this.
vi.mock('socket.io-client', () => ({
  io: vi.fn(() => ({ on: vi.fn(), connect: vi.fn(), disconnect: vi.fn() })),
}));

// jsdom has no layout, so these exist but do nothing useful
window.scrollTo = () => {};
window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function close() {
    this.open = false;
    this.dispatchEvent(new Event('close'));
  };
}

beforeEach(() => {
  // A test that forgets to describe an answer fails, and never reaches the network
  vi.stubGlobal('fetch', () => Promise.reject(new Error('Unexpected request')));
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});
Element.prototype.getAnimations ??= () => [];
window.ResizeObserver ??= class {
  observe() {}
  disconnect() {}
};
