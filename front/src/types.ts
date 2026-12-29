export type Mode = 'vocal' | 'instrument'
export type Evaluation =
  'not_requested' | 'queued' | 'processing' | 'completed' | 'failed'
export type Upload = 'local' | 'uploading' | 'uploaded' | 'failed'
export interface Song {
  guideNotes?: { startMs: number; endMs: number; midi: number }[] | null
  id: string
  title: string
  artist: string
  durationMs: number
  backingTrackUrl: string
  backingTrackVersion: string
}
export interface Lesson {
  id: string
  title: string
  mode: Mode
  level: string
  estimatedMinutes: number
  completed: boolean
  description?: string
  steps?: string[]
}
export interface Home {
  dailyGoalMinutes: number
  todayPracticeMs: number
  latestScore: number | null
  vocalRange: { lowestNote: string; highestNote: string } | null
}
export interface Attempt {
  clientRecordingId: string
  songId: string
  songTitle: string
  backingTrackVersion: string
  mode: Mode
  instrumentName: string | null
  recordedAt: string
  durationMs: number
  mrStartOffsetMs: number
}
export interface Result {
  evaluationStatus: Evaluation
  score: number | null
  feedback: {
    summary: string
    strengths: string[]
    improvements: string[]
  } | null
}
export interface LocalTake extends Attempt {
  blob: Blob
  backingTrackUrl: string
  upload: Upload
  serverId?: string
  error?: string
  retryAt?: number
  permanent?: boolean
}
export interface RemoteTake extends Attempt, Result {
  id: string
  createdAt: string
  audioUrl: string
  backingTrackUrl: string
}
export const emptyHome: Home = {
  dailyGoalMinutes: 20,
  todayPracticeMs: 0,
  latestScore: null,
  vocalRange: null,
}
export const localDay = (date: string | Date) =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(date))
export const clock = (ms: number) => {
  const s = Math.floor(ms / 1000)
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}
export const message = (e: unknown) =>
  e instanceof Error ? e.message : '처리에 실패했어요.'
