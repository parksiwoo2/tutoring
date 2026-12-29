export function trackUrl(song: string, version: string) {
  return (
    '/api/media/tracks/' +
    encodeURIComponent(song) +
    '/' +
    encodeURIComponent(version)
  );
}
