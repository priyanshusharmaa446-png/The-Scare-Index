import { useState } from 'react';

export default function AuthCard({ isSignUp = false, onSubmit, statusMessage = '' }) {
  const [signUpMode, setSignUpMode] = useState(isSignUp);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      await onSubmit(signUpMode ? { name, email, password } : { email, password }, signUpMode);
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to sign in right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleMode = () => {
    setSignUpMode((currentMode) => !currentMode);
  };

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <a className="auth-brand" href="/" aria-label="The Scare Index home">
          <span className="auth-brand-mark" aria-hidden="true">S</span>
          <span>The Scare Index</span>
        </a>

        <header className="auth-header">
          <h1 className="auth-title" id="auth-title">
            {signUpMode ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="auth-description">
            {signUpMode
              ? 'Sign up to get started.'
              : 'Sign in to continue to your account.'}
          </p>
          {statusMessage && <p className="auth-error" role="alert">{statusMessage}</p>}
        </header>

        <form className="auth-form" onSubmit={handleSubmit}>
          {signUpMode && (
            <div className="auth-field">
              <label htmlFor="auth-name">Full name</label>
              <input
                id="auth-name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Your name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </div>
          )}

          <div className="auth-field">
            <label htmlFor="auth-email">Email address</label>
            <input
              id="auth-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="auth-field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              name="password"
              type="password"
              autoComplete={signUpMode ? 'new-password' : 'current-password'}
              placeholder="Enter your password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Please wait…' : signUpMode ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="auth-switch">
          {signUpMode ? 'Already have an account?' : 'New to The Scare Index?'}
          <button
            className="auth-switch-button"
            type="button"
            onClick={toggleMode}
            disabled={isSubmitting}
          >
            {signUpMode ? 'Sign in' : 'Sign up'}
          </button>
        </p>
      </section>
    </main>
  );
}
