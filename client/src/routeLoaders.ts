// Load only the code for an intended destination. No user data is prefetched.
export const pages = {
  about: () => import('./pages/AboutPage'),
  committees: () => import('./pages/CommitteesPage'),
  tracks: () => import('./pages/TracksPage'),
  dates: () => import('./pages/DatesPage'),
  submission: () => import('./pages/SubmissionPage'),
  registration: () => import('./pages/RegistrationPage'),
  venue: () => import('./pages/VenuePage'),
  contact: () => import('./pages/ContactPage'),
  verify: () => import('./pages/VerifyPage'),
  dashboard: () => import('./pages/Dashboard'),
  certificate: () => import('./pages/Certificate'),
};

const warmed = new Set<string>();
type Loader = (typeof pages)[keyof typeof pages];
const ready = new Map<Loader, Awaited<ReturnType<Loader>>['default']>();
export function readyPage(loader: Loader) {
  return ready.get(loader);
}
export function warmLink(target: EventTarget | null) {
  if (!(target instanceof Element)) return;
  const link = target.closest('a');
  if (!link || link.origin !== location.origin || link.download || link.pathname === location.pathname)
    return;
  const key = link.pathname.slice(1) as keyof typeof pages;
  if (!Object.hasOwn(pages, key) || warmed.has(key)) return;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  if (connection?.saveData) return;
  warmed.add(key);
  void pages[key]()
    .then((module) => {
      ready.set(pages[key], module.default);
    })
    .catch(() => warmed.delete(key));
}
