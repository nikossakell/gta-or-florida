import { isIsoDate } from '@gof/core';
import { createRootRoute, createRoute, createRouter, lazyRouteComponent, Outlet, useParams, useSearch } from '@tanstack/react-router';
import { ArcadeBar } from './arcade/components/ArcadeBar.tsx';
import type { GarageTab } from './arcade/progression/catalog.ts';
import { About, NotFound } from './routes/About.tsx';
import { Archive } from './routes/Archive.tsx';
import { DriveLanding } from './daily-drive/screens/DriveLanding.tsx';
import { PlayScreen } from './routes/Play.tsx';
import { ResultsScreen } from './routes/Results.tsx';

const rootRoute = createRootRoute({
  component: () => (
    <>
      <a href="#content" className="skip">
        Skip to content
      </a>
      <ArcadeBar />
      <div id="content">
        <Outlet />
      </div>
    </>
  ),
  notFoundComponent: NotFound,
});

const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: DriveLanding });

// The mini-games and the garage are split into their own chunks; the landing and Daily Drive stay in the main bundle.
const jumpRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/croc-hop',
  component: lazyRouteComponent(() => import('./arcade/jump/CrocHop.tsx'), 'CrocHop'),
});
const memoryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/memory-files',
  component: lazyRouteComponent(() => import('./arcade/memory/MemoryFiles.tsx'), 'MemoryFiles'),
});
const teethRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/croc-teeth',
  component: lazyRouteComponent(() => import('./arcade/teeth/CrocTeeth.tsx'), 'CrocTeeth'),
});
const garageRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/garage',
  validateSearch: (search: Record<string, unknown>): { tab?: GarageTab } => (search.tab === 'skeeter' || search.tab === 'ride' ? { tab: search.tab } : {}),
  component: lazyRouteComponent(() => import('./arcade/garage/Garage.tsx'), 'Garage'),
});

const playTodayRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/play',
  component: () => <PlayScreen id="today" />,
});

function PlayDate() {
  const { date } = useParams({ from: '/play/$date' });
  const { replay } = useSearch({ from: '/play/$date' });
  if (!isIsoDate(date)) return <NotFound />;
  return <PlayScreen key={`${date}:${replay ? 'r' : 's'}`} id={date} practice={replay === true} />;
}

const playDateRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/play/$date',
  validateSearch: (search: Record<string, unknown>): { replay?: boolean } =>
    search.replay === true || search.replay === 'true' ? { replay: true } : {},
  component: PlayDate,
});

function ResultsRoute() {
  const { date } = useParams({ from: '/results/$date' });
  if (!isIsoDate(date)) return <NotFound />;
  return <ResultsScreen date={date} />;
}

const resultsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/results/$date', component: ResultsRoute });
const archiveRoute = createRoute({ getParentRoute: () => rootRoute, path: '/archive', component: Archive });
const aboutRoute = createRoute({ getParentRoute: () => rootRoute, path: '/about', component: About });

const routeTree = rootRoute.addChildren([
  indexRoute,
  playTodayRoute,
  playDateRoute,
  resultsRoute,
  archiveRoute,
  aboutRoute,
  jumpRoute,
  memoryRoute,
  teethRoute,
  garageRoute,
]);

export function createAppRouter() {
  return createRouter({
    routeTree,
    // Serve from a sub-path such as https://user.github.io/wasted-or-florida/
    basepath: import.meta.env.BASE_URL.replace(/\/+$/, '') || '/',
    defaultPreload: 'intent',
    scrollRestoration: true,
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof createAppRouter>;
  }
}
