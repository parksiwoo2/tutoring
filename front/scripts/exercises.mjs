import { chromium } from 'playwright-core'
import { preview } from 'vite'
const server = await preview({
  build: { outDir: 'dist' },
  preview: { host: '127.0.0.1', port: 0 },
})
const browser = await chromium.launch({
  channel: 'msedge',
  args: [
    '--use-fake-device-for-media-stream',
    '--use-fake-ui-for-media-stream',
  ],
})
try {
  const context = await browser.newContext({ permissions: ['microphone'] })
  const page = await context.newPage()
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port)
  const button = (name) => page.getByRole('button', { name, exact: true })
  await button('연습').click()
  await button('연습 과제 선택').click()
  for (const title of [
    '한 음 맞추기',
    '한 음 유지하기',
    '스케일 따라 부르기',
    '음정 간격 익히기',
    '듣고 따라 부르기',
    '리듬·첫 박 연습',
    '노래 한 소절 집중 연습',
  ]) {
    await page.getByRole('button', { name: new RegExp('^' + title) }).click()
    if (title.startsWith('노래')) await page.getByLabel('종료 초').fill('2')
    await button('가이드 듣기').click()
    await button('따라 부르기').click()
    await button('1번째 시도 듣기').click()
    console.log('PASS', title)
    await button('과제 목록').click()
  }
} finally {
  await browser.close()
  server.httpServer.closeAllConnections()
  await server.close()
}
