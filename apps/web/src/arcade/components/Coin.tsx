import coinUrl from '../assets/coin/w-credit-coin@4x.png';

export { coinUrl };

/** The W Credit coin (supplied pixel art). Decorative: amounts are always written next to it. */
export function Coin({ spin = false, className = '' }: { spin?: boolean; className?: string }) {
  return <img className={`coin-ic sprite${spin ? ' spin' : ''} ${className}`.trim()} src={coinUrl} alt="" width={16} height={16} draggable={false} />;
}
