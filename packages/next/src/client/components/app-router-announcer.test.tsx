/**
 * @jest-environment jsdom
 */
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { AppRouterAnnouncer } from './app-router-announcer'
import type { FlightRouterState } from '../../shared/lib/app-router-types'
;(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

function makeTree(segment: string): FlightRouterState {
  return [segment, {}, null, null]
}

function getAnnouncerText(): string {
  const container = document.getElementsByTagName('next-route-announcer')[0]
  return container?.shadowRoot?.childNodes[0]?.textContent ?? ''
}

describe('AppRouterAnnouncer', () => {
  let root: Root
  let mountNode: HTMLDivElement

  beforeEach(() => {
    document.title = ''
    document.head.innerHTML = ''
    document.body.innerHTML = ''
    mountNode = document.createElement('div')
    document.body.appendChild(mountNode)
    root = createRoot(mountNode)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
  })

  it('does not announce initial title and announces subsequent document.title changes', () => {
    const h1 = document.createElement('h1')
    h1.textContent = 'Site Name'
    document.body.appendChild(h1)
    document.title = 'Page A'

    act(() => {
      root.render(<AppRouterAnnouncer tree={makeTree('a')} />)
    })
    expect(getAnnouncerText()).toBe('')

    document.title = 'Page B'
    act(() => {
      root.render(<AppRouterAnnouncer tree={makeTree('b')} />)
    })
    expect(getAnnouncerText()).toBe('Page B')
  })

  it('does not latch unchanged layout h1 while title is transiently empty and announces late title', async () => {
    const h1 = document.createElement('h1')
    h1.textContent = 'Site Name'
    document.body.appendChild(h1)

    const titleEl = document.createElement('title')
    titleEl.textContent = 'Page A'
    document.head.appendChild(titleEl)

    act(() => {
      root.render(<AppRouterAnnouncer tree={makeTree('a')} />)
    })
    expect(getAnnouncerText()).toBe('')

    // Simulate non-prefetched / async metadata navigation where <title> is
    // temporarily removed before the new <title> streams in.
    act(() => {
      titleEl.remove()
    })
    expect(document.title).toBe('')

    act(() => {
      root.render(<AppRouterAnnouncer tree={makeTree('c')} />)
    })
    // Must not announce the unchanged layout <h1> ("Site Name").
    expect(getAnnouncerText()).toBe('')

    // Simulate async generateMetadata resolving and inserting <title>Page C</title>.
    await act(async () => {
      const nextTitle = document.createElement('title')
      nextTitle.textContent = 'Page C'
      document.head.appendChild(nextTitle)
      await Promise.resolve()
    })

    expect(getAnnouncerText()).toBe('Page C')
  })

  it('falls back to h1 when document.title is empty and h1 changes', () => {
    const h1 = document.createElement('h1')
    h1.textContent = 'Page 1'
    document.body.appendChild(h1)

    act(() => {
      root.render(<AppRouterAnnouncer tree={makeTree('1')} />)
    })
    expect(getAnnouncerText()).toBe('')

    h1.textContent = 'Page 2'
    act(() => {
      root.render(<AppRouterAnnouncer tree={makeTree('2')} />)
    })
    expect(getAnnouncerText()).toBe('Page 2')
  })
})
