import { Link } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';
import { arcadeClass } from '../daily-drive/components/ArcadeButton.tsx';
import { Skeeter } from '../daily-drive/components/Skeeter.tsx';
import { Page } from '../daily-drive/components/Page.tsx';
import { COPY } from '../daily-drive/lib/copy.ts';
import { clearAllLocalData } from '../lib/storage.ts';
import { refreshProfile } from '../arcade/progression/store.ts';

function Section({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section className="panel" id={id}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function About() {
  const [cleared, setCleared] = useState(false);
  return (
    <Page label="ABOUT">
      <main className="doc">
        <h1 className="page-title">About</h1>

        <Section title="How it works">
          <p>
            Every day at midnight UTC a new round goes live — the same headlines in the same order for everyone. Read each one and decide: is it a{' '}
            <strong className="fl">real, reported Florida incident</strong>, or a <strong className="gta">documented event from a GTA game</strong>?
          </p>
          <p>The clock pauses while each answer is revealed. Unanswered headlines count as misses. Share your score as a spoiler-free emoji grid.</p>
          <p>Keyboard: press G for GTA, F for Florida, Enter for the next headline.</p>
        </Section>

        <Section title="What “GTA” means here">
          <p>
            “GTA” answers are <strong>events documented in actual GTA games</strong> — in-game newspaper stories, missions and random events
            — so they are fiction inside the game world, not real news. Each one names the game after you answer and links to a reference (for example{' '}
            <a href="https://www.grandtheftwiki.com/" target="_blank" rel="noopener noreferrer">
              Grand Theft Wiki
            </a>
            ). We write our own short description; we never reproduce the games’ text, art or screenshots, and we never invent GTA events.
          </p>
        </Section>

        <Section title="Sources & attribution">
          <p>
            Florida answers come from published news reports about incidents that took place in Florida. Each real item links to the original article; we
            write our own short, neutral description (so the headline doesn’t give the answer away) and never republish article text or photos. The exact
            original headline is shown after you answer only where we have cleared it. Candidate stories are discovered with{' '}
            <a href="https://www.gdeltproject.org/" target="_blank" rel="noopener noreferrer">
              The GDELT Project
            </a>{' '}
            and every question is checked and approved by a person before it can appear.
          </p>
          <p>Rounds marked “Sample data” contain placeholder headlines written for development; they are not real news and have no source.</p>
        </Section>

        <Section title="The arcade & W Credits">
          <p>
            Besides the Daily Drive, the arcade has three mini-games, Croc Hop, Wasted Memory Files and Croc Teeth, plus Skeeter’s Garage. Everything you play earns W
            Credits, a pretend in-game currency:
          </p>
          <ul className="rules">
            <li>
              Daily Drive: 20 W for finishing, 10 W per correct answer and a 20 W bonus for 5/5 (up to 90 W). Paid once, for the first finish of
              today’s round, even if the clock runs out. Past rounds and replays pay nothing.
            </li>
            <li>Croc Hop: 1 W per 100 m, up to 25 W a run. Play as many runs as you like.</li>
            <li>Memory Files: on Easy (4×3), 10 W for a case closed in 8 moves or fewer, 7 W in 9–12 moves, 5 W in 13 or more. Medium (5×5) pays 25 / 18 / 12 W (≤ 18, 19–26, 27+ moves) and Hard (6×6) 40 / 30 / 20 W (≤ 27, 28–38, 39+ moves).</li>
            <li>
              Croc Teeth: Avoid the Bite pays 1 W per safe tooth, up to 15 W a run; beating the CPU in a best-of-three match pays 10 W. Player v
              Player pays nothing.
            </li>
          </ul>
          <p>
            W Credits only buy cosmetics for your car and for Skeeter in Skeeter’s Garage: cars, paint, skins, hats, shades and an outfit. They give no gameplay
            advantage. There is no real money, no premium currency, no loot boxes and nothing to buy with cash; credits can’t be bought, sold or
            transferred.
          </p>
        </Section>

        <Section title="Rules & fair play">
          <p>
            One scored attempt per day per browser. Completion is stored on your device only, so this is a casual anti-repeat measure, not a tamper-proof
            one. There are no accounts and no leaderboard.
          </p>
        </Section>

        <Section title="Privacy" id="privacy">
          <p>
            No accounts, no tracking cookies, no analytics. Your results, streak, in-progress round, W Credits, cosmetics and mini-game bests are saved
            in this browser’s local storage and never sent anywhere. Your answers are never stored anywhere but this browser. Because everything is
            local, clearing site data or switching browsers or devices starts you over with 0 W.
          </p>
          <button
            type="button"
            className="btn2"
            onClick={() => {
              clearAllLocalData();
              refreshProfile();
              setCleared(true);
            }}
          >
            Clear my local data
          </button>
          <p role="status" className="ok">
            {cleared ? 'Local results, progress, W Credits and cosmetics cleared.' : ''}
          </p>
        </Section>

        <Section title="Disclaimer">
          <p>
            Wasted or Florida? is an unofficial, fan-made trivia game about the Grand Theft Auto (GTA) series and real Florida news. It is not affiliated
            with, endorsed by, or sponsored by Rockstar Games or Take-Two Interactive. Grand Theft Auto, GTA and related marks are trademarks of Take-Two
            Interactive Software, Inc.; they are used here only to describe which games the questions refer to. No game artwork, logos, fonts, music or
            other assets are used; all art in the game is original.
          </p>
          <p>
            {COPY.spoilerNotice} GTA headlines describe mission events in general terms and avoid major story twists, endings and the deaths of important
            characters.
          </p>
        </Section>
      </main>
    </Page>
  );
}

export function NotFound() {
  return (
    <Page label="WRONG EXIT">
      <main>
        <section className="panel state">
          <Skeeter state="low" size="lg" decorative />
          <h1>Wrong exit</h1>
          <p>That page doesn’t exist.</p>
          <div className="acts">
            <Link to="/" className={arcadeClass('primary')}>
              <span className="big">BACK TO THE START</span>
            </Link>
          </div>
        </section>
      </main>
    </Page>
  );
}
