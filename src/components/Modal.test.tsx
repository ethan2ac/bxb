// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Modal } from './Modal';

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

const page = (first: boolean, second = false) => (
  <>
    <button>Opener</button>
    <Modal open={first} onClose={() => {}} title="First">Form</Modal>
    <Modal open={second} onClose={() => {}} title="Second"><input autoFocus aria-label="Field" /></Modal>
  </>
);

function setup() {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.appendChild(root);
  const { rerender } = render(page(false), { container: root });
  screen.getByText('Opener').focus();
  return { root, rerender };
}

test('focus moves into the pop-up and back to the opener', () => {
  const { root, rerender } = setup();
  rerender(page(true));
  expect(screen.getByRole('dialog').contains(document.activeElement)).toBe(true);
  expect(root.inert).toBe(true);
  rerender(page(false));
  expect(root.inert).toBe(false);
  expect(document.activeElement).toBe(screen.getByText('Opener'));
});

test('an autofocus field keeps focus, and the opener still gets it back', () => {
  const { rerender } = setup();
  rerender(page(false, true));
  expect(document.activeElement).toBe(screen.getByLabelText('Field'));
  rerender(page(false));
  expect(document.activeElement).toBe(screen.getByText('Opener'));
});

test('the page stays off until the last pop-up closes, whichever closes first', () => {
  const { root, rerender } = setup();
  rerender(page(true));
  rerender(page(true, true));
  rerender(page(false, true));
  expect(root.inert).toBe(true);
  rerender(page(false));
  expect(root.inert).toBe(false);
});
