import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff, MailCheck } from 'lucide-react';
import { authErrorMessage, safeNextPath, useAuth } from '../auth/AuthProvider';
import { cancelCaptcha, prepareCaptcha, warmConnection } from '../auth/captcha';
import { Logo } from '../ui/primitives';
import { BusyLabel } from '../ui/BusyLabel';
import { DemoButton } from '../ui/DemoButton';

// Get the slow parts of signing in done while the person is typing: the human check and the app's own code.
function useSignInHeadStart({ opensApp = true } = {}) {
  useEffect(() => {
    prepareCaptcha();
    warmConnection();
    if (opensApp) import('../workspace/Workspace').catch(() => {});
    return cancelCaptcha;
  }, [opensApp]);
}

function onFormFocus() {
  prepareCaptcha();
  warmConnection();
}

function AuthShell({ title, subtitle, children, footer }) {
  useEffect(() => {
    document.title = `${title} · Memora`;
    return () => {
      document.title = 'Memora';
    };
  }, [title]);

  return (
    <div className="auth">
      <div className="auth__top">
        <Link to="/" className="btn btn--ghost btn--sm">
          <ArrowLeft size={16} strokeWidth={1.5} />
          Home
        </Link>
      </div>
      <main className="auth__main">
        <div className="auth__card">
          <Link to="/" aria-label="Memora home" className="auth__logo">
            <Logo />
          </Link>
          <h1 className="auth__title">{title}</h1>
          {subtitle ? <p className="auth__sub">{subtitle}</p> : null}
          <div className="auth__body">{children}</div>
        </div>
        {footer ? <p className="auth__foot">{footer}</p> : null}
      </main>
    </div>
  );
}

