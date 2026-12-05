'use client'

export function EmptyTypedArrayClient({
  data,
  list,
}: {
  data: Uint8Array
  list: string[]
}) {
  return (
    <p id="empty-typed-array-result">
      {data.byteLength} bytes, {list.length} entries
    </p>
  )
}
