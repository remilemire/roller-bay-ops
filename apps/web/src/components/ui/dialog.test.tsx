import { render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Dialog } from './dialog';

it('follows the keyboard without pulling manual scrolling back to the input', async () => {
  const viewport = Object.assign(new EventTarget(), {
    height: window.innerHeight,
    offsetTop: 0,
    scale: 1,
  });
  vi.stubGlobal('visualViewport', viewport);
  const { unmount } = render(
    <Dialog open title="Stock" onOpenChange={vi.fn()}>
      <input aria-label="Width" />
      <input aria-label="Length" />
    </Dialog>,
  );
  const dialog = screen.getByRole('dialog');
  const width = screen.getByLabelText('Width');
  const length = screen.getByLabelText('Length');
  width.scrollIntoView = vi.fn();
  length.scrollIntoView = vi.fn();
  width.focus();
  viewport.height = 320;
  viewport.dispatchEvent(new Event('resize'));
  await waitFor(() => expect(width.scrollIntoView).toHaveBeenCalledOnce());
  expect(dialog.style.getPropertyValue('--dialog-viewport-height')).toBe(
    '320px',
  );

  length.focus();
  await waitFor(() => expect(length.scrollIntoView).toHaveBeenCalledOnce());
  viewport.offsetTop = 80;
  viewport.dispatchEvent(new Event('scroll'));
  await waitFor(() =>
    expect(dialog.style.getPropertyValue('--dialog-viewport-top')).toBe('80px'),
  );
  expect(length.scrollIntoView).toHaveBeenCalledOnce();

  viewport.scale = 2;
  viewport.dispatchEvent(new Event('resize'));
  await waitFor(() =>
    expect(dialog.style.getPropertyValue('--dialog-viewport-height')).toBe(''),
  );
  expect(dialog.style.getPropertyValue('--dialog-viewport-top')).toBe('');
  expect(length.scrollIntoView).toHaveBeenCalledOnce();
  unmount();
  const schedule = vi.spyOn(window, 'requestAnimationFrame');
  viewport.dispatchEvent(new Event('resize'));
  expect(schedule).not.toHaveBeenCalled();
});
