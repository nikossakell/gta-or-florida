import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { MusicToggle } from '../src/daily-drive/components/MusicToggle.tsx';
import { startMusic } from '../src/daily-drive/lib/music.ts';

// jsdom has no media playback: emulate it with the events a browser would fire.
const play = vi.fn(function (this: HTMLMediaElement) {
  this.dispatchEvent(new Event('playing'));
  return Promise.resolve();
});
const pause = vi.fn(function (this: HTMLMediaElement) {
  this.dispatchEvent(new Event('pause'));
});

describe('background music', () => {
  beforeAll(() => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pause);
    startMusic();
  });
  afterAll(() => vi.restoreAllMocks());

  it('starts on the first interaction elsewhere, and the toggle turns it off and on again', () => {
    render(<MusicToggle variant="text" />);
    const toggle = screen.getByRole('button', { name: 'MUSIC' });
    // Nothing plays (or downloads) before the visitor interacts with the page.
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(play).not.toHaveBeenCalled();

    act(() => {
      fireEvent.keyDown(document.body, { key: 'Enter' });
    });
    expect(play).toHaveBeenCalledTimes(1);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('ON')).toHaveAttribute('data-shown', 'true');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('OFF')).toHaveAttribute('data-shown', 'true');
    expect(screen.getByText('ON')).toHaveAttribute('data-shown', 'false');
    expect(localStorage.getItem('gof:v1:music')).toBe('off');

    // Turned off: later interactions don't restart it.
    act(() => {
      fireEvent.keyDown(document.body, { key: 'g' });
    });
    expect(play).toHaveBeenCalledTimes(1);

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem('gof:v1:music')).toBe('on');
  });

  it('the icon variant is a labelled toggle', () => {
    render(<MusicToggle />);
    expect(screen.getByRole('button', { name: 'Music' })).toHaveAttribute('aria-pressed');
  });
});
