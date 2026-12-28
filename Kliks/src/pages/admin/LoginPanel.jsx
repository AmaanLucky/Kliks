import { useState } from 'react';
import { forgotPassword, login, resetPassword, verifyOtp } from '../../api/images';
import { call } from './call';
import Message from './Message';
import { useSlow } from './useSlow';

const MIN_PASSWORD = 10;

const TITLES = { login: 'Admin login', code: 'Enter your code', password: 'Choose a new password' };

function PasswordField({ id, label, autoComplete, value, onChange, hint, autoFocus }) {
  return (
    <div>
      <label htmlFor={id} className="field-label">{label}</label>
      <input
        id={id}
        type="password"
        className="field"
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        autoFocus={autoFocus}
        required
      />
      {hint && <p id={`${id}-hint`} className="mt-2 text-sm text-muted">{hint}</p>}
    </div>
  );
}

/** Login, plus the forgot password steps: request a code, enter it, choose a new password. */
export default function LoginPanel({ initialMessage, onLogin }) {
  const [step, setStep] = useState('login');
  const [message, setMessage] = useState(initialMessage); // { tone, text }
  const [busy, setBusy] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [codeLimited, setCodeLimited] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const slow = useSlow(Boolean(busy));

  const fail = (text) => setMessage({ tone: 'error', text });

  const go = (next, nextMessage = null) => {
    setStep(next);
    setMessage(nextMessage);
    setCode('');
    setPassword('');
    setNewPassword('');
    setRepeat('');
  };

  // Resolves to the response, or null after showing the error.
  const send = async (name, promise) => {
    setBusy(name);
    setMessage(null);
    const data = await call(promise);
    setBusy('');
    if (!data.error) return data;
    fail(data.error);
    if (name === 'send') setCodeLimited(data.status === 429);
    return null;
  };

  const submitLogin = async () => {
    const data = await send('login', login('admin', password));
    if (data?.token) onLogin(data.token);
    else if (data) fail('Login failed. Please try again.');
  };

  const sendCode = async () => {
    const data = await send('send', forgotPassword());
    if (data) go('code', { tone: 'success', text: 'Code sent to your registered email.' });
  };

  const submitCode = async () => {
    if (code.length !== 6) return fail('Enter all 6 digits.');
    const data = await send('code', verifyOtp(code));
    if (data) {
      setResetToken(data.resetToken);
      go('password');
    }
  };

  const submitPassword = async () => {
    if (newPassword.length < MIN_PASSWORD) return fail(`Use at least ${MIN_PASSWORD} characters.`);
    if (newPassword !== repeat) return fail('The two passwords do not match.');
    const data = await send('password', resetPassword(resetToken, newPassword));
    if (data) go('login', { tone: 'success', text: 'Password updated. Log in with your new password.' });
  };

  const submit = { login: submitLogin, code: submitCode, password: submitPassword }[step];
  const button = {
    login: ['Log in', 'Logging in…'],
    code: ['Check code', 'Checking…'],
    password: ['Save new password', 'Saving…'],
  }[step];

  return (
    <div className="shell flex min-h-screen flex-col items-center pb-16 pt-28 sm:pt-40">
      <form
        key={step}
        noValidate
        className="w-full max-w-sm space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy) submit();
        }}
      >
        <h1 className="font-display text-3xl font-medium tracking-tight">{TITLES[step]}</h1>
        {/* Lets password managers save the login against an account name. */}
        <input type="text" name="username" autoComplete="username" value="admin" readOnly hidden />

        {step === 'login' && (
          <PasswordField id="password" label="Password" autoComplete="current-password" value={password} onChange={setPassword} autoFocus />
        )}
        {step === 'code' && (
          <div>
            <label htmlFor="code" className="field-label">6-digit code</label>
            <input
              id="code"
              className="field text-lg tracking-[0.3em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              aria-describedby="code-hint"
              autoFocus
              required
            />
            <p id="code-hint" className="mt-2 text-sm text-muted">It was emailed to you and works for 10 minutes.</p>
          </div>
        )}
        {step === 'password' && (
          <>
            <PasswordField
              id="new-password"
              label="New password"
              autoComplete="new-password"
              value={newPassword}
              onChange={setNewPassword}
              hint={`At least ${MIN_PASSWORD} characters`}
              autoFocus
            />
            <PasswordField id="repeat-password" label="Repeat new password" autoComplete="new-password" value={repeat} onChange={setRepeat} />
          </>
        )}

        {message && <Message tone={message.tone}>{message.text}</Message>}

        <button type="submit" className="btn-primary w-full" disabled={Boolean(busy)}>
          {busy === step ? button[1] : button[0]}
        </button>

        <div className="flex flex-wrap items-center gap-x-6 text-sm font-medium">
          {step !== 'password' && (
            <button type="button" className="min-h-[44px] underline underline-offset-4 disabled:opacity-60" onClick={sendCode} disabled={Boolean(busy)}>
              {busy === 'send' ? 'Sending code…' : step === 'login' ? 'Forgot password' : 'Send a new code'}
            </button>
          )}
          {step === 'login' && codeLimited && (
            <button type="button" className="min-h-[44px] underline underline-offset-4" onClick={() => go('code')}>
              I already have a code
            </button>
          )}
          {step !== 'login' && (
            <button type="button" className="min-h-[44px] underline underline-offset-4" onClick={() => go('login')} disabled={Boolean(busy)}>
              Back to login
            </button>
          )}
        </div>

        <p role="status" className="text-sm text-muted">
          {slow && 'The server is waking up. This can take up to a minute.'}
        </p>
      </form>
    </div>
  );
}
