// Leaves the app for another page (Google's sign-in). Its own module so tests can stub it:
// jsdom cannot navigate.
export function leaveFor(url: string): void {
  window.location.assign(url);
}
