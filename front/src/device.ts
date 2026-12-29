import type { Song, LocalTake } from './types'
export interface Download {
  key: string
  song: Song
  blob: Blob
}
type Store = 'takes' | 'tracks' | 'state'
const connections = new Map<string, Promise<IDBDatabase>>()
function database(owner: string) {
  if (!connections.has(owner)) {
    connections.set(
      owner,
      new Promise((resolve, reject) => {
        const r = indexedDB.open(
          JSON.stringify([
            'cue-device',
            import.meta.env.VITE_API_BASE_URL || '/api',
            import.meta.env.VITE_MOCK_MODE === 'true',
            owner,
          ]),
          1,
        )
        r.onupgradeneeded = () => {
          for (const s of ['takes', 'tracks', 'state'])
            r.result.createObjectStore(s)
        }
        r.onsuccess = () => resolve(r.result)
        r.onerror = () => {
          connections.delete(owner)
          reject(r.error)
        }
      }),
    )
  }
  return connections.get(owner)!
}
async function operation<T>(
  owner: string,
  store: Store,
  mode: IDBTransactionMode,
  perform: (s: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await database(owner)
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(store, mode),
      req = perform(tx.objectStore(store))
    tx.oncomplete = () => resolve(req.result)
    tx.onabort = () =>
      reject(tx.error ?? req.error ?? new Error('기기 저장 실패'))
    tx.onerror = () => reject(tx.error ?? req.error)
  })
}
export const tracks = (o: string) =>
  operation<Download[]>(o, 'tracks', 'readonly', (s) => s.getAll())
export const takes = (o: string) =>
  operation<LocalTake[]>(o, 'takes', 'readonly', (s) => s.getAll())
export const saveTake = (o: string, t: LocalTake) =>
  operation(o, 'takes', 'readwrite', (s) => s.put(t, t.clientRecordingId))
export const trackKey = (s: Song) =>
  JSON.stringify([s.id, s.backingTrackVersion])
export const saveTrack = (o: string, s: Song, blob: Blob) =>
  operation(o, 'tracks', 'readwrite', (t) =>
    t.put({ key: trackKey(s), song: s, blob }, trackKey(s)),
  )
export const getState = <T>(o: string, k: string) =>
  operation<T | undefined>(o, 'state', 'readonly', (s) => s.get(k))
export const setState = <T>(o: string, k: string, v: T) =>
  operation(o, 'state', 'readwrite', (s) => s.put(v, k))
