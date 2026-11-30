import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { FlightRouterState } from '../../shared/lib/app-router-types'

const ANNOUNCER_TYPE = 'next-route-announcer'
const ANNOUNCER_ID = '__next-route-announcer__'

function getAnnouncerNode() {
  const existingAnnouncer = document.getElementsByName(ANNOUNCER_TYPE)[0]
  if (existingAnnouncer?.shadowRoot?.childNodes[0]) {
    return existingAnnouncer.shadowRoot.childNodes[0] as HTMLElement
  } else {
    const container = document.createElement(ANNOUNCER_TYPE)
    container.style.cssText = 'position:absolute'
    const announcer = document.createElement('div')
    announcer.ariaLive = 'assertive'
    announcer.id = ANNOUNCER_ID
    announcer.role = 'alert'
    announcer.style.cssText =
      'position:absolute;border:0;height:1px;margin:-1px;padding:0;width:1px;clip:rect(0 0 0 0);overflow:hidden;white-space:nowrap;word-wrap:normal'

    // Use shadow DOM here to avoid any potential CSS bleed
    const shadow = container.attachShadow({ mode: 'open' })
    shadow.appendChild(announcer)
    document.body.appendChild(container)
    return announcer
  }
}

export function AppRouterAnnouncer({ tree }: { tree: FlightRouterState }) {
  const [portalNode, setPortalNode] = useState<HTMLElement | null>(null)

  useEffect(() => {
    const announcer = getAnnouncerNode()
    setPortalNode(announcer)
    return () => {
      const container = document.getElementsByTagName(ANNOUNCER_TYPE)[0]
      if (container?.isConnected) {
        document.body.removeChild(container)
      }
    }
  }, [])

  const [routeAnnouncement, setRouteAnnouncement] = useState('')
  const previousTitle = useRef<string | undefined>(undefined)
  const previousH1 = useRef<string | undefined>(undefined)

  useEffect(() => {
    const getH1Text = () => {
      const pageHeader = document.querySelector('h1')
      return pageHeader
        ? pageHeader.innerText || pageHeader.textContent || ''
        : ''
    }

    const h1Text = getH1Text()

    let currentTitle = ''
    if (document.title) {
      currentTitle = document.title
    } else if (
      previousH1.current === undefined ||
      previousH1.current !== h1Text
    ) {
      // Only fall back to the first <h1> when it actually changed from the
      // previous route, avoiding latching an unchanged layout header while
      // <title> is still streaming (e.g. async generateMetadata).
      currentTitle = h1Text
    }

    // Only announce the title change, but not for the first load because screen
    // readers do that automatically.
    if (
      previousTitle.current !== undefined &&
      currentTitle &&
      previousTitle.current !== currentTitle
    ) {
      setRouteAnnouncement(currentTitle)
    }
    if (currentTitle) {
      previousTitle.current = currentTitle
    } else if (previousTitle.current === undefined) {
      previousTitle.current = ''
    }
    previousH1.current = h1Text
  }, [tree])

  useEffect(() => {
    if (typeof MutationObserver === 'undefined' || !document.head) {
      return
    }
    const observer = new MutationObserver(() => {
      if (
        document.title &&
        previousTitle.current !== undefined &&
        previousTitle.current !== document.title
      ) {
        setRouteAnnouncement(document.title)
        previousTitle.current = document.title
      }
    })
    observer.observe(document.head, {
      childList: true,
      subtree: true,
      characterData: true,
    })
    return () => observer.disconnect()
  }, [])

  return portalNode ? createPortal(routeAnnouncement, portalNode) : null
}
