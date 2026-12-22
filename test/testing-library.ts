import { cleanup } from '@testing-library/preact';
import { afterEach } from 'bun:test';

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset['theme'];
  document.documentElement.removeAttribute('style');
});
