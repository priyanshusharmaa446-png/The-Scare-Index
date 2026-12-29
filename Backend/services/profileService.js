import HttpError from '../lib/httpError.js';
import { getUsers, loadMovies, persistUsers } from './dataStore.js';
import { requireSignedInUser } from './authService.js';

let pendingWishlistUpdate = Promise.resolve();

export function readUserProfile(emailValue) {
  const email = requireSignedInUser(emailValue);
  const user = getUsers().find((record) => record.email === email);
  const wishlist = user.wishlist ?? [];

  if (!Array.isArray(wishlist) || wishlist.some((title) => typeof title !== 'string')) {
    throw new Error('The saved wishlist is invalid.');
  }

  return {
    name: user.name,
    email: user.email,
    wishlist: [...wishlist],
  };
}

export function addMovieToWishlist(emailValue, title, identity) {
  const update = pendingWishlistUpdate.then(async () => {
    const email = requireSignedInUser(emailValue);
    const user = getUsers().find((record) => record.email === email);
    const movies = await loadMovies();

    if (!movies.some((movie) => movie.title === title) && !identity) {
      throw new HttpError(404, `No movie was found for "${title}".`);
    }

    const wishlist = user.wishlist ?? [];
    if (!Array.isArray(wishlist) || wishlist.some((entry) => typeof entry !== 'string')) {
      throw new Error('The saved wishlist is invalid.');
    }

    if (wishlist.includes(title)) {
      return { added: false, wishlist: [...wishlist] };
    }

    const previousWishlist = user.wishlist;
    user.wishlist = [...wishlist, title];
    try {
      await persistUsers();
    } catch (error) {
      user.wishlist = previousWishlist;
      throw error;
    }

    return { added: true, wishlist: [...user.wishlist] };
  });

  pendingWishlistUpdate = update.catch(() => {});
  return update;
}

export function removeMovieFromWishlist(emailValue, title) {
  const update = pendingWishlistUpdate.then(async () => {
    const email = requireSignedInUser(emailValue);
    const user = getUsers().find((record) => record.email === email);
    const wishlist = user.wishlist ?? [];

    if (!Array.isArray(wishlist) || wishlist.some((entry) => typeof entry !== 'string')) {
      throw new Error('The saved wishlist is invalid.');
    }

    if (!wishlist.includes(title)) {
      return { removed: false, wishlist: [...wishlist] };
    }

    const previousWishlist = user.wishlist;
    user.wishlist = wishlist.filter((entry) => entry !== title);
    try {
      await persistUsers();
    } catch (error) {
      user.wishlist = previousWishlist;
      throw error;
    }

    return { removed: true, wishlist: [...user.wishlist] };
  });

  pendingWishlistUpdate = update.catch(() => {});
  return update;
}
