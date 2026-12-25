import {
  emptyHome,
  localDay,
  type LocalTake,
  type RemoteTake,
  type Home,
  type Lesson,
  type Song,
} from './types'
import { getState, setState } from './device'
export const base = (import.meta.env.VITE_API_BASE_URL || '/api').replace(
  /\/$/,
  '',
)
export const mock = import.meta.env.VITE_MOCK_MODE === 'true'
export const origin = new URL(base, location.href).origin
export const mediaUrl = (url: string) => new URL(url, origin).href
export class ApiError extends Error {
  constructor(
    public status: number,
    msg: string,
  ) {
    super(msg)
  }
}
const mockUser = 'mock-practice'
const song: Song = {
  id: 'click',
  title: '네 박자 클릭 연습',
  artist: 'Cue 연습실',
  durationMs: 8000,
  backingTrackVersion: 'v1',
  backingTrackUrl: '/mock/click-v1.wav',
}
const lessons: Lesson[] = [
  {
    id: 'breath',
    title: '네 박 허밍',
    mode: 'vocal',
    level: '입문',
    estimatedMinutes: 3,
    completed: false,
    steps: [
      '편안한 음을 고르세요.',
      '네 박 동안 허밍하세요.',
      '숨을 고르고 반복하세요.',
    ],
  },
  {
    id: 'pulse',
    title: '한 음으로 박 맞추기',
    mode: 'instrument',
    level: '입문',
    estimatedMinutes: 4,
    completed: false,
    steps: [
      '편안한 음을 선택하세요.',
      '클릭과 함께 연주하세요.',
      '녹음을 들어보세요.',
    ],
  },
]
async function simulated(path: string, init: RequestInit) {
  if (path === '/me') return { id: mockUser }
  const rows = (await getState<RemoteTake[]>(mockUser, 'mockRows')) ?? []
  if (path === '/home')
    return {
      ...emptyHome,
      ...(await getState<Home>(mockUser, 'settings')),
      todayPracticeMs: rows
        .filter((r) => localDay(r.recordedAt) === localDay(new Date()))
        .reduce((a, r) => a + r.durationMs, 0),
    }
  if (path === '/me/practice-settings') {
    const s = {
      ...(await getState<Home>(mockUser, 'settings')),
      ...JSON.parse(String(init.body)),
    }
    await setState(mockUser, 'settings', s)
    return s
  }
  if (path.startsWith('/songs'))
    return path.startsWith('/songs/') ? song : { items: [song] }
  if (path.startsWith('/lessons')) {
    const list = (await getState<Lesson[]>(mockUser, 'mockLessons')) ?? lessons
    const id = path.split('/')[2]
    if (!id) return { items: list }
    const l = list.find((v) => v.id === id)!
    if (init.method === 'PUT') {
      const completed = Boolean(JSON.parse(String(init.body)).completed)
      await setState(
        mockUser,
        'mockLessons',
        list.map((item) => (item.id === id ? { ...item, completed } : item)),
      )
      return { completed }
    }
    return l
  }
  if (path === '/recordings' && init.method === 'POST') {
    const f = init.body as FormData,
      id = String(f.get('clientRecordingId'))
    if (!rows.some((r) => r.clientRecordingId === id)) {
      rows.push({
        ...Object.fromEntries(f),
        audio: undefined,
        id,
        clientRecordingId: id,
        createdAt: new Date().toISOString(),
        songTitle: song.title,
        durationMs: Number(f.get('durationMs')),
        mrStartOffsetMs: Number(f.get('mrStartOffsetMs')),
        backingTrackUrl: song.backingTrackUrl,
        evaluationStatus: 'not_requested',
        score: null,
        feedback: null,
      } as unknown as RemoteTake)
      await setState(mockUser, 'mockRows', rows)
    }
    return { id, clientRecordingId: id }
  }
  return path === '/recordings'
    ? { items: rows }
    : rows.find((r) => r.id === path.split('/')[2])
}
export async function api<T>(
  path: string,
  init: RequestInit = {},
  owner?: string,
): Promise<T> {
  if (mock) {
    if (!navigator.onLine) throw new TypeError('오프라인')
    return (await simulated(path, init)) as T
  }
  const res = await fetch(base + path, {
    ...init,
    cache: 'no-store',
    credentials: 'include',
    headers: {
      ...(owner ? { 'X-Expected-User': owner } : {}),
      ...init.headers,
    },
  })
  if (!res.ok) {
    const error = await res.json().catch(() => ({}))
    throw new ApiError(res.status, error.message || '요청 실패 ' + res.status)
  }
  return res.json()
}
export const json = (method: string, data: unknown) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data),
})
export function uploadBody(t: LocalTake) {
  const f = new FormData()
  f.append(
    'audio',
    t.blob,
    t.blob.type.includes('mp4') ? 'take.mp4' : 'take.webm',
  )
  for (const k of [
    'clientRecordingId',
    'songId',
    'backingTrackVersion',
    'mode',
    'instrumentName',
    'recordedAt',
    'durationMs',
    'mrStartOffsetMs',
  ] as const) {
    if (t[k] != null) f.append(k, String(t[k]))
  }
  return f
}
