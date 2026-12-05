import { nextTestSetup } from 'e2e-utils'
import type * as Playwright from 'playwright'
import { createRouterAct } from 'router-act'
import { retry } from 'next-test-utils'

describe('optimistic routing - pending complete prefetch fallback', () => {
  const { next, isNextDev, isNextDeploy } = nextTestSetup({
    files: __dirname,
  })

  if (isNextDev || isNextDeploy) {
    // Optimistic routing segment prefetch prediction runs in production builds;
    // route interception mocks an un-postponed non-PPR response.
    test('disabled in development / deployment', () => {})
    return
  }

  async function setupBrowser() {
    let page!: Playwright.Page
    const browser = await next.browser('/', {
      beforePageLoad(p: Playwright.Page) {
        page = p
      },
    })
    const act = createRouterAct(page)
    return { browser, page, act }
  }

  it('falls back to dynamic request instead of rendering blank when an in-flight static prefetch rejects', async () => {
    const { browser, page, act } = await setupBrowser()

    // 1. Prefetch /posts/cached so optimistic routing learns the /posts/[slug]
    //    route tree shape and expects per-segment prefetches to be complete.
    await act(
      async () => {
        await browser
          .elementByCss('input[data-link-accordion="/posts/cached"]')
          .click()
      },
      { includes: 'Post: cached' }
    )

    // 2. Intercept the per-segment prefetch request for /posts/on-demand and
    //    hold it in flight until after the link is clicked. When released,
    //    strip `x-nextjs-postponed` to simulate an un-postponed non-PPR
    //    response that causes fetchAndWritePerSegmentPrefetchResponse to reject
    //    the entry.
    let resolveSegmentPrefetchRequestReceived!: () => void
    const segmentPrefetchRequestReceived = new Promise<void>((resolve) => {
      resolveSegmentPrefetchRequestReceived = resolve
    })
    let releaseSegmentPrefetch!: () => void
    const waitForRelease = new Promise<void>((resolve) => {
      releaseSegmentPrefetch = resolve
    })
    let interceptedSegmentPrefetches = 0

    const interceptNonPostponedPrefetch = async (route: Playwright.Route) => {
      const request = route.request()
      const headers = request.headers()
      const segmentKey = headers['next-router-segment-prefetch']
      const url = new URL(request.url())
      if (
        url.pathname === '/posts/on-demand' &&
        headers['next-router-prefetch'] !== undefined &&
        segmentKey !== undefined &&
        segmentKey !== '/_tree'
      ) {
        interceptedSegmentPrefetches++
        resolveSegmentPrefetchRequestReceived()
        await waitForRelease
        const original = await page.request.fetch(request, { maxRedirects: 0 })
        const responseHeaders = { ...original.headers() }
        delete responseHeaders['x-nextjs-postponed']
        delete responseHeaders['transfer-encoding']
        await route.fulfill({
          status: original.status(),
          headers: responseHeaders,
          body: await original.body(),
        })
        return
      }
      await route.fallback()
    }

    await page.route('**/*', interceptNonPostponedPrefetch)
    await browser
      .elementByCss('input[data-link-accordion="/posts/on-demand"]')
      .click()
    await segmentPrefetchRequestReceived

    // 3. Navigate while the per-segment prefetch is still pending. Before the
    //    fix, once the held prefetch resolved to null, LayoutRouter committed a
    //    blank segment and no dynamic request was spawned.
    await browser.elementByCss('a[href="/posts/on-demand"]').click()

    await act(
      async () => {
        releaseSegmentPrefetch()
      },
      { includes: 'Post: on-demand' }
    )

    expect(interceptedSegmentPrefetches).toBe(1)
    expect(await browser.elementById('post-content').text()).toBe(
      'Post: on-demand'
    )
  })

  it('fulfills without extra dynamic requests when the held in-flight static prefetch succeeds', async () => {
    const { browser, page, act } = await setupBrowser()

    await act(
      async () => {
        await browser
          .elementByCss('input[data-link-accordion="/posts/cached"]')
          .click()
      },
      { includes: 'Post: cached' }
    )

    let resolveSegmentPrefetchRequestReceived!: () => void
    const segmentPrefetchRequestReceived = new Promise<void>((resolve) => {
      resolveSegmentPrefetchRequestReceived = resolve
    })
    let releaseSegmentPrefetch!: () => void
    const waitForRelease = new Promise<void>((resolve) => {
      releaseSegmentPrefetch = resolve
    })

    const interceptHeldPrefetch = async (route: Playwright.Route) => {
      const request = route.request()
      const headers = request.headers()
      const segmentKey = headers['next-router-segment-prefetch']
      const url = new URL(request.url())
      if (
        url.pathname === '/posts/ok' &&
        headers['next-router-prefetch'] !== undefined &&
        segmentKey !== undefined &&
        segmentKey !== '/_tree'
      ) {
        resolveSegmentPrefetchRequestReceived()
        await waitForRelease
        await route.fallback()
        return
      }
      await route.fallback()
    }

    await page.route('**/*', interceptHeldPrefetch)
    await browser.elementByCss('input[data-link-accordion="/posts/ok"]').click()
    await segmentPrefetchRequestReceived

    await browser.elementByCss('a[href="/posts/ok"]').click()

    await act(async () => {
      releaseSegmentPrefetch()
    }, 'no-requests')

    await retry(async () => {
      expect(await browser.elementById('post-content').text()).toBe('Post: ok')
    })
  })
})