function PasswordInput({ id, value, onChange, autoComplete, invalid, describedBy }) {
  const [shown, setShown] = useState(false);
  return (
    <div className="pw">
      <input
        id={id}
        className="input"
        type={shown ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        required
        minLength={autoComplete === 'new-password' ? 8 : undefined}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
      />
      <button
        type="button"
        className="icon-btn icon-btn--sm pw__toggle"
        onClick={() => setShown((v) => !v)}
        aria-label={shown ? 'Hide password' : 'Show password'}
      >
        {shown ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
      </button>
    </div>
  );
}

function DemoBlock() {
  return (
    <div className="auth__demo">
      <p>Just looking around?</p>
      <DemoButton className="btn btn--secondary btn--block btn--lg">Try the live demo, no sign-up</DemoButton>
    </div>
  );
}

export function LoginPage() {
  useSignInHeadStart();
  const { signInWithPassword, user, preparingDemo } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const next = safeNextPath(location.state?.from);

  useEffect(() => {
    if (user && !preparingDemo) navigate(next, { replace: true });
  }, [navigate, next, user, preparingDemo]);

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await signInWithPassword({ email: email.trim(), password });
    } catch (err) {
      setError(authErrorMessage(err));
      setSubmitting(false);
      prepareCaptcha(); // the last token is spent; have the next one ready
    }
  };

  return (
    <AuthShell
      title="Log in"
      subtitle="Welcome back to your notes"
      footer={
        <>
          New to Memora? <Link to="/signup">Create an account</Link>
        </>
      }
    >
      <form className="auth__form" onSubmit={onSubmit} onFocus={onFormFocus} noValidate={false}>
        <div className="field">
          <label className="field__label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            className="input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            aria-invalid={Boolean(error) || undefined}
          />
        </div>
        <div className="field">
          <div className="field__row">
            <label className="field__label" htmlFor="password">
              Password
            </label>
            <Link to="/forgot-password" className="auth__link">
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            invalid={Boolean(error)}
            describedBy={error ? 'login-error' : undefined}
          />
        </div>
        {error ? (
          <p id="login-error" className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <button className="btn btn--primary btn--block btn--lg" type="submit" disabled={submitting} aria-busy={submitting || undefined}>
          {submitting ? <BusyLabel>{user ? 'Opening your notes' : 'Logging in'}</BusyLabel> : 'Log in'}
        </button>
      </form>
      <DemoBlock />
    </AuthShell>
  );
}

export function SignupPage() {
  useSignInHeadStart();
  const { signUp, user, preparingDemo } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (user && !preparingDemo) navigate('/app', { replace: true });
  }, [navigate, user, preparingDemo]);

  const onSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 8) {
      setError('Use at least 8 characters for your password');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const data = await signUp({ email: email.trim(), password });
      if (!data?.session) setSentTo(email.trim());
    } catch (err) {
      setError(authErrorMessage(err));
      prepareCaptcha();
    } finally {
      setSubmitting(false);
    }
  };

  if (sentTo) {
    return (
      <AuthShell title="Check your inbox" footer={<Link to="/login">Back to log in</Link>}>
        <div className="auth__notice">
          <MailCheck size={20} strokeWidth={1.5} />
          <p>
            We sent a confirmation link to <strong>{sentTo}</strong>. Open it to finish creating your account. The link
            may take a minute to arrive; check spam if you do not see it.
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Free to use. Your notes stay private to you"
      footer={
        <>
          Already have an account? <Link to="/login">Log in</Link>
        </>
      }
    >
      <form className="auth__form" onSubmit={onSubmit}>
        <div className="field">
          <label className="field__label" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            className="input"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label className="field__label" htmlFor="password">
            Password
          </label>
          <PasswordInput
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            invalid={Boolean(error)}
            describedBy="pw-hint"
          />
          <p id="pw-hint" className="form-note">
            At least 8 characters
          </p>
        </div>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <button className="btn btn--primary btn--block btn--lg" type="submit" disabled={submitting} aria-busy={submitting || undefined}>
          {submitting ? <BusyLabel>Creating account</BusyLabel> : 'Create account'}
        </button>
        <p className="auth__legal">
          By creating an account you agree to the <Link to="/terms">Terms</Link> and acknowledge the{' '}
          <Link to="/privacy">Privacy Policy</Link>.
        </p>
      </form>
      <DemoBlock />
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  useSignInHeadStart({ opensApp: false });
  const { sendPasswordReset } = useAuth();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await sendPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      // Only surface rate limiting and a failed human check; otherwise show the same message to avoid revealing which emails exist.
      const msg = authErrorMessage(err, '');
      if (msg.startsWith('Too many') || msg.startsWith('We could not check')) setError(msg);
      else setSent(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Reset your password"
      subtitle={sent ? null : 'Enter your account email and we will send you a reset link'}
      footer={<Link to="/login">Back to log in</Link>}
    >
      {sent ? (
        <div className="auth__notice">
          <MailCheck size={20} strokeWidth={1.5} />
          <p>If an account exists for {email.trim()}, a reset link is on its way. It works once and expires after an hour.</p>
        </div>
      ) : (
        <form className="auth__form" onSubmit={onSubmit}>
          <div className="field">
            <label className="field__label" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              className="input"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}
          <button className="btn btn--primary btn--block btn--lg" type="submit" disabled={submitting} aria-busy={submitting || undefined}>
            {submitting ? <BusyLabel>Sending</BusyLabel> : 'Send reset link'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export function ResetPasswordPage() {
  const { updatePassword, session, loading, clearRecovery } = useAuth();
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const onSubmit = async (e) => {
    e.preventDefault();
    if (password.length < 8) {
      setError('Use at least 8 characters for your password');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await updatePassword(password);
      clearRecovery();
      navigate('/app', { replace: true });
    } catch (err) {
      setError(authErrorMessage(err));
      setSubmitting(false);
    }
  };

  if (!loading && !session) {
    return (
      <AuthShell title="Link expired" footer={<Link to="/login">Back to log in</Link>}>
        <p className="auth__sub">
          This reset link is invalid or has expired. <Link to="/forgot-password">Request a new one</Link>.
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Choose a new password">
      <form className="auth__form" onSubmit={onSubmit}>
        <div className="field">
          <label className="field__label" htmlFor="password">
            New password
          </label>
          <PasswordInput
            id="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            invalid={Boolean(error)}
          />
          <p className="form-note">At least 8 characters</p>
        </div>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <button className="btn btn--primary btn--block btn--lg" type="submit" disabled={submitting || loading} aria-busy={submitting || undefined}>
          {submitting ? <BusyLabel>Saving</BusyLabel> : 'Save password'}
        </button>
      </form>
    </AuthShell>
  );
}
