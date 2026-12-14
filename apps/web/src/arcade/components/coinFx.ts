/**
 * Decorative coin flight from an element to the wallet. Purely visual: the credits were already
 * committed before this runs, so navigating away or refreshing mid-flight changes nothing.
 */
import { prefersReducedMotion } from '../../daily-drive/lib/motion.ts';
import { coinUrl } from './Coin.tsx';

export const WALLET_ID = 'arcade-wallet';

export function flyCoins(from: Element | null, count: number, reverse = false): void {
  const wallet = document.getElementById(WALLET_ID);
  if (prefersReducedMotion() || !from || !wallet || typeof Element.prototype.animate !== 'function') return;
  const [src, dst] = reverse ? [wallet, from] : [from, wallet];
  const a = src.getBoundingClientRect();
  const b = dst.getBoundingClientRect();
  if (!a.width || !b.width) return;
  const n = Math.max(3, Math.min(14, count));
  for (let i = 0; i < n; i++) {
    const c = document.createElement('img');
    c.src = coinUrl;
    c.alt = '';
    c.className = 'flycoin sprite';
    const sx = a.left + a.width / 2 - 10 + (Math.random() - 0.5) * Math.min(a.width, 160) * 0.6;
    const sy = a.top + a.height / 2 - 10 + (Math.random() - 0.5) * Math.min(a.height, 80) * 0.5;
    const ex = b.left + b.width / 2 - 10;
    const ey = b.top + b.height / 2 - 10;
    c.style.left = `${sx}px`;
    c.style.top = `${sy}px`;
    document.body.appendChild(c);
    const mx = (ex - sx) * 0.5 + (Math.random() - 0.5) * 120;
    const my = Math.min(sy, ey) - sy - 50 - Math.random() * 60;
    const anim = c.animate(
      [{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${mx}px,${my}px) scale(1.3)`, offset: 0.45 }, { transform: `translate(${ex - sx}px,${ey - sy}px) scale(.7)` }],
      { duration: 720, delay: i * 70, easing: 'cubic-bezier(.3,0,.5,1)', fill: 'forwards' },
    );
    const done = () => c.remove();
    anim.onfinish = done;
    anim.oncancel = done;
    setTimeout(done, 720 + i * 70 + 400);
  }
}
