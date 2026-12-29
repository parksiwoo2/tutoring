import { useEffect, useRef, useState } from 'react'
import { mediaUrl } from './api'
import type { Song } from './types'
import type { Download } from './device'

const tasks = [
  ['한 음 맞추기', '피아노 음을 듣고 ‘우’로 따라 부르세요.'],
  ['한 음 유지하기', '편한 음에서 ‘아’를 3초 동안 유지하세요.'],
  ['스케일 따라 부르기', '목표음을 따라 올라갔다 내려오세요.'],
  ['음정 간격 익히기', '첫 음에서 도착음으로 바로 이동하세요.'],
  [
    '듣고 따라 부르기',
    '짧은 가이드를 기억해서 부르세요. 결과에서 음을 확인하세요.',
  ],
  ['리듬·첫 박 연습', '클릭에 맞춰 타–타–쉬고–타를 부르세요.'],
  ['노래 한 소절 집중 연습', '곡과 구간을 고르고 같은 소절을 반복하세요.'],
]
type Point = { time: number; note: number }
type Take = { audio: AudioBuffer; points: Point[] }
function pitch(samples: Float32Array, rate: number) {
  let energy = 0
  for (const v of samples) energy += v * v
  if (energy / samples.length < 0.0001) return null
  let prior = 0,
    rising = false
  for (let lag = Math.floor(rate / 1000); lag < rate / 65; lag++) {
    let cross = 0,
      a = 0,
      b = 0
    for (let i = 0; i < 1024; i += 2) {
      const x = samples[i],
        y = samples[i + lag]
      cross += x * y
      a += x * x
      b += y * y
    }
    const score = cross / Math.sqrt(a * b || 1)
    if (rising && prior > 0.88 && score < prior)
      return 69 + 12 * Math.log2(rate / (lag - 1) / 440)
    rising = score > prior
    prior = score
  }
  return null
}

