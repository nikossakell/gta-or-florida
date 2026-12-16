import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Coin } from "../components/Coin.tsx";
import { fmtW } from "../progression/actions.ts";
import { JUMP_MAX_W, MEMORY_MAX_W, TEETH_MAX_W } from "../progression/rewards.ts";
import { useProfile } from "../progression/store.ts";
import { MenuArt } from "./MenuArt.tsx";

function Tag({
  children,
  tone = "",
}: {
  children: ReactNode;
  tone?: "" | "gold" | "done";
}) {
  return <span className={`tagc${tone ? ` ${tone}` : ""}`}>{children}</span>;
}

/**
 * The arcade extras on the Daily Drive start screen: the three mini-games as compact horizontal links.
 * The Daily Drive stays the main event; each link opens that game's lobby, never a running game.
 * Skeeter’s Garage is the store, not a game: it lives in the navigation bar and the sidebar instead.
 */
export function ArcadeLinks() {
  const profile = useProfile();
  return (
    <section className="extras" aria-labelledby="extras-title">
      <h2 id="extras-title" className="extras-title">
        MORE TO PLAY
      </h2>
      <nav className="extras-list" aria-label="Arcade extras">
        <Link to="/croc-hop" className="entry mini jump">
          <span className="e-art">
            <MenuArt kind="jump" />
          </span>
          <span className="e-body">
            <span className="e-title">CROC HOP</span>
            <span className="e-meta">
              <Tag>
                BEST{" "}
                {profile.jump.best ? `${fmtW(profile.jump.best)} M` : "— M"}
              </Tag>
              <Tag tone="gold">
                <Coin />
                UP TO {JUMP_MAX_W} W
              </Tag>
            </span>
          </span>
        </Link>
        <Link to="/memory-files" className="entry mini mem">
          <span className="e-art">
            <MenuArt kind="mem" />
          </span>
          <span className="e-body">
            <span className="e-title">WASTED FILES</span>
            <span className="e-meta">
              <Tag>
                {profile.memory.best
                  ? `BEST ${profile.memory.best} MOVES`
                  : "NO BEST YET"}
              </Tag>
              <Tag tone="gold">
                <Coin />
                UP TO {MEMORY_MAX_W} W
              </Tag>
            </span>
          </span>
        </Link>
        <Link to="/croc-teeth" className="entry mini teeth">
          <span className="e-art">
            <MenuArt kind="teeth" />
          </span>
          <span className="e-body">
            <span className="e-title">CROC TEETH</span>
            <span className="e-meta">
              <Tag>
                {profile.teeth.best
                  ? `BEST ${profile.teeth.best} SAFE`
                  : "NO BEST YET"}
              </Tag>
              <Tag tone="gold">
                <Coin />
                UP TO {TEETH_MAX_W} W
              </Tag>
            </span>
          </span>
        </Link>
      </nav>
    </section>
  );
}
