import { redirect } from "next/navigation"

export default async function FeaturedBetsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  redirect(/^\d+$/.test(slug) ? `/partida/${slug}` : "/")
}
