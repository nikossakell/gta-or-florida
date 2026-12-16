import { utcDate } from '@gof/core';
import { Link, useNavigate, useSearch } from '@tanstack/react-router';
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type Ref } from 'react';
import { getResult } from '../../lib/storage.ts';
import { Skeeter } from '../../daily-drive/components/Skeeter.tsx';
import { useReducedMotion } from '../../daily-drive/lib/motion.ts';
import sceneUrl from '../assets/garage/garage-scene@4x.png';
import { Coin } from '../components/Coin.tsx';
import { flyCoins } from '../components/coinFx.ts';
import { Dialog } from '../components/Dialog.tsx';
import {
  CATALOG,
  DEFAULT_LOOK,
  isRemovableSlot,
  lookWith,
  sameLook,
  SLOT_NAME,
  describeLook,
  type CosmeticItem,
  type GarageTab,
  type Look,
  type Slot,
} from '../progression/catalog.ts';
import { buyCosmetic, equipCosmetic, fmtW, removeCosmetic } from '../progression/actions.ts';
import { notify } from '../progression/presentation.ts';
import { DAILY_MAX_W, JUMP_MAX_W, MEMORY_MAX_W, TEETH_MAX_W } from '../progression/rewards.ts';
import { useProfile } from '../progression/store.ts';
import { HOPPING_MODELS, MODEL_SIZE } from '../sprites/cars.ts';
import { layersOf, useSprites } from '../sprites/render.ts';
import { useSpriteFrame } from '../sprites/useFrame.ts';
import './garage.css';

/** The widest car model, in pixels at 1×: thumbnails are centred in its footprint. */
const MAX_CAR_W = Math.max(...Object.values(MODEL_SIZE).map((m) => m.w));

type Cat = 'all' | Slot;
const CATS: Record<GarageTab, { id: Cat; label: string }[]> = {
  ride: [
    { id: 'all', label: 'ALL' },
    { id: 'model', label: 'CARS' },
    { id: 'paint', label: 'PAINT' },
  ],
  skeeter: [
    { id: 'all', label: 'ALL' },
    { id: 'skin', label: 'SKIN' },
    { id: 'head', label: 'HEADWEAR' },
    { id: 'eyes', label: 'EYEWEAR' },
    { id: 'outfit', label: 'OUTFIT' },
  ],
};
const TABS: { id: GarageTab; label: string }[] = [
  { id: 'ride', label: 'YOUR RIDE' },
  { id: 'skeeter', label: 'YOUR SKEETER' },
];

type Modal = { kind: 'confirm' | 'poor' | 'unlocked'; item: CosmeticItem } | null;

