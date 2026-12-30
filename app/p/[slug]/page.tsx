import { db, shared } from "../../server";
import { Public } from "../../view";
import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params,
    p = shared(slug);
  if (!p) return {};
  return {
    title: p.data.name + " — " + p.data.title,
    robots: { index: p.access === "public", follow: p.access === "public" },
    openGraph: {
      images: [process.env.BETTER_AUTH_URL + "/p/" + slug + "/card"],
    },
  };
}
export default async function Page({ params }: Props) {
  const { slug } = await params,
    p = shared(slug);
  if (!p) notFound();
  db.run(sql`UPDATE resumes SET views=views+1 WHERE id=${p.id}`);
  return <Public d={p.data} slug={slug} />;
}
