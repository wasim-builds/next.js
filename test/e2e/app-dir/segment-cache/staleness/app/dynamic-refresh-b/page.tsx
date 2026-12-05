import Link from 'next/link'
import { Suspense } from 'react'
import { connection } from 'next/server'

async function Content() {
  await connection()
  return <div id="value-b">B:{crypto.randomUUID()}</div>
}

export default function Page() {
  return (
    <main>
      <Suspense fallback="Loading B...">
        <Content />
      </Suspense>
      <Link href="/dynamic-refresh-a" prefetch={false}>
        Go to A
      </Link>
    </main>
  )
}
