import { api, ApiError, uploadBody } from './api'
import { takes, saveTake } from './device'
import { message } from './types'
const active = new Set<string>()
export async function sync(owner: string, notify: () => void, manual?: string) {
  if (active.has(owner) || !navigator.onLine) return
  active.add(owner)
  try {
    const who = await api<{ id: string }>('/me')
    if (who.id !== owner) {
      window.dispatchEvent(new Event('cue-identity'))
      return
    }
    for (const t of await takes(owner)) {
      if (
        t.upload === 'uploaded' ||
        (manual && manual !== t.clientRecordingId) ||
        (!manual && (t.permanent || (t.retryAt ?? 0) > Date.now()))
      )
        continue
      const saving = {
        ...t,
        upload: 'uploading' as const,
        retryAt: Date.now() + 30000,
      }
      await saveTake(owner, saving)
      notify()
      try {
        const result = await api<{ id: string; clientRecordingId: string }>(
          '/recordings',
          { method: 'POST', body: uploadBody(t) },
          owner,
        )
        if (result.clientRecordingId !== t.clientRecordingId || !result.id)
          throw Error('서버 등록 확인 실패')
        await saveTake(owner, {
          ...t,
          serverId: result.id,
          upload: 'uploaded',
          error: undefined,
          permanent: false,
          retryAt: undefined,
        })
      } catch (e) {
        const status = e instanceof ApiError ? e.status : 0
        await saveTake(owner, {
          ...t,
          upload: 'failed',
          error: message(e),
          permanent: [400, 404, 409, 413, 415, 422].includes(status),
          retryAt: Date.now() + 30000,
        })
        if (status === 401) {
          window.dispatchEvent(new Event('cue-identity'))
          break
        }
      }
      notify()
    }
  } finally {
    active.delete(owner)
  }
}
