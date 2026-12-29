// Run against a seeded API and a production preview on the same origin.
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { chromium } from 'playwright-core'
const origin = process.env.PWA_URL || 'http://127.0.0.1:4173'
const profile = await mkdtemp(join(tmpdir(), 'cue-browser-'))
const open = () =>
  chromium.launchPersistentContext(profile, {
    permissions: ['microphone'],
    viewport: { width: 390, height: 844 },
    channel: process.env.BROWSER_CHANNEL || 'msedge',
    headless: true,
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
      '--autoplay-policy=no-user-gesture-required',
    ],
  })
let context = await open()
try {
  let page = await context.newPage()
  const button = (name) => page.getByRole('button', { name, exact: true })
  const api = async (path) =>
    (await context.request.get(origin + '/api' + path)).json()
  const before = await api('/home'),
    old = await api('/recordings')
  await page.goto(origin)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await page.reload()
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller))
  await button('연습 시작 →').click()
  await button('오프라인용 다운로드').click()
  await button('다운로드 완료').waitFor()
  await context.setOffline(true)
  await page.reload()
  await button('연습 시작 →').click()
  await button('● 녹음 시작').click()
  await button('■ 녹음 종료').waitFor()
  await page.waitForTimeout(1400)
  await button('■ 녹음 종료').click()
  await button('기기에 저장').click()
  await page.getByRole('heading', { name: '녹음 피드백' }).waitFor()
  await page.getByText('아직 평가 기록이 없어요', { exact: true }).waitFor()
  await context.close()
  context = await open()
  await context.setOffline(true)
  page = await context.newPage()
  await page.goto(origin)
  await button('기록').click()
  await page
    .getByRole('button', { name: /네 박자 클릭 연습/ })
    .first()
    .click()
  await page.getByRole('checkbox', { name: 'MR과 함께 듣기' }).check()
  await button('MR과 함께 재생').click()
  await button('일시정지').waitFor()
  await context.setOffline(false)
  await page
    .getByText('업로드 완료', { exact: true })
    .waitFor({ timeout: 45000 })
  const after = await api('/recordings'),
    home = await api('/home')
  assert.equal(after.items.length, old.items.length + 1)
  const item = after.items[0]
  assert.equal(item.score, null)
  assert.equal(item.evaluationStatus, 'not_requested')
  assert.equal(home.todayPracticeMs, before.todayPracticeMs + item.durationMs)
  await button('기록').click()
  assert.equal(await page.locator('button.list').count(), after.items.length)
  console.log(
    JSON.stringify({
      serviceWorker: true,
      offlineDownload: true,
      offlineRecord: true,
      reopenAndMix: true,
      uploadDelta: 1,
      durationMs: item.durationMs,
      score: item.score,
    }),
  )
} finally {
  await context.close()
  await rm(profile, {
    recursive: true,
    force: true,
    maxRetries: 4,
    retryDelay: 200,
  })
}
