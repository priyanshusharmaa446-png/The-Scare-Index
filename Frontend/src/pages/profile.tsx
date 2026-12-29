import { useEffect, useState } from 'react';
import { apiFetch } from '../api.js';
// @ts-ignore - Vite handles CSS side-effect imports.
import './profile.css';

type ProfileData = {
  name: string;
  email: string;
  wishlist: string[];
};

type ProfileProps = {
  user: { email?: string } | null;
  onExplore: () => void;
};

export default function Profile({ user, onExplore }: ProfileProps) {
  const userEmail = typeof user?.email === 'string' ? user.email.trim() : '';
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loadedEmail, setLoadedEmail] = useState('');
  const [error, setError] = useState('');
  const [updatingTitle, setUpdatingTitle] = useState<string | null>(null);
  const [wishlistMessage, setWishlistMessage] = useState('');
  const [wishlistError, setWishlistError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    if (!userEmail) {
      return () => controller.abort();
    }

    async function loadProfile() {
      try {
        const profileUrl = new URL('/api/profile', window.location.origin);
        profileUrl.searchParams.set('userEmail', userEmail);
        const response = await apiFetch(profileUrl, { signal: controller.signal });
        const result = await response.json();

        if (!response.ok) {
          throw new Error(result.error || 'Unable to load your profile.');
        }
        if (
          !result ||
          typeof result.name !== 'string' ||
          typeof result.email !== 'string'
        ) {
          throw new Error('The profile service returned invalid account data.');
        }

        const wishlist = Array.isArray(result.wishlist)
          ? result.wishlist.filter((title: unknown): title is string => typeof title === 'string')
          : [];

        setProfile({ name: result.name, email: result.email, wishlist });
        setError('');
        setLoadedEmail(userEmail);
      } catch (profileError) {
        if (!controller.signal.aborted) {
          setError(
            profileError instanceof Error
              ? profileError.message
              : 'Unable to load your profile.',
          );
          setLoadedEmail(userEmail);
        }
      }
    }

    loadProfile();
    return () => controller.abort();
  }, [userEmail]);

  const markAsWatched = async (title: string) => {
    setUpdatingTitle(title);
    setWishlistMessage('');
    setWishlistError('');

    try {
      const response = await apiFetch('/api/profile/wishlist', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userEmail, title }),
      });
      const result = await response.json();

      if (!response.ok) {
        throw new Error(result?.error || 'Unable to update your wishlist.');
      }
      if (
        !result ||
        typeof result.removed !== 'boolean' ||
        !Array.isArray(result.wishlist) ||
        result.wishlist.some((entry: unknown) => typeof entry !== 'string')
      ) {
        throw new Error('The wishlist service returned an invalid response.');
      }

      setProfile((currentProfile) => (
        currentProfile
          ? { ...currentProfile, wishlist: result.wishlist }
          : currentProfile
      ));
      setWishlistMessage(result.removed
        ? `${title} was marked as watched and removed from your wishlist.`
        : `${title} was already removed from your wishlist.`);
    } catch (wishlistUpdateError) {
      setWishlistError(
        wishlistUpdateError instanceof Error
          ? wishlistUpdateError.message
          : 'Unable to update your wishlist.',
      );
    } finally {
      setUpdatingTitle(null);
    }
  };

  if (!userEmail) {
    return (
      <main className="profile-page">
        <p className="profile-card__error" role="alert">Sign in to view your profile.</p>
      </main>
    );
  }

  const isLoading = loadedEmail !== userEmail;

  return (
    <main className="profile-page">
      <section className="profile-card" aria-labelledby="profile-title">
        <p className="profile-card__eyebrow">YOUR ACCOUNT</p>
        <h1 className="profile-card__title" id="profile-title">Profile</h1>

        {isLoading && <p className="profile-card__status" role="status">Loading profile…</p>}
        {!isLoading && error && <p className="profile-card__error" role="alert">{error}</p>}

        {!isLoading && !error && profile && (
          <>
            <dl className="profile-details">
              <div>
                <dt>Name</dt>
                <dd>{profile.name}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{profile.email}</dd>
              </div>
            </dl>

            <section className="profile-wishlist" aria-labelledby="wishlist-title">
              <h2 id="wishlist-title">Wishlist</h2>
              {wishlistMessage && (
                <p className="profile-wishlist__message" role="status">{wishlistMessage}</p>
              )}
              {wishlistError && (
                <p className="profile-wishlist__error" role="alert">{wishlistError}</p>
              )}
              {profile.wishlist.length > 0 ? (
                <ul className="profile-wishlist__list">
                  {profile.wishlist.map((title) => (
                    <li key={title}>
                      <span>{title}</span>
                      <button
                        type="button"
                        aria-label={`Mark ${title} as watched and remove it from your wishlist`}
                        disabled={updatingTitle !== null}
                        onClick={() => markAsWatched(title)}
                      >
                        {updatingTitle === title ? 'Updating…' : 'Watched'}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="profile-wishlist__empty">
                  <p>Your wishlist is empty.</p>
                  <button type="button" onClick={onExplore}>Explore movies</button>
                </div>
              )}
            </section>
          </>
        )}
      </section>
    </main>
  );
}
