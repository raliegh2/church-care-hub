import { useEffect, useState, type FormEvent } from 'react';
import { Brand } from '../components/Brand';
import { secureSignIn, SecureLoginError } from '../lib/secureAuth';
import { canonicalAppOrigin, backend, accountRequest } from '../lib/backend';
import {
  isPasswordPolicyError,
  meetsPasswordPolicy,
  MIN_PASSWORD_LENGTH,
  PASSWORD_REQUIREMENTS,
} from '../lib/passwordPolicy';

/** A message carried over from a finished password recovery or a failed link. */
export interface AuthNotice {
  text: string;
  isError: boolean;
}

export function AuthPage({ notice }: { notice?: AuthNotice | null }) {
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState(notice?.text ?? '');
  const [isError, setIsError] = useState(notice?.isError ?? false);
  const [busy, setBusy] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  // Shown after any failed sign-in, never conditioned on whether the account
  // exists, so it cannot be used to probe for registered addresses.
  const [showSetupHint, setShowSetupHint] = useState(false);
  const [registrationEnabled, setRegistrationEnabled] = useState(false);
  useEffect(() => {
    void accountRequest('config').then(({ data }) => setRegistrationEnabled(Boolean(data?.registrationEnabled)));
  }, []);

  // Recovery ends by signing out and returning here, so the outcome of the
  // reset has to be shown on this screen rather than the one that is going away.
  useEffect(() => {
    if (!notice) return;
    setMessage(notice.text);
    setIsError(notice.isError);
  }, [notice]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds > 0]);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || cooldownSeconds > 0) return;

    setMessage('');
    setIsError(false);
    setShowSetupHint(false);
    const form = new FormData(e.currentTarget);
    const normalizedEmail = email.trim().toLowerCase();
    const password = String(form.get('password'));
    const name = String(form.get('name') || '').trim();

    if (signup && !meetsPasswordPolicy(password)) {
      setIsError(true);
      setMessage(PASSWORD_REQUIREMENTS);
      return;
    }

    setBusy(true);
    try {
      if (signup) {
        const { data, error } = await backend.auth.signUp({
          email: normalizedEmail,
          password,
          options: {
            data: { display_name: name },
            emailRedirectTo: `${canonicalAppOrigin}/`,
          },
        });

        if (error) {
          setIsError(true);
          setMessage(
            error.status === 429
              ? 'Too many account requests. Please wait before trying again.'
              : isPasswordPolicyError(error)
                ? PASSWORD_REQUIREMENTS
                : 'The account could not be created. Check the details and try again.',
          );
        } else if (!data.session) {
          setMessage('Check your email to confirm your account. If you already registered, use “Forgot password?” instead.');
        }
      } else {
        await secureSignIn(normalizedEmail, password);
      }
    } catch (error) {
      setIsError(true);
      if (error instanceof SecureLoginError) {
        setMessage(error.message);
        if (error.retryAfterSeconds > 0) {
          setCooldownSeconds(error.retryAfterSeconds);
        } else if (!signup && error.status === 401) {
          // A rejected credential is indistinguishable from an account that was
          // never set up on this site, or one whose email was never confirmed.
          // Point at the route that resolves all three rather than leaving
          // people to re-type a password that was never going to work. Gated on
          // 401 so a service outage does not send anyone into a password reset.
          setShowSetupHint(true);
        }
      } else {
        setMessage('Sign-in is temporarily unavailable. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  async function sendReset() {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setIsError(true);
      setMessage('Enter your email address first.');
      return;
    }
    if (busy || cooldownSeconds > 0) return;

    setBusy(true);
    setIsError(false);
    const { error } = await backend.auth.resetPasswordForEmail(normalizedEmail, {
      redirectTo: `${canonicalAppOrigin}/`,
    });
    setBusy(false);

    if (error) {
      setIsError(true);
      setMessage(error.status === 429 ? 'Too many password-reset requests. Please wait before trying again.' : error.message);
      return;
    }

    setMessage('If an account exists for that email, a password-reset link is on its way.');
  }

  const locked = busy || cooldownSeconds > 0;
  const submitLabel = cooldownSeconds > 0
    ? `Try again in ${cooldownSeconds}s`
    : busy
      ? 'Please wait…'
      : signup
        ? 'Create account'
        : 'Sign in';

  return (
    <main className="auth-layout">
      <section className="auth-visual">
        <div className="auth-visual-content">
          <Brand subtitle="Care Ministry" />
          <img className="window-art" src="/ministry-window.svg" alt="" />
          <div className="auth-kicker">Care, coordinated</div>
          <h2>Every person seen.<br />Every need followed.</h2>
          <p>A secure workspace for ushers, pastors and administrators to care for visitors and members with clarity.</p>
          <blockquote>
            <strong>“Bear one another’s burdens.”</strong>
            <span>Galatians 6:2</span>
          </blockquote>
        </div>
      </section>

      <section className="auth-panel">
        <div className="auth-card">
          <div className="auth-card-header">
            <div className="auth-mobile-brand"><Brand subtitle="Care Ministry" /></div>
            <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
            <p>{signup ? 'Create an account, then choose the ministry role you serve in.' : 'Sign in to continue caring for your church community.'}</p>
          </div>

          {message && (
            <div className={`notice${isError ? ' error' : ''}`} role={isError ? 'alert' : 'status'} aria-live="polite">
              {message}
            </div>
          )}

          {showSetupHint && registrationEnabled && (
            <div className="notice" role="status" aria-live="polite">
              If you have not signed in on this site before, or never confirmed your email,
              use “Forgot password?” below to set the password for this account.
            </div>
          )}

          <form onSubmit={submit}>
            {signup && (
              <label>
                Full name
                <input name="name" autoComplete="name" placeholder="Your full name" required />
              </label>
            )}
            <label>
              Email address
              <input
                name="email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={event => setEmail(event.target.value)}
                required
              />
            </label>
            <label>
              Password
              <input
                name="password"
                type="password"
                minLength={signup ? MIN_PASSWORD_LENGTH : 6}
                autoComplete={signup ? 'new-password' : 'current-password'}
                placeholder={signup ? 'Create a secure password' : 'Enter your password'}
                required
              />
              {signup && <small>11+ characters with uppercase, lowercase, number and symbol.</small>}
            </label>

            {!signup && (
              <div className="auth-inline-action">
                <span>Secure ministry access</span>
                <button className="text-btn" type="button" disabled={locked} onClick={() => void sendReset()}>
                  Forgot password?
                </button>
              </div>
            )}

            <button className="primary auth-submit" disabled={locked}>{submitLabel}</button>
          </form>

          <div className="auth-switch">
            <span>{signup ? 'Already have an account?' : 'New here?'}</span>
            <button
              className="text-btn"
              disabled={busy || (!signup && !registrationEnabled)}
              onClick={() => {
                setSignup(!signup);
                setMessage('');
                setIsError(false);
                setCooldownSeconds(0);
                setShowSetupHint(false);
              }}
            >
              {signup ? 'Sign in' : 'Create an account and choose your role'}
            </button>
          </div>
          {!registrationEnabled && <p className="auth-footnote">New accounts and password recovery are temporarily unavailable. Contact your ministry administrator for help.</p>}
        </div>
      </section>
    </main>
  );
}
