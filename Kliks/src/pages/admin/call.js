// Turns a dropped connection into the same { error } shape the API client uses.
export const call = (promise) =>
  promise.catch(() => ({ error: 'Could not reach the server. Check your connection and try again.' }));