function LockIcon() {
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true">
      <path d="M3 4V3a2 2 0 0 1 4 0v1" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <rect x="2" y="4" width="6" height="5" fill="currentColor" />
    </svg>
  );
}
function OkIcon() {
  return (
    <svg viewBox="0 0 10 10" aria-hidden="true">
      <path d="M1.5 5.5l2.4 2.4L8.6 2.6" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

/**
 * Item thumbnail, decorative: a car model in its factory colours, the player's car in that paint,
 * or classic Skeeter wearing just that item.
 */
function Thumb({ item, look, big = false }: { item: CosmeticItem; look: Look; big?: boolean }) {
  const sprites = useSprites();
  const car = item.slot === 'model' || item.slot === 'paint';
  const l = lookWith(look, item);
  const src = car ? sprites?.carUrl(0, l.paint, l.skin, l.model) : sprites?.skeeterUrl('idle', 0, layersOf(lookWith(DEFAULT_LOOK, item)));
  const cls = `sprite ${car ? 'tcar' : 'tskeeter'}${big ? ' big' : ''}`;
  // Cars differ in size: keep every one at the same pixel scale, 2× (4× when big), centred in the
  // widest car's footprint so the item names line up.
  const { w, h } = MODEL_SIZE[l.model];
  const k = big ? 4 : 2;
  const size = car ? { width: w * k, height: h * k, marginInline: ((MAX_CAR_W - w) * k) / 2 } : undefined;
  return src ? <img className={cls} src={src} alt="" style={size} /> : <span className={`${cls} thumb-slot`} aria-hidden="true" />;
}

/** Skeeter’s Garage: preview, buy and equip cosmetics for the car and for Skeeter. */
export function Garage() {
  const profile = useProfile();
  const search = useSearch({ from: '/garage' });
  const navigate = useNavigate({ from: '/garage' });
  const tab: GarageTab = search.tab ?? 'ride';
  const [cat, setCat] = useState<Cat>('all');
  const [selected, setSelected] = useState<CosmeticItem | null>(null);
  const [modal, setModal] = useState<Modal>(null);
  const [pop, setPop] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<GarageTab, HTMLButtonElement | null>>({ ride: null, skeeter: null });

  const eq = profile.equipped;
  // Previews are local UI state only: they never touch the saved profile.
  const preview: Look = selected ? lookWith(eq, selected) : eq;
  const previewing = !sameLook(preview, eq);

  const setTab = (t: GarageTab, focus = false) => {
    setSelected(null);
    setCat('all');
    void navigate({ search: { tab: t }, replace: true });
    if (focus) requestAnimationFrame(() => tabRefs.current[t]?.focus());
  };
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      setTab(tab === 'ride' ? 'skeeter' : 'ride', true);
    }
  };

  const bump = () => setPop((n) => n + 1);
  const select = (item: CosmeticItem) => {
    setSelected(item);
    bump();
  };
  const resetPreview = () => {
    setSelected(null);
    bump();
  };

  const doEquip = (item: CosmeticItem) => {
    const r = equipCosmetic(item.id);
    if (r.status === 'equipped') notify('EQUIPPED', 'info');
    setSelected(null);
    bump();
  };
  const doRemove = (item: CosmeticItem) => {
    if (!isRemovableSlot(item.slot)) return;
    removeCosmetic(item.slot);
    setSelected(null);
    bump();
  };
  const tryBuy = (item: CosmeticItem) => {
    if (profile.owned.includes(item.id)) return;
    if (profile.credits < item.price) {
      notify('NOT ENOUGH W', 'spend');
      setModal({ kind: 'poor', item });
    } else setModal({ kind: 'confirm', item });
  };
  const confirmBuy = (item: CosmeticItem) => {
    // Validated again inside the transaction against the latest saved balance and inventory.
    const r = buyCosmetic(item.id);
    if (r.status === 'purchased') {
      flyCoins(stage.current, Math.ceil(item.price / 150), true);
      setModal({ kind: 'unlocked', item });
      bump();
    } else if (r.status === 'insufficient') setModal({ kind: 'poor', item });
    else setModal(null);
  };

  const list = CATALOG.filter((i) => i.tab === tab && (cat === 'all' || i.slot === cat));

  return (
    <div className="wrap wide">
      <h1 className="sr">Skeeter’s Garage</h1>
      <div className="garage-grid">
        {/* The preview and the buy / equip panel stay in view while the item list scrolls. */}
        <div className="gleft">
          <Stage ref={stage} tab={tab} look={preview} previewing={previewing} pop={pop} />
          <Detail
            item={selected}
            look={eq}
            credits={profile.credits}
            owned={selected ? profile.owned.includes(selected.id) : false}
            previewing={previewing}
            onEquip={doEquip}
            onRemove={doRemove}
            onBuy={tryBuy}
            onReset={resetPreview}
          />
        </div>
        <div className="gpanel">
          <div className="tabs" role="tablist" aria-label="Garage sections">
            {TABS.map((t) => (
              <button
                key={t.id}
                ref={(el) => {
                  tabRefs.current[t.id] = el;
                }}
                type="button"
                role="tab"
                id={`gtab-${t.id}`}
                aria-controls="gitems"
                className="tab"
                aria-selected={tab === t.id}
                tabIndex={tab === t.id ? 0 : -1}
                onClick={() => setTab(t.id)}
                onKeyDown={onTabKey}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div role="tabpanel" id="gitems" aria-labelledby={`gtab-${tab}`}>
            <div className="cats" role="group" aria-label={tab === 'ride' ? 'Ride categories' : 'Skeeter categories'}>
              {CATS[tab].map((c) => (
                <button key={c.id} type="button" className="cat" aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
                  {c.label}
                </button>
              ))}
            </div>
            <ul className="items">
              {list.map((it) => {
                const owned = profile.owned.includes(it.id);
                const isEq = eq[it.slot] === it.id;
                const afford = profile.credits >= it.price;
                const sel = selected?.id === it.id;
                const state = isEq ? 'equipped' : owned ? 'owned' : afford ? `locked, ${it.price} W, affordable` : `locked, ${it.price} W, not enough credits`;
                return (
                  <li key={it.id}>
                    <button
                      type="button"
                      className={`item ${isEq ? 'is-eq' : ''} ${owned ? 'is-own' : 'is-locked'} ${!owned && !afford ? 'is-poor' : ''} ${sel ? 'sel' : ''}`}
                      aria-pressed={sel}
                      aria-label={`${it.name}, ${SLOT_NAME[it.slot]}, ${state}`}
                      onClick={() => select(it)}
                    >
                      <Thumb item={it} look={eq} />
                      <span className="itext">
                        <span className="iname">{it.name}</span>
                        <span className="islot">
                          {SLOT_NAME[it.slot].toUpperCase()}
                          {it.price === 0 ? ' · FREE' : ''}
                        </span>
                      </span>
                      <Badge owned={owned} isEq={isEq} afford={afford} price={it.price} />
                      {sel && <span className="ptag">PREVIEW</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      {modal?.kind === 'confirm' && (
        <Dialog title="CONFIRM PURCHASE" onClose={() => setModal(null)}>
          <div className="gdh">
            <Thumb item={modal.item} look={eq} />
            <div>
              <h3>{modal.item.name.toUpperCase()}</h3>
              <p className="islot">{SLOT_NAME[modal.item.slot].toUpperCase()} · COSMETIC ONLY</p>
            </div>
          </div>
          <dl className="ledger">
            <div>
              <dt>Balance</dt>
              <dd>{fmtW(profile.credits)} W</dd>
            </div>
            <div>
              <dt>Price</dt>
              <dd>−{fmtW(modal.item.price)} W</dd>
            </div>
            <div className="tot">
              <dt>After purchase</dt>
              <dd>{fmtW(profile.credits - modal.item.price)} W</dd>
            </div>
          </dl>
          <p className="mnote">Unlocks permanently. Buying doesn’t equip it; equipping and switching are always free.</p>
          <div className="gacts">
            <button type="button" className="arcade small buyb" onClick={() => confirmBuy(modal.item)}>
              <span className="big">
                <Coin />
                BUY · {fmtW(modal.item.price)} W
              </span>
            </button>
            {/* Focus starts on Cancel: a held or repeated Enter must never confirm a purchase. */}
            <button type="button" className="btn2" data-autofocus onClick={() => setModal(null)}>
              Cancel
            </button>
          </div>
        </Dialog>
      )}

      {modal?.kind === 'poor' && <PoorDialog item={modal.item} credits={profile.credits} onClose={() => setModal(null)} />}

      {modal?.kind === 'unlocked' && (
        <Dialog title={<span className="unl">UNLOCKED!</span>} onClose={() => setModal(null)} className="unlock-modal">
          <div className="unlock">
            <Thumb item={modal.item} look={eq} big />
            <h3>{modal.item.name.toUpperCase()}</h3>
            <p className="mnote">It’s yours for good. Equipping is always free.</p>
            <div className="gacts">
              <button
                type="button"
                className="arcade small fl"
                onClick={() => {
                  doEquip(modal.item);
                  setModal(null);
                }}
              >
                <span className="big">EQUIP NOW</span>
              </button>
              {/* Focus starts on Keep browsing, so a second press after buying doesn't equip by accident. */}
              <button
                type="button"
                className="btn2"
                data-autofocus
                onClick={() => {
                  setSelected(modal.item);
                  setModal(null);
                }}
              >
                Keep browsing
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}

function Badge({ owned, isEq, afford, price }: { owned: boolean; isEq: boolean; afford: boolean; price: number }) {
  if (isEq)
    return (
      <span className="ibadge eq">
        <OkIcon /> EQUIPPED
      </span>
    );
  if (owned) return <span className="ibadge own">OWNED</span>;
  return (
    <span className={`ibadge ${afford ? 'buy' : 'need'}`}>
      <LockIcon />
      <Coin />
      {fmtW(price)}
    </span>
  );
}

const Stage = ({
  ref,
  tab,
  look,
  previewing,
  pop,
}: {
  ref: Ref<HTMLDivElement>;
  tab: GarageTab;
  look: Look;
  previewing: boolean;
  pop: number;
}) => {
  const sprites = useSprites();
  const f = useSpriteFrame();
  const rm = useReducedMotion();
  const [popping, setPopping] = useState(false);
  useEffect(() => {
    if (!pop || rm) return;
    setPopping(true);
    const id = window.setTimeout(() => setPopping(false), 300);
    return () => window.clearTimeout(id);
  }, [pop, rm]);
  const car = sprites?.carUrl(f, look.paint, look.skin, look.model);
  // Every model at the convertible's pixel scale: a wider car gets a wider image.
  const scale = { '--cs': MODEL_SIZE[look.model].w / 30 } as CSSProperties;
  return (
    <div ref={ref} className="gstage" data-tab={tab} role="img" aria-label={`Preview: ${describeLook(look)}`}>
      <img className="gscene sprite" src={sceneUrl} alt="" />
      <div className="neon" aria-hidden="true">
        SKEETER’S GARAGE
      </div>
      {car && <img className={`gcar sprite${popping ? ' pop' : HOPPING_MODELS.has(look.model) ? ' car-hop' : ''}`} src={car} alt="" style={scale} />}
      <Skeeter state="idle" size="none" look={look} decorative className={`gskeeter${popping ? ' pop' : ''}`} />
      {previewing && <span className="prevtag">PREVIEW · NOT EQUIPPED</span>}
    </div>
  );
};

function Detail({
  item,
  look,
  credits,
  owned,
  previewing,
  onEquip,
  onRemove,
  onBuy,
  onReset,
}: {
  item: CosmeticItem | null;
  look: Look;
  credits: number;
  owned: boolean;
  previewing: boolean;
  onEquip: (i: CosmeticItem) => void;
  onRemove: (i: CosmeticItem) => void;
  onBuy: (i: CosmeticItem) => void;
  onReset: () => void;
}) {
  if (!item) {
    return (
      <section className="gdetail panel" aria-live="polite" aria-label="Your look">
        <h3>YOUR LOOK</h3>
        <p className="gdesc">{describeLook(look)}</p>
        <p className="gstate">Tap any item to preview it. Previewing never buys or equips anything.</p>
      </section>
    );
  }
  const isEq = look[item.slot] === item.id;
  const afford = credits >= item.price;
  let state;
  let action;
  if (isEq) {
    state = (
      <span className="ibadge eq">
        <OkIcon /> EQUIPPED
      </span>
    );
    action = isRemovableSlot(item.slot) ? (
      <button type="button" className="arcade small rmv" onClick={() => onRemove(item)}>
        <span className="big">REMOVE</span>
      </button>
    ) : (
      <button type="button" className="arcade small" disabled>
        <span className="big">EQUIPPED</span>
      </button>
    );
  } else if (owned) {
    state = <span className="ibadge own">OWNED · FREE TO EQUIP</span>;
    action = (
      <button type="button" className="arcade small fl" onClick={() => onEquip(item)}>
        <span className="big">EQUIP</span>
        <span className="key">free</span>
      </button>
    );
  } else {
    state = afford ? (
      <span className="ibadge buy">
        <LockIcon /> LOCKED · YOU CAN AFFORD IT
      </span>
    ) : (
      <span className="ibadge need">
        <LockIcon /> NEED {fmtW(item.price - credits)} MORE W
      </span>
    );
    action = (
      <button type="button" className={`arcade small ${afford ? 'buyb' : 'poorb'}`} onClick={() => onBuy(item)}>
        <span className="big">
          <Coin />
          BUY · {fmtW(item.price)} W
        </span>
        <span className="key">{afford ? `balance after: ${fmtW(credits - item.price)} W` : `you have ${fmtW(credits)} W`}</span>
      </button>
    );
  }
  return (
    <section className="gdetail panel" aria-live="polite" aria-label={`${item.name} details`}>
      <div className="gdh">
        <Thumb item={item} look={look} />
        <div>
          <h3>{item.name.toUpperCase()}</h3>
          <p className="islot">{SLOT_NAME[item.slot].toUpperCase()}</p>
        </div>
      </div>
      <p className="gdesc">{item.desc}</p>
      {item.slot === 'model' && <p className="mnote">Arrives in its factory colours. Pick any paint you own to respray it.</p>}
      <p className="gstate">
        {state}
        {previewing && <span className="ptag">PREVIEWING · NOT EQUIPPED</span>}
      </p>
      <div className="gacts">
        {action}
        {previewing && (
          <button type="button" className="btn2" onClick={onReset}>
            Back to my look
          </button>
        )}
      </div>
    </section>
  );
}

/** Not enough credits: price, balance, the exact shortfall and where to earn it. */
function PoorDialog({ item, credits, onClose }: { item: CosmeticItem; credits: number; onClose: () => void }) {
  const ddDone = getResult(utcDate()) !== null;
  return (
    <Dialog title="NOT ENOUGH W CREDITS" onClose={onClose}>
      <p>
        {item.name} costs <b className="gold">{fmtW(item.price)} W</b>. You have <b className="gold">{fmtW(credits)} W</b>, so you need{' '}
        <b className="gold">{fmtW(item.price - credits)} W</b> more.
      </p>
      <ul className="earnlist">
        <li>
          {ddDone ? (
            <span className="btn2" aria-disabled="true">
              DAILY DRIVE
            </span>
          ) : (
            <Link to="/" className="btn2">
              DAILY DRIVE
            </Link>
          )}
          <span>{ddDone ? 'Done today · new round at midnight UTC' : `Up to ${DAILY_MAX_W} W today`}</span>
        </li>
        <li>
          <Link to="/croc-hop" className="btn2">
            CROC HOP
          </Link>
          <span>Up to {JUMP_MAX_W} W per run</span>
        </li>
        <li>
          <Link to="/memory-files" className="btn2">
            MEMORY FILES
          </Link>
          <span>Up to {MEMORY_MAX_W} W per case</span>
        </li>
        <li>
          <Link to="/croc-teeth" className="btn2">
            CROC TEETH
          </Link>
          <span>Up to {TEETH_MAX_W} W per run</span>
        </li>
      </ul>
      <p className="mnote">You can keep previewing it for free.</p>
      <button type="button" className="btn2" onClick={onClose}>
        Close
      </button>
    </Dialog>
  );
}

