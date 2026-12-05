export const revalidate = 60

export async function generateStaticParams() {
  return [{ slug: 'cached' }, { slug: 'ok' }]
}

export default async function PostPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  return <div id="post-content">{`Post: ${slug}`}</div>
}
