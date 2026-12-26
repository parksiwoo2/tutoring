import { useEffect, useRef, useState } from 'react'
import { clock, message } from './types'
type Source = Blob | string
async function bytes(source: Source) {
  if (source instanceof Blob) return source.arrayBuffer()
  const r = await fetch(source, { credentials: 'include' })
  if (!r.ok) throw Error('재생 파일을 불러오지 못했어요.')
  return r.arrayBuffer()
}
export default function Player({
  mic,
  mr,
  offset,
  duration,
}: {
  mic: Source
  mr: Source
  offset: number
  duration: number
}) {
  const ctx = useRef<AudioContext | null>(null),
    nodes = useRef<AudioBufferSourceNode[]>([]),
    generation = useRef(0),
    origin = useRef(0),
    cache = useRef(new Map<Source, AudioBuffer>())
  const [pos, setPos] = useState(0),
    [playing, setPlaying] = useState(false),
    [mixed, setMixed] = useState(false),
    [error, setError] = useState('')
  function stop() {
    generation.current++
    for (const n of nodes.current) {
      try {
        n.stop()
      } catch {
        /* ended */
      }
    }
    nodes.current = []
    setPlaying(false)
  }
  useEffect(
    () => () => {
      generation.current++
      void ctx.current?.close().catch(() => {})
    },
    [],
  )
  async function play(at: number, withMr: boolean) {
    stop()
    const token = generation.current
    setError('')
    try {
      const ac = ctx.current ?? new AudioContext()
      ctx.current = ac
      await ac.resume()
      async function decode(s: Source) {
        let b = cache.current.get(s)
        if (!b) {
          b = await ac.decodeAudioData(await bytes(s))
          cache.current.set(s, b)
        }
        return b
      }
      const [voice, track] = await Promise.all([
        decode(mic),
        withMr ? decode(mr) : null,
      ])
      if (token !== generation.current) return
      const when = ac.currentTime + 0.025,
        sec = at / 1000
      function schedule(buf: AudioBuffer, start: number, seek: number) {
        if (seek >= buf.duration) return
        const n = ac.createBufferSource()
        n.buffer = buf
        n.connect(ac.destination)
        n.start(start, seek)
        nodes.current.push(n)
      }
      schedule(voice, when, sec)
      if (track)
        schedule(
          track,
          when + Math.max(0, offset / 1000 - sec),
          Math.max(0, sec - offset / 1000),
        )
      origin.current = when - sec
      setPos(at)
      setPlaying(true)
    } catch (e) {
      if (token === generation.current) setError('재생 실패 · ' + message(e))
    }
  }
  useEffect(() => {
    if (!playing) return
    const timer = setInterval(() => {
      const ms = Math.max(0, (ctx.current!.currentTime - origin.current) * 1000)
      if (ms >= duration) {
        stop()
        setPos(0)
      } else setPos(ms)
    }, 60)
    return () => clearInterval(timer)
  }, [playing, duration])
  return (
    <div className="player">
      <label>
        <input
          type="checkbox"
          checked={mixed}
          onChange={(e) => {
            setMixed(e.target.checked)
            if (playing) void play(pos, e.target.checked)
          }}
        />{' '}
        MR과 함께 듣기
      </label>
      <button onClick={() => (playing ? stop() : void play(pos, mixed))}>
        {playing ? '일시정지' : mixed ? 'MR과 함께 재생' : '내 녹음만 듣기'}
      </button>
      <label>
        {clock(pos)} / {clock(duration)}
        <input
          type="range"
          aria-label="재생 위치"
          min="0"
          max={duration}
          value={Math.min(pos, duration)}
          onChange={(e) => {
            const at = Number(e.target.value)
            setPos(at)
            if (playing) void play(at, mixed)
          }}
        />
      </label>
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
