import Link from 'next/link'
import { Suspense } from 'react'
import { connection } from 'next/server'
import { RefreshButton } from './refresh-button'

async function Content() {
  await connection()
  return <div id="value-a">A:{crypto.randomUUID()}</div>
}

export default function Page() {
  return (
    <main>
      <Suspense fallback="Loading A...">
        <Content />
      </Suspense>
      <RefreshButton />
      <Link href="/dynamic-refresh-b" prefetch={false}>
        Go to B
      </Link>
    </main>
  )
}
