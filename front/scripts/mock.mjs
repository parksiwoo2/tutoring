import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'

const server = await preview({
  build: { outDir: process.env.MOCK_DIST || 'dist' },
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
  args: [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
  ],
})
try {
  const ctx = await browser.newContext({ permissions: ['microphone'] })
  const page = await ctx.newPage()
  const apiRequests = []
  page.on('request', (r) => {
    if (r.url().includes('/api/')) apiRequests.push(r.url())
  })
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port)
  const button = (name) => page.getByRole('button', { name, exact: true })
  await button('목표·음역대 수정').click()
  await page.getByLabel('목표 시간(분)').fill('15')
  await page.getByLabel('최저음').fill('C4')
  await page.getByLabel('최고음').fill('F#5')
  await button('설정 저장').click()
  await button('C4 – F#5').waitFor()
  await button('레슨').click()
  await button('악기').click()
  await page.getByRole('button', { name: /한 음으로 박 맞추기/ }).click()
  await button('완료 표시').click()
  await button('완료 취소').waitFor()
  await button('연습').click()
  await page.getByLabel('연습 모드').selectOption('instrument')
  await page.getByLabel('악기명').fill('피아노')
  await button('● 녹음 시작').click()
  await button('■ 녹음 종료').waitFor()
  await page.waitForTimeout(700)
  await button('■ 녹음 종료').click()
  await button('기기에 저장').click()
  await page.getByText('업로드 완료', { exact: true }).waitFor()
  await button('기록').click()
  await page.getByRole('button', { name: /피아노/ }).waitFor()
  assert.equal(apiRequests.length, 0)
  console.log(
    'PASS: settings, lesson completion, instrument recording, IndexedDB, zero API requests',
  )
} finally {
  await browser.close()
  server.httpServer.closeAllConnections()
  await server.close()
}
