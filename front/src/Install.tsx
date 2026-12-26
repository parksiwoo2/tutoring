import { useSyncExternalStore } from 'react'
interface InstallEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: string }>
}
// The browser can offer installation before identity loading or while another tab is open.
let offer: InstallEvent | null = null
let installed =
  matchMedia('(display-mode: standalone)').matches ||
  !!(navigator as Navigator & { standalone?: boolean }).standalone
const listeners = new Set<() => void>()
function notify() {
  for (const listener of listeners) listener()
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  offer = e as InstallEvent
  notify()
})
window.addEventListener('appinstalled', () => {
  installed = true
  offer = null
  notify()
})
function state() {
  return installed ? 'installed' : offer ? 'available' : 'manual'
}
export default function Install() {
  const status = useSyncExternalStore(subscribe, state)
  if (status === 'installed') return null
  if (status === 'available')
    return (
      <button
        onClick={async () => {
          const current = offer
          if (!current) return
          offer = null
          notify()
          await current.prompt()
          await current.userChoice
        }}
      >
        홈 화면에 설치
      </button>
    )
  if (/iPhone|iPad/.test(navigator.userAgent))
    return (
      <p>홈 화면에 설치하려면 Safari에서 공유 → 홈 화면에 추가를 선택하세요.</p>
    )
  return null
}
