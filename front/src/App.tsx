import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError, base, json, mediaUrl, mock } from './api'
import {
  getState,
  saveTake,
  saveTrack,
  setState,
  takes,
  tracks,
  trackKey,
  type Download,
} from './device'
import {
  clock,
  emptyHome,
  localDay,
  message,
  type Home,
  type Lesson,
  type LocalTake,
  type Mode,
  type RemoteTake,
  type Song,
} from './types'
import { sync } from './sync'
import Recorder from './Recorder'
import Player from './Player'
import Install from './Install'

const ownerKey = 'cue-owner:' + base + ':' + mock
const labels = {
  home: '홈',
  practice: '연습',
  lessons: '레슨',
  history: '기록',
} as const
type Tab = keyof typeof labels | 'feedback'
const statusLabels = {
  local: '기기에 저장됨',
  uploading: '업로드 중',
  uploaded: '업로드 완료',
  failed: '업로드 실패',
}
const evaluationLabels = {
  not_requested: '평가 미요청',
  queued: '평가 대기',
  processing: '평가 중',
  completed: '평가 완료',
  failed: '평가 실패',
}
interface Snapshot {
  home: Home
  songs: Song[]
  remote: RemoteTake[]
  lessons: Lesson[]
  date: string
}
export default function App() {
  const [owner, setOwner] = useState(''),
    [error, setError] = useState(''),
    [token, setToken] = useState(0)
  useEffect(() => {
    let live = true
    async function identify() {
      try {
        const { id } = await api<{ id: string }>('/me')
        if (live) {
          localStorage.setItem(ownerKey, id)
          setOwner(id)
          setError('')
        }
      } catch (e) {
        if (!live) return
        const cached = localStorage.getItem(ownerKey)
        if (cached && !(e instanceof ApiError && [401, 403].includes(e.status)))
          setOwner(cached)
        else {
          localStorage.removeItem(ownerKey)
          setOwner('')
          setError(
            navigator.onLine
              ? '사용자 확인 실패 · ' + message(e)
              : '첫 실행에는 인터넷 연결이 필요해요.',
          )
        }
      }
    }
    const visible = () => {
      if (!document.hidden) void identify()
    }
    void identify()
    window.addEventListener('online', visible)
    window.addEventListener('cue-identity', visible)
    document.addEventListener('visibilitychange', visible)
    return () => {
      live = false
      window.removeEventListener('online', visible)
      window.removeEventListener('cue-identity', visible)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [token])
  return owner ? (
    <Studio key={owner} owner={owner} />
  ) : (
    <main>
      <h1>Cue 연습실</h1>
      <p>{error || '연습실 여는 중…'}</p>
      {error && (
        <button onClick={() => setToken((x) => x + 1)}>다시 시도</button>
      )}
    </main>
  )
}
function Studio({ owner }: { owner: string }) {
  const [tab, setTab] = useState<Tab>('home'),
    [local, setLocal] = useState<LocalTake[]>([]),
    [downloads, setDownloads] = useState<Download[]>([]),
    [data, setData] = useState<Snapshot>({
      home: emptyHome,
      songs: [],
      remote: [],
      lessons: [],
      date: '',
    }),
    [notice, setNotice] = useState(''),
    [connected, setConnected] = useState(navigator.onLine)
  const [mode, setMode] = useState<Mode>('vocal'),
    [instrument, setInstrument] = useState(''),
    [query, setQuery] = useState(''),
    [selected, setSelected] = useState(''),
    [busy, setBusy] = useState(false),
    [current, setCurrent] = useState(''),
    [detail, setDetail] = useState<RemoteTake | null>(null),
    [lesson, setLesson] = useState<Lesson | null>(null),
    [lessonMode, setLessonMode] = useState<Mode>('vocal'),
    [settings, setSettings] = useState(false)
  const live = useRef(true)
  const readLocal = useCallback(async () => {
    const [items, mrs] = await Promise.all([takes(owner), tracks(owner)])
    if (live.current) {
      setLocal(items)
      setDownloads(mrs)
    }
  }, [owner])
  const refresh = useCallback(async () => {
    const [home, songs, remote, lessons] = await Promise.all([
      api<Home>('/home', {}, owner),
      api<{ items: Song[] }>('/songs'),
      api<{ items: RemoteTake[] }>('/recordings', {}, owner),
      api<{ items: Lesson[] }>('/lessons', {}, owner),
    ])
    const next = {
      home,
      songs: songs.items,
      remote: remote.items,
      lessons: lessons.items,
      date: new Date().toISOString(),
    }
    await setState(owner, 'snapshot', next)
    if (live.current) {
      setData(next)
      setConnected(true)
    }
  }, [owner])
  const synchronize = useCallback(
    async (manual?: string) => {
      try {
        await sync(
          owner,
          () => {
            void readLocal()
          },
          manual,
        )
        if (navigator.onLine) await refresh()
      } catch (e) {
        if (live.current) {
          setConnected(false)
          if (manual) setNotice(message(e))
        }
      }
    },
    [owner, readLocal, refresh],
  )
  useEffect(() => {
    live.current = true
    let mounted = true
    async function init() {
      const cached = await getState<Snapshot>(owner, 'snapshot')
      if (cached && mounted) setData(cached)
      await readLocal()
      if (mounted) await synchronize()
    }
    void init().catch((e) => setNotice(message(e)))
    const enter = () => {
        if (!document.hidden) void synchronize()
      },
      offline = () => setConnected(false)
    window.addEventListener('online', enter)
    window.addEventListener('offline', offline)
    document.addEventListener('visibilitychange', enter)
    const timer = setInterval(enter, 30000)
    return () => {
      mounted = false
      live.current = false
      clearInterval(timer)
      window.removeEventListener('online', enter)
      window.removeEventListener('offline', offline)
      document.removeEventListener('visibilitychange', enter)
    }
  }, [owner, readLocal, synchronize])
  const songList = [...data.songs]
  for (const d of downloads) {
    if (!songList.some((s) => s.id === d.song.id)) songList.push(d.song)
  }
  const filtered = songList.filter((s) => (s.title + s.artist).includes(query))
  const catalogSong = filtered.find((s) => s.id === selected) ?? filtered[0]
  const song =
    !connected && catalogSong
      ? ((
          downloads.find((d) => d.key === trackKey(catalogSong)) ??
          downloads.find((d) => d.song.id === catalogSong.id)
        )?.song ?? catalogSong)
      : catalogSong
  const mr = song && downloads.find((d) => d.key === trackKey(song))
  const entry = local.find((t) => t.clientRecordingId === current),
    server = data.remote.find((t) => t.clientRecordingId === current),
    serverId = server?.id ?? entry?.serverId
  useEffect(() => {
    let active = true
    if (tab === 'feedback' && serverId && connected)
      void api<RemoteTake>('/recordings/' + serverId, {}, owner)
        .then((r) => {
          if (active) setDetail(r)
        })
        .catch((e) => {
          if (active) setNotice(message(e))
        })
    return () => {
      active = false
    }
  }, [serverId, tab, connected, owner, data.date])
  const open = (id: string) => {
    setCurrent(id)
    setDetail(null)
    setNotice('')
    setTab('feedback')
  }
  const history = new Map<string, LocalTake | RemoteTake>()
  for (const r of local) history.set(r.clientRecordingId, r)
  for (const r of data.remote) history.set(r.clientRecordingId, r)
  const sorted = [...history.values()].sort((a, b) =>
    b.recordedAt.localeCompare(a.recordedAt),
  )
  const pending = local.filter(
    (t) =>
      localDay(t.recordedAt) === localDay(new Date()) &&
      !data.remote.some((r) => r.clientRecordingId === t.clientRecordingId),
  )
  const today =
    data.date && localDay(data.date) === localDay(new Date())
      ? data.home.todayPracticeMs
      : 0
  const selectedTake = detail ?? entry ?? server
  const cachedMr =
    selectedTake &&
    downloads.find(
      (d) =>
        d.song.id === selectedTake.songId &&
        d.song.backingTrackVersion === selectedTake.backingTrackVersion,
    )
  async function act(fn: () => Promise<void>) {
    try {
      setNotice('')
      await fn()
    } catch (e) {
      setNotice(message(e))
    }
  }
  return (
    <>
      <main>
        <header>
          <span className="brand">
            Cue<span>●</span>
          </span>
          <small>
            {mock ? '개발 모의 서버' : connected ? '연습실' : '오프라인'}
          </small>
        </header>
        {notice && <p role="alert">{notice}</p>}
        {tab === 'home' && (
          <>
            <h1>오늘의 연습</h1>
            <section className="hero">
              <small>일일 목표 · {data.home.dailyGoalMinutes}분</small>
              <h2>
                {Math.floor(today / 60000)}
                <small>분 연습</small>
              </h2>
              <progress
                max={data.home.dailyGoalMinutes * 60000}
                value={today}
              />
              <p>
                목표까지{' '}
                {Math.max(
                  0,
                  Math.ceil(
                    (data.home.dailyGoalMinutes * 60000 - today) / 60000,
                  ),
                )}
                분
              </p>
              <button onClick={() => setTab('practice')}>연습 시작 →</button>
            </section>
            <small>
              {data.date
                ? '서버 집계 확인 ' +
                  new Date(data.date).toLocaleString('ko-KR')
                : '서버 집계 확인 전'}
            </small>
            {pending.length > 0 && (
              <p>
                기기 저장 {pending.length}건 ·{' '}
                {clock(pending.reduce((a, t) => a + t.durationMs, 0))} (분:초)
              </p>
            )}
            <section>
              <h2>최근 평가 점수</h2>
              {data.home.latestScore === null
                ? '아직 평가 기록이 없어요'
                : data.home.latestScore + '점'}
            </section>
            <section>
              <h2>내 보컬 음역대</h2>
              <button onClick={() => setSettings(true)}>
                {data.home.vocalRange
                  ? data.home.vocalRange.lowestNote +
                    ' – ' +
                    data.home.vocalRange.highestNote
                  : '음역대 입력'}
              </button>{' '}
              <button onClick={() => setSettings(!settings)}>
                목표·음역대 수정
              </button>
              {settings && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    const f = new FormData(e.currentTarget)
                    void act(async () => {
                      const low = String(f.get('low')).trim(),
                        high = String(f.get('high')).trim()
                      if (Boolean(low) !== Boolean(high))
                        throw Error('최저음과 최고음을 함께 입력하세요.')
                      await api(
                        '/me/practice-settings',
                        json('PATCH', {
                          dailyGoalMinutes: Number(f.get('goal')),
                          vocalRange: low
                            ? { lowestNote: low, highestNote: high }
                            : null,
                        }),
                        owner,
                      )
                      await refresh()
                      setSettings(false)
                    })
                  }}
                >
                  <label>
                    목표 시간(분)
                    <input
                      name="goal"
                      type="number"
                      min="1"
                      required
                      defaultValue={data.home.dailyGoalMinutes}
                    />
                  </label>
                  <label>
                    최저음
                    <input
                      name="low"
                      pattern="[A-G]#?[0-8]"
                      placeholder="C4"
                      defaultValue={data.home.vocalRange?.lowestNote}
                    />
                  </label>
                  <label>
                    최고음
                    <input
                      name="high"
                      pattern="[A-G]#?[0-8]"
                      placeholder="F#5"
                      defaultValue={data.home.vocalRange?.highestNote}
                    />
                  </label>
                  <button>설정 저장</button>
                </form>
              )}
            </section>
            <Install />
          </>
        )}
        {tab === 'practice' && (
          <>
            <h1>연습실</h1>
            <fieldset disabled={busy}>
              <label>
                연습 모드
                <select
                  value={mode}
                  onChange={(e) => setMode(e.target.value as Mode)}
                >
                  <option value="vocal">보컬</option>
                  <option value="instrument">악기</option>
                </select>
              </label>
              {mode === 'instrument' && (
                <label>
                  악기명
                  <input
                    value={instrument}
                    onChange={(e) => setInstrument(e.target.value)}
                  />
                </label>
              )}
              <label>
                곡 검색
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="곡명 또는 아티스트"
                />
              </label>
              <label>
                곡 선택
                <select
                  value={song?.id ?? ''}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  {filtered.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} · {s.artist}
                    </option>
                  ))}
                </select>
              </label>
              {song && (
                <button
                  disabled={!!mr || !connected}
                  onClick={() =>
                    void act(async () => {
                      const r = await fetch(mediaUrl(song.backingTrackUrl))
                      if (!r.ok) throw Error('반주 다운로드 실패')
                      const blob = await r.blob()
                      if (!blob.size) throw Error('빈 반주 파일')
                      await saveTrack(owner, song, blob)
                      await readLocal()
                    })
                  }
                >
                  {mr ? '다운로드 완료' : '오프라인용 다운로드'}
                </button>
              )}
            </fieldset>
            {song && (mr || connected) ? (
              <Recorder
                key={trackKey(song)}
                song={song}
                backing={mr?.blob}
                mode={mode}
                instrument={instrument.trim()}
                busy={setBusy}
                save={async (t) => {
                  await saveTake(owner, t)
                  await readLocal()
                  open(t.clientRecordingId)
                  void synchronize()
                }}
              />
            ) : (
              <p>
                {connected
                  ? '곡을 찾지 못했어요.'
                  : '이 곡은 인터넷 연결 또는 미리 받은 반주가 필요해요.'}
              </p>
            )}
          </>
        )}
        {tab === 'history' && (
          <>
            <h1>연습 기록</h1>
            {!sorted.length && <p>아직 저장한 녹음이 없어요.</p>}
            {sorted.map((t) => (
              <button
                className="list"
                key={t.clientRecordingId}
                onClick={() => open(t.clientRecordingId)}
              >
                <strong>{t.songTitle}</strong>
                <span>
                  {localDay(t.recordedAt)} · {t.instrumentName || '보컬'} ·{' '}
                  {clock(t.durationMs)}
                </span>
              </button>
            ))}
          </>
        )}
        {tab === 'feedback' && (
          <>
            <h1>녹음 피드백</h1>
            <h2>{selectedTake?.songTitle}</h2>
            <section>
              <small>
                {server
                  ? '업로드 완료'
                  : entry
                    ? statusLabels[entry.upload]
                    : '불러오는 중'}
              </small>
              {entry?.error && <p>{entry.error}</p>}
              {entry && !server && entry.upload !== 'uploaded' && (
                <button onClick={() => void synchronize(current)}>
                  다시 시도
                </button>
              )}
            </section>
            {(entry || detail) && (
              <Player
                key={current}
                mic={entry?.blob ?? mediaUrl(detail!.audioUrl)}
                mr={
                  cachedMr?.blob ?? mediaUrl((detail ?? entry)!.backingTrackUrl)
                }
                offset={(detail ?? entry)!.mrStartOffsetMs}
                duration={(detail ?? entry)!.durationMs}
              />
            )}
            <section>
              <h2>
                {
                  evaluationLabels[
                    (detail ?? server)?.evaluationStatus ?? 'not_requested'
                  ]
                }
              </h2>
              {(detail ?? server)?.evaluationStatus === 'completed' ? (
                <>
                  <strong>{(detail ?? server)?.score}점</strong>
                  <p>{detail?.feedback?.summary}</p>
                  {[
                    ...(detail?.feedback?.strengths ?? []),
                    ...(detail?.feedback?.improvements ?? []),
                  ].map((s, i) => (
                    <p key={i}>{s}</p>
                  ))}
                </>
              ) : (
                <p>아직 평가 기록이 없어요</p>
              )}
            </section>
          </>
        )}
        {tab === 'lessons' && (
          <>
            <h1>레슨</h1>
            <div className="tabs">
              {(['vocal', 'instrument'] as const).map((m) => (
                <button
                  key={m}
                  aria-pressed={lessonMode === m}
                  onClick={() => {
                    setLessonMode(m)
                    setLesson(null)
                  }}
                >
                  {m === 'vocal' ? '보컬' : '악기'}
                </button>
              ))}
            </div>
            {data.lessons
              .filter((l) => l.mode === lessonMode)
              .map((l) => (
                <button
                  className="list"
                  key={l.id}
                  onClick={() =>
                    void act(async () => {
                      setLesson(
                        await api<Lesson>('/lessons/' + l.id, {}, owner),
                      )
                    })
                  }
                >
                  <strong>{l.title}</strong>
                  <span>
                    {l.level} · {l.estimatedMinutes}분{' '}
                    {l.completed ? '· 완료' : ''}
                  </span>
                </button>
              ))}
            {lesson && (
              <section>
                <h2>{lesson.title}</h2>
                <p>{lesson.description}</p>
                <ol>
                  {lesson.steps?.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ol>
                <button
                  onClick={() =>
                    void act(async () => {
                      const result = await api<{ completed: boolean }>(
                        '/lessons/' + lesson.id + '/completion',
                        json('PUT', { completed: !lesson.completed }),
                        owner,
                      )
                      setLesson({ ...lesson, completed: result.completed })
                      await refresh()
                    })
                  }
                >
                  {lesson.completed ? '완료 취소' : '완료 표시'}
                </button>
              </section>
            )}
          </>
        )}
      </main>
      <nav aria-label="하단 탐색">
        {(Object.keys(labels) as (keyof typeof labels)[]).map((k) => (
          <button
            disabled={busy}
            key={k}
            aria-current={
              tab === k || (tab === 'feedback' && k === 'history')
                ? 'page'
                : undefined
            }
            onClick={() => {
              setNotice('')
              setTab(k)
            }}
          >
            {labels[k]}
          </button>
        ))}
      </nav>
    </>
  )
}
