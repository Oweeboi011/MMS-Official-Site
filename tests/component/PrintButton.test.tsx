import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import PrintButton from '../../src/frontend/components/PrintButton';

it('prints with folded sections open, then folds back only what it opened', async () => {
  const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
  const { container, unmount } = render(<div className="climb-main"><PrintButton /><details>Lessons</details><details open>Updates</details></div>);
  const [folded, open] = [...container.querySelectorAll('details')];
  fireEvent.click(screen.getByRole('button', { name: 'Print or save as PDF' }));
  await waitFor(() => expect(print).toHaveBeenCalledOnce());
  window.dispatchEvent(new Event('beforeprint'));
  window.dispatchEvent(new Event('beforeprint')); // some browsers send it twice
  expect([folded.open, open.open]).toEqual([true, true]);
  window.dispatchEvent(new Event('afterprint'));
  expect([folded.open, open.open]).toEqual([false, true]);
  unmount();
  window.dispatchEvent(new Event('beforeprint'));
  expect(folded.open).toBe(false);
  print.mockRestore();
});

it('waits for a poster that has not loaded yet, and prints even if it fails', async () => {
  const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
  const { container } = render(<div className="climb-page"><PrintButton /><img alt="Poster" src="/p.webp" loading="lazy" /></div>);
  const img = container.querySelector('img')!;
  let fail = () => {};
  Object.defineProperty(img, 'complete', { value: false });
  img.decode = () => new Promise((_, reject) => { fail = () => reject(new Error('gone')); });
  fireEvent.click(screen.getByRole('button', { name: 'Print or save as PDF' }));
  expect(img.loading).toBe('eager');
  expect(print).not.toHaveBeenCalled();
  fail();
  await waitFor(() => expect(print).toHaveBeenCalledOnce());
  print.mockRestore();
});
