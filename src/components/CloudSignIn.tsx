import { useState } from 'react';
import { backToSignIn, hadAccount, resendConfirmation, saveName, sendPasswordReset, setNewPassword, signIn, signInWithGoogle, signUp, useCloud } from '../cloud/cloud';
import { formatFriendCode } from '../cloud/presence';
import { MIN_PASSWORD } from '../cloud/validate';
import { useStore } from '../store/store';
import { Field } from './bits';
import { Icon } from './Icon';

type View = 'signup' | 'signin' | 'forgot';

/** The Google "G", as Google's sign-in guidelines show it. */
function GoogleG() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z" />
      <path fill="#FBBC05" d="M10.5 28.7A14.5 14.5 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

function PasswordInput({ id, value, onChange, autoComplete, invalid }: { id: string; value: string; onChange: (v: string) => void; autoComplete: 'new-password' | 'current-password'; invalid: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="pw-wrap">
      <input id={id} type={show ? 'text' : 'password'} autoComplete={autoComplete} value={value} maxLength={72} aria-invalid={invalid} autoCapitalize="none" spellCheck={false} onChange={(e) => onChange(e.target.value)} />
      <button type="button" className="pw-toggle" aria-pressed={show} onClick={() => setShow(!show)}>
        {show ? 'Hide' : 'Show'}
        <span className="sr-only"> password</span>
      </button>
    </div>
  );
}

/** Everything before the friend code: create an account or sign in (email + password), confirm email, reset password, pick a name. */
export function CloudSignIn() {
  const c = useCloud();
  const { data } = useStore();
  const [view, setView] = useState<View>(() => (hadAccount() ? 'signin' : 'signup'));
  const [email, setEmail] = useState(c.email);
  const [password, setPassword] = useState('');
  const [name, setName] = useState(data.settings.displayName);

  const err = c.error ? (
    <p className="field-error" role="alert">
      {c.error}
    </p>
  ) : null;
  const notice = c.notice ? <p className="banner banner-info" role="status">{c.notice}</p> : null;
  const invite = c.pendingInvite ? (
    <p className="banner banner-info">
      <Icon name="users" />
      <span>
        You were invited with code <strong>{formatFriendCode(c.pendingInvite)}</strong>. Finish setting up and we’ll add them.
      </span>
    </p>
  ) : null;

  if (c.phase === 'starting') return <p className="muted">Checking your account…</p>;

  if (c.phase === 'check-email') {
    return (
      <div className="stack">
        {notice}
        <p>
          We sent a confirmation link to <strong>{c.email}</strong>. Tap it, then come back here and sign in with your password.
        </p>
        <p className="muted small">It can take a minute, and sometimes lands in spam. The link may open in your browser rather than this app, and that’s fine: you’re confirmed either way.</p>
        {err}
        <div className="row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEmail(c.email);
              setView('signin');
              backToSignIn();
            }}
          >
            I’ve confirmed, sign in
          </button>
          <button type="button" className="btn btn-quiet" disabled={c.busy} onClick={() => void resendConfirmation()}>
            Resend email
          </button>
          <button type="button" className="link-btn" onClick={backToSignIn}>
            Use a different email
          </button>
        </div>
      </div>
    );
  }

  if (c.phase === 'reset-password') {
    return (
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void setNewPassword(password).then(() => setPassword(''));
        }}
      >
        <p>
          Choose a new password for <strong>{c.email}</strong>.
        </p>
        <Field label="New password" htmlFor="cloud-newpw" hint={`At least ${MIN_PASSWORD} characters.`}>
          <PasswordInput id="cloud-newpw" value={password} onChange={setPassword} autoComplete="new-password" invalid={!!c.error} />
        </Field>
        {err}
        <button type="submit" className="btn btn-primary" disabled={c.busy}>
          {c.busy ? 'Saving…' : 'Save new password'}
        </button>
      </form>
    );
  }

  if (c.phase === 'needs-name') {
    return (
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void saveName(name);
        }}
      >
        {notice}
        {invite}
        <p>You’re in. What should your friends call you?</p>
        <p className="muted small">Friends you add will be able to see when you’re studying (never your subject, sessions or notes). You can switch that off any time in Settings → Privacy.</p>
        <Field label="Your name" htmlFor="cloud-name" hint="1 to 30 characters. This is what your friends see.">
          <input id="cloud-name" autoComplete="given-name" autoFocus value={name} maxLength={30} aria-invalid={!!c.error} onChange={(e) => setName(e.target.value)} />
        </Field>
        {err}
        <button type="submit" className="btn btn-primary" disabled={c.busy}>
          {c.busy ? 'Setting up…' : 'Get my friend code'}
        </button>
      </form>
    );
  }

  // signed-out
  const switchView = (v: View) => {
    setView(v);
    backToSignIn(); // clears any message
  };

  if (view === 'forgot') {
    return (
      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void sendPasswordReset(email);
        }}
      >
        {notice}
        <p>Enter your email and we’ll send a link to choose a new password.</p>
        <Field label="Email" htmlFor="cloud-email">
          <input id="cloud-email" type="email" inputMode="email" autoComplete="email" value={email} maxLength={254} aria-invalid={!!c.error} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        {err}
        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={c.busy}>
            {c.busy ? 'Sending…' : 'Send reset link'}
          </button>
          <button type="button" className="link-btn" onClick={() => switchView('signin')}>
            Back to sign in
          </button>
        </div>
      </form>
    );
  }

  const signingUp = view === 'signup';
  return (
    <form
      className="stack"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void (signingUp ? signUp(email, password) : signIn(email, password));
      }}
    >
      {invite}
      {notice}
      <button type="button" className="btn btn-secondary btn-block btn-google" disabled={c.busy} onClick={() => void signInWithGoogle()}>
        <GoogleG /> Continue with Google
      </button>
      <p className="or-line muted small">
        <span>or use your email</span>
      </p>
      <div role="radiogroup" aria-label="Account" className="segmented segmented-sm">
        <button type="button" role="radio" aria-checked={signingUp} className={`segment${signingUp ? ' is-on' : ''}`} onClick={() => switchView('signup')}>
          Create account
        </button>
        <button type="button" role="radio" aria-checked={!signingUp} className={`segment${!signingUp ? ' is-on' : ''}`} onClick={() => switchView('signin')}>
          Sign in
        </button>
      </div>
      <Field label="Email" htmlFor="cloud-email">
        <input id="cloud-email" type="email" inputMode="email" autoComplete="email" value={email} maxLength={254} aria-invalid={!!c.error} onChange={(e) => setEmail(e.target.value)} />
      </Field>
      <Field label="Password" htmlFor="cloud-pw" hint={signingUp ? `At least ${MIN_PASSWORD} characters.` : undefined}>
        <PasswordInput id="cloud-pw" value={password} onChange={setPassword} autoComplete={signingUp ? 'new-password' : 'current-password'} invalid={!!c.error} />
      </Field>
      {err}
      <button type="submit" className="btn btn-primary" disabled={c.busy}>
        {c.busy ? (signingUp ? 'Creating…' : 'Signing in…') : signingUp ? 'Create account' : 'Sign in'}
      </button>
      {!signingUp && (
        <button type="button" className="link-btn" onClick={() => switchView('forgot')}>
          Forgot your password?
        </button>
      )}
    </form>
  );
}
