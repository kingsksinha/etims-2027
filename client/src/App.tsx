import { pages, readyPage } from './routeLoaders';
import { Suspense, lazy, useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/layout/Layout';
import ErrorBoundary from './components/common/ErrorBoundary';
import Loading from './components/common/Loading';
import RouteMeta from './components/common/RouteMeta';
import { SiteConfigProvider } from './context/SiteConfigContext';
import HomePage from './pages/HomePage';

function lazyWithRetry(importer: (typeof pages)[keyof typeof pages]) {
  const LazyPage = lazy(async () => {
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
  // Avoid suspending for a resolved import. Keep the same component for this visit.
  return function RoutePage() {
    const [Page] = useState(() => readyPage(importer) ?? LazyPage);
    return <Page />;
  };
}

const AboutPage = lazyWithRetry(pages.about);
const CommitteesPage = lazyWithRetry(pages.committees);
const TracksPage = lazyWithRetry(pages.tracks);
const DatesPage = lazyWithRetry(pages.dates);
const SubmissionPage = lazyWithRetry(pages.submission);
const RegistrationPage = lazyWithRetry(pages.registration);
const VenuePage = lazyWithRetry(pages.venue);
const ContactPage = lazyWithRetry(pages.contact);
const VerifyPage = lazyWithRetry(pages.verify);
const Dashboard = lazy(pages.dashboard);
const DashboardRoute = lazyWithRetry(pages.dashboard);
const Certificate = lazyWithRetry(pages.certificate);
const NotFoundPage = lazyWithRetry(() => import('./pages/NotFoundPage'));

export default function App() {
  if (window.location.pathname.replace(/\/+$/, '') === '/demo') {
    return (
      <ErrorBoundary>
        <Suspense fallback={<Loading />}>
          <Dashboard demo />
        </Suspense>
      </ErrorBoundary>
    );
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
                <Route path="dashboard" element={<DashboardRoute />} />
                <Route path="certificate" element={<Certificate />} />
                <Route path="verify" element={<VerifyPage />} />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </SiteConfigProvider>
    </ErrorBoundary>
  );
}
