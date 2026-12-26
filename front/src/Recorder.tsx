import { useCallback, useEffect, useRef, useState } from 'react'
import { clock, message, type Song, type Mode, type LocalTake } from './types'
import { mediaUrl } from './api'
import Player from './Player'

interface Props {
  song: Song
  backing?: Blob
  mode: Mode
  instrument: string
  save: (t: LocalTake) => Promise<void>
  busy: (b: boolean) => void
}
interface Session {
  ctx: AudioContext
  stream?: MediaStream
  rec?: MediaRecorder
  source?: AudioBufferSourceNode
  timer?: number
  frame?: number
  ending: boolean
  start?: number
  offset: number
  date: string
  end?: number
  cancelled: boolean
  reason?: string
}
function release(s: Session) {
  clearTimeout(s.timer)
  cancelAnimationFrame(s.frame ?? 0)
  s.stream?.getTracks().forEach((t) => t.stop())
  try {
    s.source?.stop()
  } catch {
    /* already ended */
  }
  if (s.ctx.state !== 'closed') void s.ctx.close().catch(() => {})
}
function friendly(e: unknown) {
  const n = e instanceof DOMException ? e.name : ''
  return n === 'NotAllowedError'
    ? '마이크 권한이 거부됐어요. 브라우저에서 허용해 주세요.'
    : n === 'NotFoundError'
      ? '마이크 장치를 찾지 못했어요.'
      : message(e)
}
export default function Recorder({
  song,
  backing,
  mode,
  instrument,
  save,
  busy,
}: Props) {
  const [phase, setPhase] = useState('준비'),
    [error, setError] = useState(''),
    [elapsed, setElapsed] = useState(0),
    [level, setLevel] = useState(0),
    [draft, setDraft] = useState<LocalTake | null>(null)
  const session = useRef<Session | null>(null),
    preview = useRef<HTMLAudioElement>(null)
  const source = mediaUrl(song.backingTrackUrl)
  useEffect(() => {
    const url = backing
      ? URL.createObjectURL(backing)
      : mediaUrl(song.backingTrackUrl)
    if (preview.current) preview.current.src = url
    return () => {
      if (backing) URL.revokeObjectURL(url)
    }
  }, [backing, song.backingTrackUrl, phase])
  const finish = useCallback(
    (s: Session, reason?: string) => {
      if (s.ending) return
      s.ending = true
      s.end = performance.now()
      s.reason = reason
      if (s.rec && s.rec.state !== 'inactive') s.rec.stop()
      else if (s.start === undefined) {
        s.cancelled = true
        release(s)
        session.current = null
        setPhase('준비')
        setError(reason ?? '')
        busy(false)
      }
    },
    [busy],
  )
  useEffect(() => {
    function hidden() {
      if (document.hidden && session.current)
        finish(session.current, '연습이 중단되어 확보된 분량을 확인합니다.')
    }
    document.addEventListener('visibilitychange', hidden)
    window.addEventListener('pagehide', hidden)
    return () => {
      document.removeEventListener('visibilitychange', hidden)
      window.removeEventListener('pagehide', hidden)
      const s = session.current
      if (s) {
        s.cancelled = true
        if (s.rec?.state === 'recording') s.rec.stop()
        release(s)
      }
    }
  }, [finish])
  async function start() {
    if (session.current) return
    setError('')
    preview.current?.pause()
    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setError(
        '이 브라우저에서는 녹음할 수 없어요. HTTPS와 마이크 지원 여부를 확인하세요.',
      )
      return
    }
    const mime = [
      'audio/webm;codecs=opus',
      'audio/mp4;codecs=mp4a.40.2',
      'audio/mp4',
    ].find((v) => MediaRecorder.isTypeSupported(v))
    if (!mime) {
      setError('지원하는 녹음 형식이 없어요.')
      return
    }
    const ctx = new AudioContext(),
      s: Session = { ctx, ending: false, offset: 0, date: '', cancelled: false }
    session.current = s
    busy(true)
    setPhase('마이크 준비')
    setElapsed(0)
    setLevel(0)
    try {
      const mic = navigator.mediaDevices.getUserMedia({ audio: true })
      const [, stream] = await Promise.all([ctx.resume(), mic])
      s.stream = stream
      if (s.cancelled) {
        release(s)
        return
      }
      const response = backing ? null : await fetch(source)
      if (response && !response.ok) throw Error('반주를 불러오지 못했어요.')
      const buffer = await ctx.decodeAudioData(
        await (backing ? backing.arrayBuffer() : response!.arrayBuffer()),
      )
      if (s.cancelled) return
      const node = ctx.createBufferSource()
      node.buffer = buffer
      node.connect(ctx.destination)
      s.source = node
      const meter = ctx.createAnalyser()
      meter.fftSize = 512
      ctx.createMediaStreamSource(stream).connect(meter)
      const samples = new Uint8Array(meter.fftSize)
      const rec = new MediaRecorder(stream, { mimeType: mime }),
        chunks: Blob[] = []
      s.rec = rec
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      rec.onstop = async () => {
        let duration = Math.max(
          1,
          Math.round(
            (s.end ?? performance.now()) - (s.start ?? performance.now()),
          ),
        )
        s.stream?.getTracks().forEach((track) => track.stop())
        const blob = new Blob(chunks, { type: rec.mimeType || mime })
        if (s.reason && blob.size && !s.cancelled) {
          try {
            const actual = await ctx.decodeAudioData(await blob.arrayBuffer())
            duration = Math.max(1, Math.round(actual.duration * 1000))
          } catch {
            s.reason +=
              ' 일부 오디오를 해석하지 못했어요. 원본을 내려받을 수 있어요.'
          }
        }
        release(s)
        if (s.cancelled) return
        session.current = null
        setLevel(0)
        busy(false)
        if (!blob.size || !s.date) {
          setPhase('준비')
          setError('재생할 수 있는 녹음이 없어요.')
          return
        }
        setDraft({
          blob,
          songId: song.id,
          songTitle: song.title,
          backingTrackVersion: song.backingTrackVersion,
          backingTrackUrl: song.backingTrackUrl,
          clientRecordingId: crypto.randomUUID(),
          durationMs: duration,
          mrStartOffsetMs: Math.min(duration, s.offset),
          mode,
          instrumentName: mode === 'instrument' ? instrument : null,
          recordedAt: s.date,
          upload: 'local',
        })
        setError(s.reason ?? '')
        setPhase('다시 듣기')
      }
      rec.onerror = () => finish(s, '녹음 장치가 중단됐어요.')
      stream.getAudioTracks()[0].onended = () =>
        finish(s, '마이크 연결이 끊겼어요.')
      stream.getAudioTracks()[0].onmute = () =>
        finish(s, '마이크 입력이 중단됐어요.')
      ctx.onstatechange = () => {
        if (s.start !== undefined && !s.ending && ctx.state !== 'running')
          finish(s, '오디오 세션이 중단됐어요.')
      }
      node.onended = () => finish(s)
      for (const n of [3, 2, 1]) {
        if (s.cancelled) return
        setPhase(String(n))
        await new Promise((r) => setTimeout(r, 1000))
      }
      if (s.cancelled) return
      rec.onstart = () => {
        if (s.ending) return
        const when = ctx.currentTime + 0.03
        node.start(when)
        const stamp = ctx.getOutputTimestamp?.()
        const audibleAt =
          stamp?.performanceTime && stamp.contextTime !== undefined
            ? stamp.performanceTime + (when - stamp.contextTime) * 1000
            : performance.now() + (when - ctx.currentTime) * 1000
        s.offset = Math.max(0, Math.round(audibleAt - s.start!))
        setPhase('녹음 중')
        const tick = () => {
          if (s.ending) return
          meter.getByteTimeDomainData(samples)
          setLevel(
            Math.min(
              100,
              Math.max(...samples.map((x) => Math.abs(x - 128))) * 2,
            ),
          )
          setElapsed(performance.now() - s.start!)
          s.frame = requestAnimationFrame(tick)
        }
        tick()
      }
      s.start = performance.now()
      s.date = new Date().toISOString()
      rec.start(250)
    } catch (e) {
      release(s)
      if (!s.cancelled) {
        session.current = null
        busy(false)
        setPhase('준비')
        setError(friendly(e))
      }
    }
  }
  async function store() {
    if (!draft) return
    setPhase('저장 중')
    try {
      await save(draft)
    } catch (e) {
      setPhase('다시 듣기')
      setError(
        e instanceof DOMException && e.name === 'QuotaExceededError'
          ? '기기 저장 공간이 부족해요. 파일을 내려받아 주세요.'
          : message(e),
      )
    }
  }
  function download() {
    if (!draft) return
    const url = URL.createObjectURL(draft.blob)
    const a = document.createElement('a')
    a.href = url
    a.download =
      '연습-' +
      draft.clientRecordingId +
      (draft.blob.type.includes('mp4') ? '.mp4' : '.webm')
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  return (
    <section className="stage">
      <small>MR 연습실</small>
      <h2>{song.title}</h2>
      <p>이어폰으로 반주를 들으며 녹음하세요.</p>
      {phase === '준비' && (
        <>
          <label>MR 미리 듣기</label>
          <audio controls ref={preview} />
        </>
      )}
      <div className="time">{clock(draft?.durationMs ?? elapsed)}</div>
      <p role="status">{phase}</p>
      <label>
        마이크 입력 <meter min="0" max="100" value={level} />
      </label>
      {phase === '준비' ? (
        <button
          className="record"
          disabled={mode === 'instrument' && !instrument.trim()}
          onClick={() => void start()}
        >
          ● 녹음 시작
        </button>
      ) : !draft ? (
        <button className="record" onClick={() => finish(session.current!)}>
          {phase === '녹음 중' ? '■ 녹음 종료' : '취소'}
        </button>
      ) : null}
      {draft && (
        <>
          <Player
            mic={draft.blob}
            mr={backing ?? source}
            offset={draft.mrStartOffsetMs}
            duration={draft.durationMs}
          />
          <button disabled={phase === '저장 중'} onClick={() => void store()}>
            기기에 저장
          </button>
          <button onClick={download}>파일 내려받기</button>
          <button
            onClick={() => {
              setDraft(null)
              setElapsed(0)
              setPhase('준비')
            }}
          >
            다시 녹음
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </section>
  )
}
