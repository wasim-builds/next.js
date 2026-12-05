import { LinkAccordion } from '../components/link-accordion'

export const dynamic = 'force-dynamic'

export default function HomePage() {
  return (
    <main>
      <h1>Home</h1>
      <ul>
        <li>
          <LinkAccordion href="/posts/cached">Cached Post</LinkAccordion>
        </li>
        <li>
          <LinkAccordion href="/posts/on-demand">On-Demand Post</LinkAccordion>
        </li>
        <li>
          <LinkAccordion href="/posts/ok">OK Post</LinkAccordion>
        </li>
      </ul>
    </main>
  )
}
