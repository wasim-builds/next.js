import { connection } from 'next/server'
import { EmptyTypedArrayClient } from './client'

export default async function Page() {
  await connection()
  return (
    <EmptyTypedArrayClient
      data={new Uint8Array(0)}
      list={Array.from({ length: 40 }, () => 'x'.repeat(40))}
    />
  )
}
