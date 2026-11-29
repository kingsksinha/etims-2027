import { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/layout/Layout';
import ErrorBoundary from './components/common/ErrorBoundary';
import Loading from './components/common/Loading';

const HomePage = lazy(() => import('./pages/HomePage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const CommitteesPage = lazy(() => import('./pages/CommitteesPage'));
const TracksPage = lazy(() => import('./pages/TracksPage'));
const DatesPage = lazy(() => import('./pages/DatesPage'));
const SubmissionPage = lazy(() => import('./pages/SubmissionPage'));
const RegistrationPage = lazy(() => import('./pages/RegistrationPage'));
const VenuePage = lazy(() => import('./pages/VenuePage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const AdminPreviewPage = lazy(() => import('./pages/AdminPreviewPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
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
              <Route path="secretariat-desk" element={<AdminPreviewPage />} />
              <Route path="admin-preview" element={<AdminPreviewPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
