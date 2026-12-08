import { isIsoDate } from '@gof/core';
import { createRootRoute, createRoute, createRouter, Outlet, useParams, useSearch, type RouterHistory } from '@tanstack/react-router';
import { About, NotFound } from './routes/About.tsx';
import { Account } from './routes/Account.tsx';
import { Archive } from './routes/Archive.tsx';
import { Privacy, Terms } from './routes/Legal.tsx';
import { DriveLanding } from './daily-drive/screens/DriveLanding.tsx';
import { PlayScreen } from './routes/Play.tsx';
import { ResultsScreen } from './routes/Results.tsx';

const rootRoute = createRootRoute({
  component: () => (
    <>
      <a href="#content" className="skip">
        Skip to content
      </a>
      <div id="content">
        <Outlet />
      </div>
    </>
  ),
  notFoundComponent: NotFound,
});

const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: DriveLanding });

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

const accountRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/account',
  // ?error=… is set by the Worker when Google sign-in fails (Better Auth errorCallbackURL).
  validateSearch: (search: Record<string, unknown>): { error?: string } => (typeof search.error === 'string' ? { error: search.error.slice(0, 40) } : {}),
  component: Account,
});
const privacyRoute = createRoute({ getParentRoute: () => rootRoute, path: '/privacy', component: Privacy });
const termsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/terms', component: Terms });

const routeTree = rootRoute.addChildren([
  indexRoute,
  playTodayRoute,
  playDateRoute,
  resultsRoute,
  archiveRoute,
  aboutRoute,
  accountRoute,
  privacyRoute,
  termsRoute,
]);

/** `history` is for tests (memory history); the app uses the browser's. */
export function createAppRouter(history?: RouterHistory) {
  return createRouter({
    routeTree,
    ...(history ? { history } : {}),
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
