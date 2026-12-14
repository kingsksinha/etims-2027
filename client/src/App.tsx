import { Suspense, lazy, type ComponentType } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/layout/Layout';
import ErrorBoundary from './components/common/ErrorBoundary';
import Loading from './components/common/Loading';
import RouteMeta from './components/common/RouteMeta';
import { SiteConfigProvider } from './context/SiteConfigContext';
import HomePage from './pages/HomePage';

function lazyWithRetry<T extends ComponentType<unknown>>(
  importer: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    const storageKey = 'etims_chunk_reload';
    try {
      const mod = await importer();
      sessionStorage.removeItem(storageKey);
      return mod;
    } catch (err) {
      const hasReloaded = sessionStorage.getItem(storageKey);
      if (!hasReloaded) {
        sessionStorage.setItem(storageKey, '1');
        window.location.reload();
        return new Promise<never>(() => {});
      }
      throw err;
    }
  });
}

const AboutPage = lazyWithRetry(() => import('./pages/AboutPage'));
const CommitteesPage = lazyWithRetry(() => import('./pages/CommitteesPage'));
const TracksPage = lazyWithRetry(() => import('./pages/TracksPage'));
const DatesPage = lazyWithRetry(() => import('./pages/DatesPage'));
const SubmissionPage = lazyWithRetry(() => import('./pages/SubmissionPage'));
const RegistrationPage = lazyWithRetry(() => import('./pages/RegistrationPage'));
const VenuePage = lazyWithRetry(() => import('./pages/VenuePage'));
const ContactPage = lazyWithRetry(() => import('./pages/ContactPage'));
const VerifyPage = lazyWithRetry(() => import('./pages/VerifyPage'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Certificate = lazyWithRetry(() => import('./pages/Certificate'));
const NotFoundPage = lazyWithRetry(() => import('./pages/NotFoundPage'));

export default function App() {
  if (window.location.pathname.replace(/\/+$/, '') === '/demo') {
    return <ErrorBoundary><Suspense fallback={null}><Dashboard demo /></Suspense></ErrorBoundary>;
  }
  return (
    <ErrorBoundary>
      <SiteConfigProvider>
        <BrowserRouter>
          <RouteMeta />
        <Suspense fallback={<Loading message="Loading ETIMS 2027 portal..." className="min-h-[60vh]" />}>
          <Routes>
            <Route path="/" element={<Layout />}>
              <Route index element={<HomePage />} />
              <Route path="about" element={<AboutPage />} />
              <Route path="committees" element={<CommitteesPage />} />
              <Route path="tracks" element={<TracksPage />} />
              <Route path="dates" element={<DatesPage />} />
              <Route path="submission" element={<SubmissionPage />} />
              <Route path="registration" element={<RegistrationPage />} />
              <Route path="venue" element={<VenuePage />} />
              <Route path="contact" element={<ContactPage />} />
              <Route path="dashboard" element={<Dashboard />} />
              <Route path="certificate" element={<Certificate />} />
              <Route path="verify"  element={<VerifyPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Routes>
        </Suspense>
      </BrowserRouter>
      </SiteConfigProvider>
    </ErrorBoundary>
  );
}