export default function Exercises({
  songs,
  downloads,
}: {
  songs: Song[]
  downloads: Download[]
}) {
  const [task, setTask] = useState<number | null>(null)
  return (
    <section>
      <h2>보컬 연습 과제</h2>
      {task === null ? (
        tasks.map(([name, description], i) => (
          <button className="list" key={name} onClick={() => setTask(i)}>
            <strong>{name}</strong>
            <span>{description}</span>
          </button>
        ))
      ) : (
        <>
          <button onClick={() => setTask(null)}>과제 목록</button>
          <Exercise
            key={task}
            task={task}
            songs={songs}
            downloads={downloads}
          />
        </>
      )}
    </section>
  )
}
function Exercise({
  task,
  songs,
  downloads,
}: {
  task: number
  songs: Song[]
  downloads: Download[]
}) {
  const [base, setBase] = useState(60),
    [variant, setVariant] = useState(0),
    [focus, setFocus] = useState(false)
  const [songId, setSong] = useState(songs[0]?.id ?? ''),
    [start, setStart] = useState(0),
    [end, setEnd] = useState(Math.min(5, (songs[0]?.durationMs ?? 0) / 1000))
  const [takes, setTakes] = useState<Take[]>([]),
    [points, setPoints] = useState<Point[]>([]),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  const context = useRef<AudioContext | null>(null),
    stream = useRef<MediaStream | null>(null),
    frame = useRef(0),
    alive = useRef(true),
    sources = useRef<AudioScheduledSourceNode[]>([])
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      cancelAnimationFrame(frame.current)
      stream.current?.getTracks().forEach((t) => t.stop())
      void context.current?.close()
    }
  }, [])
  const [intro, setIntro] = useState(false)
  const [entryBeat, setEntryBeat] = useState(2)
  const usesSong = task === 6 || (task === 5 && intro)
  const song = songs.find((s) => s.id === songId)
  const scale = variant ? [0, 2, 4, 5, 7, 5, 4, 2, 0] : [0, 2, 4, 2, 0]
  const pattern =
    task === 2
      ? focus
        ? scale.slice(-3)
        : scale
      : task === 3
        ? focus
          ? [[2, 4, 7][variant]]
          : [0, [2, 4, 7][variant]]
        : task === 4
          ? variant
            ? [4, 0, 2, 5]
            : [0, 4, 2]
          : task === 5
            ? [0, 0, -99, 0]
            : [0]
  const beat = task === 1 ? 3 : task === 4 && variant ? 0.45 : 0.65
  const duration = usesSong ? end - start : pattern.length * beat
  const invalid =
    usesSong &&
    (!song ||
      start < 0 ||
      end > song.durationMs / 1000 ||
      duration <= 0 ||
      (intro && (entryBeat < 0 || entryBeat >= duration)))
  function reset() {
    setTakes([])
    setPoints([])
    setError('')
    for (const node of sources.current.splice(0)) node.stop()
  }
  async function perform(
    action: 'guide' | 'record' | 'replay',
    take?: Take,
    offset = 0,
  ) {
    if (busy || invalid) return
    setBusy(true)
    setError('')
    try {
      const ctx = (context.current ??= new AudioContext())
      await ctx.resume()
      for (const node of sources.current.splice(0)) node.stop()
      let backing: AudioBuffer | undefined
      if (usesSong) {
        const cached = downloads.find(
          (d) =>
            d.song.id === songId &&
            d.song.backingTrackVersion === song!.backingTrackVersion,
        )
        const bytes = cached
          ? await cached.blob.arrayBuffer()
          : await (await fetch(mediaUrl(song!.backingTrackUrl))).arrayBuffer()
        backing = await ctx.decodeAudioData(bytes)
      }
      if (!alive.current) return
      function play(
        buffer: AudioBuffer,
        when: number,
        from: number,
        length: number,
      ) {
        const n = ctx.createBufferSource()
        n.buffer = buffer
        n.connect(ctx.destination)
        sources.current.push(n)
        n.start(when, from, length)
      }
      function guide(at: number) {
        if (backing) {
          play(backing, at, start + offset, duration - offset)
          return
        }
        pattern.forEach((step, i) => {
          if (i * beat < offset || step === -99) return
          const n = ctx.createOscillator(),
            g = ctx.createGain(),
            t = at + i * beat - offset
          n.type = 'triangle'
          n.frequency.value =
            task === 5 ? 880 : 440 * 2 ** ((base + step - 69) / 12)
          g.gain.setValueAtTime(0.22, t)
          g.gain.exponentialRampToValueAtTime(
            0.001,
            t + (task === 5 ? 0.075 : beat * 0.92),
          )
          n.connect(g).connect(ctx.destination)
          n.start(t)
          n.stop(t + beat)
          sources.current.push(n)
        })
      }
      if (action === 'guide') {
        guide(ctx.currentTime + 0.05)
        return
      }
      if (action === 'replay' && take) {
        const at = ctx.currentTime + 0.05
        play(take.audio, at, offset, take.audio.duration - offset)
        if (task >= 5) guide(at)
        return
      }
      const mic = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!alive.current) {
        mic.getTracks().forEach((t) => t.stop())
        return
      }
      stream.current = mic
      const analyser = ctx.createAnalyser()
      analyser.fftSize = 4096
      ctx.createMediaStreamSource(mic).connect(analyser)
      const recorder = new MediaRecorder(mic),
        chunks: BlobPart[] = [],
        trace: Point[] = []
      const stopped = new Promise<void>((resolve, reject) => {
        recorder.ondataavailable = (e) => chunks.push(e.data)
        recorder.onstop = () => resolve()
        recorder.onerror = () => reject(Error('녹음 중단'))
      })
      recorder.start()
      const at = ctx.currentTime
      if (task >= 5) guide(at)
      const samples = new Float32Array(analyser.fftSize)
      function measure() {
        analyser.getFloatTimeDomainData(samples)
        const note = pitch(samples, ctx.sampleRate)
        if (note !== null) {
          trace.push({ time: ctx.currentTime - at, note })
          setPoints([...trace])
        }
        frame.current = requestAnimationFrame(measure)
      }
      setPoints([])
      measure()
      const timer = setTimeout(
        () => {
          if (recorder.state === 'recording') recorder.stop()
        },
        Math.max(duration, task === 0 ? 2 : 0) * 1000,
      )
      try {
        await stopped
      } finally {
        clearTimeout(timer)
        cancelAnimationFrame(frame.current)
        mic.getTracks().forEach((t) => t.stop())
      }
      if (!alive.current) return
      const audio = await ctx.decodeAudioData(
        await new Blob(chunks).arrayBuffer(),
      )
      if (alive.current)
        setTakes((v) => [...v, { audio, points: trace }].slice(-3))
    } catch (e) {
      if (alive.current)
        setError(e instanceof Error ? e.message : '오디오를 확인하세요.')
    } finally {
      stream.current?.getTracks().forEach((t) => t.stop())
      if (alive.current) setBusy(false)
    }
  }
  const latest = points.at(-1),
    show = task !== 4 || (!busy && takes.length > 0)
  const guideNotes = (song?.guideNotes ?? []).filter(
    (n) => n.endMs > start * 1000 && n.startMs < end * 1000,
  )
  function y(note: number) {
    return Math.max(2, Math.min(98, 66 - (note - base) * 4))
  }
  return (
    <>
      <h3>{tasks[task][0]}</h3>
      <p>{tasks[task][1]}</p>
      <fieldset disabled={busy} onChange={reset}>
        {task < 5 && (
          <label>
            기준음 (MIDI)
            <input
              type="number"
              min="45"
              max="78"
              value={base}
              onChange={(e) =>
                setBase(Math.max(45, Math.min(78, +e.target.value)))
              }
            />
          </label>
        )}
        {task >= 2 && task <= 4 && (
          <label>
            패턴
            <select
              value={variant}
              onChange={(e) => setVariant(+e.target.value)}
            >
              {(task === 2
                ? ['3음', '5음']
                : task === 3
                  ? ['도–레', '도–미', '도–솔']
                  : ['짧게', '길게']
              ).map((v, i) => (
                <option key={v} value={i}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        )}
        {(task === 2 || task === 3) && (
          <label>
            <input
              type="checkbox"
              checked={focus}
              onChange={(e) => setFocus(e.target.checked)}
            />
            {task === 2 ? '마지막 세 음만' : '도착음만'}
          </label>
        )}
        {task === 5 && (
          <label>
            <input
              type="checkbox"
              checked={intro}
              onChange={(e) => setIntro(e.target.checked)}
            />
            MR 전주 후 첫 소절 연습
          </label>
        )}
        {usesSong && (
          <>
            <label>
              곡
              <select
                value={songId}
                onChange={(e) => {
                  setSong(e.target.value)
                  setStart(0)
                  setEnd(
                    Math.min(
                      5,
                      songs.find((s) => s.id === e.target.value)!.durationMs /
                        1000,
                    ),
                  )
                }}
              >
                {songs.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              시작 초
              <input
                type="number"
                step=".1"
                value={start}
                onChange={(e) => setStart(+e.target.value)}
              />
            </label>
            <label>
              종료 초
              <input
                type="number"
                step=".1"
                value={end}
                onChange={(e) => setEnd(+e.target.value)}
              />
            </label>
            {intro && (
              <label>
                전주 길이(초)
                <input
                  type="number"
                  step=".1"
                  min="0"
                  max={duration}
                  value={entryBeat}
                  onChange={(e) => setEntryBeat(+e.target.value)}
                />
              </label>
            )}
            {invalid && <p>곡 길이 안에서 시작과 종료를 선택하세요.</p>}
          </>
        )}
      </fieldset>
      <button disabled={busy || invalid} onClick={() => void perform('guide')}>
        가이드 듣기
      </button>
      <button disabled={busy || invalid} onClick={() => void perform('record')}>
        {busy ? '준비·녹음 중' : '따라 부르기'}
      </button>
      {show && (task < 6 || guideNotes.length > 0) && (
        <svg viewBox="0 0 300 100" role="img" aria-label="목표음과 내 음높이">
          <title>목표음과 내 음높이</title>
          {task === 6 &&
            guideNotes.map((n, i) => (
              <line
                key={i}
                x1={Math.max(0, (300 * (n.startMs / 1000 - start)) / duration)}
                x2={Math.min(300, (300 * (n.endMs / 1000 - start)) / duration)}
                y1={y(n.midi)}
                y2={y(n.midi)}
                stroke="currentColor"
              />
            ))}
          {task !== 6 &&
            pattern.map(
              (n, i) =>
                n !== -99 && (
                  <line
                    key={i}
                    x1={(300 * i) / pattern.length}
                    x2={(300 * (i + 1)) / pattern.length}
                    y1={y(base + n)}
                    y2={y(base + n)}
                    stroke="currentColor"
                  />
                ),
            )}
          <polyline
            fill="none"
            stroke="teal"
            points={points
              .map((p) =>
                [
                  (300 * p.time) / Math.max(duration, task === 0 ? 2 : 0),
                  y(p.note),
                ].join(','),
              )
              .join(' ')}
          />
          {latest && (
            <circle
              cx={Math.min(
                298,
                (300 * latest.time) / Math.max(duration, task === 0 ? 2 : 0),
              )}
              cy={y(latest.note)}
              r="3"
              fill="orange"
            />
          )}
        </svg>
      )}
      {task === 0 && latest && (
        <p>
          {Math.abs(latest.note - base) < 0.5
            ? '맞았어요'
            : latest.note < base
              ? '조금 더 높게'
              : '조금 더 낮게'}
        </p>
      )}
      {task === 5 && takes.length > 0 && (
        <p>
          {(intro ? [entryBeat] : [0, beat, 3 * beat])
            .map((target, i) => {
              const trace = takes[takes.length - 1].points
              const onset = trace.find(
                (p, j) =>
                  Math.abs(p.time - target) < beat / 2 &&
                  (j === 0 || p.time - trace[j - 1].time > 0.08),
              )
              return (
                (intro ? '첫 소절' : (i === 2 ? 4 : i + 1) + '박') +
                ' · ' +
                (!onset
                  ? '시작점 미감지'
                  : Math.abs(onset.time - target) < 0.1
                    ? '박 근처'
                    : onset.time < target
                      ? '조금 일찍'
                      : '조금 늦게')
              )
            })
            .join(' / ')}{' '}
          (기기 지연 미보정)
        </p>
      )}
      {takes.map((take, i) => (
        <button
          disabled={busy}
          key={i}
          onClick={() => void perform('replay', take)}
        >
          {i + 1}번째 시도 듣기
        </button>
      ))}
      {task === 1 && takes.length > 0 && (
        <button
          disabled={busy}
          onClick={() =>
            void perform(
              'replay',
              takes.at(-1),
              Math.max(0, takes.at(-1)!.audio.duration - 1),
            )
          }
        >
          마지막 1초 듣기
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  )
}
