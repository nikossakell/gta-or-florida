import { MUSIC_TOGGLE_ATTR, setMusic, useMusic } from '../lib/music.ts';

function NoteIcon({ off }: { off: boolean }) {
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true">
      <path d="M3.4 8V1.9L8.4 1v5.6" fill="none" stroke="currentColor" strokeWidth="1.2" />
      <rect x="1" y="6.4" width="3" height="2.6" fill="currentColor" />
      <rect x="6" y="5.4" width="3" height="2.6" fill="currentColor" />
      {off && <path d="M.5 .5l9 9" stroke="var(--orange)" strokeWidth="1.4" />}
    </svg>
  );
}

/**
 * Background music on/off. `text`: the landing page's top bar (next to PAST ROUNDS / ABOUT);
 * `icon`: a HUD square button like Home / Past rounds.
 */
export function MusicToggle({ variant = 'icon' }: { variant?: 'icon' | 'text' }) {
  const on = useMusic();
  const title = on ? 'Music on (click to turn off)' : 'Music off (click to turn on)';
  const props = {
    type: 'button' as const,
    [MUSIC_TOGGLE_ATTR]: '',
    'aria-pressed': on,
    title,
    onClick: () => setMusic(!on),
  };
  if (variant === 'text') {
    return (
      <button {...props} className="music-text">
        <NoteIcon off={!on} />
        MUSIC{' '}
        <span className="swap" aria-hidden="true">
          <span data-shown={on}>ON</span>
          <span data-shown={!on}>OFF</span>
        </span>
      </button>
    );
  }
  return (
    <button {...props} className="iconbtn music-icon" aria-label="Music">
      <NoteIcon off={!on} />
    </button>
  );
}
