/** Loads the login page anew, so nothing of this person stays in memory for the next one. */
export async function logOut(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST' });
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- a full load is the point
  window.location.assign('/login');
}
