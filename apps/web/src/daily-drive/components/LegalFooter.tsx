import { Link } from '@tanstack/react-router';
import { COPY } from '../lib/copy.ts';

/**
 * Non-affiliation + trademark notice shown on every screen (landing, play, results, archive, about, error states),
 * so a shared deep link never lands on a page without it. "GTA" / "Grand Theft Auto" appear here only descriptively.
 */
export function LegalFooter() {
  return (
    <footer className="foot legal-foot">
      <p>{COPY.disclaimer}</p>
      <nav className="foot-links" aria-label="Site">
        <Link to="/account">Account &amp; Premium</Link>
        <Link to="/about">About</Link>
        <Link to="/privacy">Privacy</Link>
        <Link to="/terms">Terms</Link>
      </nav>
    </footer>
  );
}
