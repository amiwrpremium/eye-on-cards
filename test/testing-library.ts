import { cleanup } from '@testing-library/preact';
import { afterEach } from 'bun:test';

afterEach(() => {
  cleanup();
  localStorage.clear();
  delete document.documentElement.dataset['theme'];
  delete document.documentElement.dataset['fourColor'];
  document.documentElement.removeAttribute('style');
});
