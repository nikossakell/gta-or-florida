import { Link } from '@tanstack/react-router';
import { COPY } from '../lib/copy.ts';

/**
 * Non-affiliation + trademark notice shown on every screen (landing, play, results, archive, about, error states),
 * so a shared deep link never lands on a page without it. "GTA" / "Grand Theft Auto" appear here only descriptively.
 */
export function LegalFooter() {
  return (
    <footer className="foot legal-foot">
      <p>
        {COPY.disclaimer} <Link to="/about">About &amp; privacy</Link>
      </p>
    </footer>
  );
}
