import { test, expect } from '@playwright/test'
for (const panel of [1, 2, 3, 4])
  test(`Homesteader panel ${panel} stays within one pixel of legacy motion`, async ({
    page,
  }, testInfo) => {
    await page.goto('/motion-harness.html')
    await page.waitForFunction(() => Boolean((window as any).compareMotion))
    const result = await page.evaluate(
      async (n) => (window as any).compareMotion(n),
      panel,
    )
    await testInfo.attach('measurements', {
      body: JSON.stringify(result, null, 2),
      contentType: 'application/json',
    })
    // Layout reads above do not guarantee a painted compositor frame in Chromium.
    await page.evaluate(() => new Promise<void>((done) =>
      requestAnimationFrame(() => requestAnimationFrame(() => done())),
    ))
    await page.screenshot({ path: testInfo.outputPath(`panel-${panel}.png`) })
    expect(result.diagnostics).toEqual([])
    const worst = result.measurements
      .sort((a: any, b: any) => b.error - a.error)
      .slice(0, 8)
    expect(worst[0]?.error, JSON.stringify(worst)).toBeLessThan(1)
  })
