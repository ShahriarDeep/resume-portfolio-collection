import { createAuthClient } from "better-auth/react";
import { Resume, migrate, schema, attachments } from "./model";
export const auth = createAuthClient();
export type Row = {
  id: string;
  revision: number;
  body: Resume;
  slug: string | null;
  access: string;
  views: number;
};
export async function api(data?: unknown) {
  const r = await fetch(
    "/api/studio",
    data === undefined
      ? { cache: "no-store" }
      : {
          method: "POST",
          ...(data instanceof Blob
            ? { body: data }
            : {
                body: JSON.stringify(data),
                headers: { "Content-Type": "application/json" },
              }),
        },
  );
  const v = await r.json();
  if (!r.ok) throw Error(v.error);
  return v;
}
export async function upload(f: Blob) {
  if (f.size > 5242880) throw Error("Maximum 5 MiB");
  return (await api(f)).id as string;
}
export async function restore(x: any) {
  if (x.resume) {
    const d = schema.parse(x.resume);
    const files = new Map<string, string>();
    for (const id of new Set(attachments(d))) {
      const src = x.media?.[id];
      if (
        typeof src !== "string" ||
        !/^data:(image\/(jpeg|png)|application\/pdf);base64,/.test(src)
      )
        throw Error("Invalid embedded attachment");
      files.set(id, await upload(await (await fetch(src)).blob()));
    }
    d.photo = files.get(d.photo) || "";
    for (const section of d.sections)
      for (const i of section.items) {
        i.captions = Object.fromEntries(i.files.map(id => [files.get(id)!, i.captions?.[id] || ""]));
        i.files = i.files.map((id) => files.get(id)!);
        i.visible = i.visible.flatMap((id) => files.get(id) || []);
      }
    return d;
  }
  if (x.sections) return schema.parse(x);
  const d = migrate(x);
  const image = async (src: string) => {
    if (!src.startsWith("data:image/"))
      throw Error(
        "Download remote images and attach locally before importing.",
      );
    return upload(await (await fetch(src)).blob());
  };
  if (x.photo) d.photo = await image(x.photo);
  const jobs = d.sections.find((s) => s.kind === "Experience")!;
  for (const [n, j] of x.jobs.entries()) {
    const item = jobs.items[n];
    for (const g of j.gal || []) {
      if (g.src) {
        const id = await image(g.src);
        item.files = [...item.files, id];
        item.captions = { ...item.captions, [id]: g.caption || "" };
      } else if (g.caption || g[0]) item.results += "\n" + (g.caption || g[0]);
    }
  }
  return d;
}
