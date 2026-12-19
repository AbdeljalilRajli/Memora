import React, { Suspense, lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth } from './auth/RequireAuth';
import { Spinner } from './ui/primitives';
import LandingPage from './pages/landing/LandingPage';

const AuthPages = () => import('./pages/AuthPages');
const LoginPage = lazy(() => AuthPages().then((m) => ({ default: m.LoginPage })));
const SignupPage = lazy(() => AuthPages().then((m) => ({ default: m.SignupPage })));
const ForgotPasswordPage = lazy(() => AuthPages().then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => AuthPages().then((m) => ({ default: m.ResetPasswordPage })));
const Legal = () => import('./pages/LegalPages');
const PrivacyPage = lazy(() => Legal().then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => Legal().then((m) => ({ default: m.TermsPage })));
const SharedNotePage = lazy(() => import('./pages/SharedNotePage'));
const Workspace = lazy(() => import('./workspace/Workspace'));

function Fallback() {
  return (
    <div className="page-loader">
      <Spinner />
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<Fallback />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/share/:shareId" element={<SharedNotePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route
          path="/app/*"
          element={
            <RequireAuth>
              <Workspace />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
