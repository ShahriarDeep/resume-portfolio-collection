import { account, shared, google, db, ticket, Row } from "../../server";
import { sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { readFileSync, writeFileSync } from "node:fs";
import { schema, attachments } from "../../model";
import { z } from "zod";
const reply = Response.json;
const fail = (error = "Unavailable", status = 404) =>
  reply({ error }, { status });
const session = async (r: Request) =>
  (await (await account()).api.getSession({ headers: r.headers }))?.user.id;
export async function GET(r: Request) {
  const q = new URL(r.url).searchParams,
    id = q.get("file"),
    slug = q.get("slug");
  const owner = await session(r);
  if (id) {
    const f = db.get<{ owner: string; mime: string }>(
      sql`SELECT * FROM files WHERE id=${id}`,
    );
    const page = slug && shared(slug);
    if (
      !f ||
      !(slug
        ? page && page.owner === f.owner && attachments(page.data).includes(id)
        : owner === f.owner)
    )
      return fail();
    return new Response(new Uint8Array(readFileSync("data/uploads/" + id)), {
      headers: {
        "Content-Type": f.mime,
        "Cache-Control": "private,no-store",
        "Content-Disposition":
          f.mime === "application/pdf"
            ? 'attachment; filename="document.pdf"'
            : "inline",
        "Content-Security-Policy": "default-src 'none'; sandbox",
      },
    });
  }
  if (!owner) return reply({ google, rows: null });
  return reply(
    {
      google,
      rows: db
        .all<Row>(
          sql`SELECT * FROM resumes WHERE owner=${owner} ORDER BY rowid DESC`,
        )
        .map((r) => ({ ...r, body: JSON.parse(r.body) })),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
const limits = new Map<string, number>();
let minute = 0;
function limit(key: string, max: number) {
  const now = Math.floor(Date.now() / 60000);
  if (now !== minute) {
    limits.clear();
    minute = now;
  }
  const n = (limits.get(key) || 0) + 1;
  limits.set(key, n);
  return n > max;
}
const update = z.object({
  id: z.uuid().optional(),
  revision: z.number().int().optional(),
  slug: z.union([
    z.string().regex(/^[a-z0-9][a-z0-9-]{2,63}$/),
    z.literal(""),
    z.null(),
  ]),
  access: z.enum(["private", "unlisted", "public"]),
  body: schema,
});
export async function POST(r: Request) {
  if (r.headers.get("origin") !== new URL(process.env.BETTER_AUTH_URL!).origin)
    return fail("Wrong origin", 403);
  const size = Number(r.headers.get("content-length"));
  if (!Number.isSafeInteger(size) || size <= 0 || size > 5242880)
    return fail("Maximum 5 MiB", 413);
  const type = r.headers.get("content-type") || "";
  const x = type.includes("application/json") ? await r.json() : null;
  if (x?.invite !== undefined) {
    if (limit("invite", 12)) return fail("Try again in one minute", 429);
    if (!process.env.INVITE_CODE || x.invite !== process.env.INVITE_CODE)
      return fail("Invalid invite code", 403);
    (await cookies()).set("join", ticket(String(Date.now() + 300000)), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.BETTER_AUTH_URL!.startsWith("https"),
      path: "/",
      maxAge: 300,
    });
    return reply({});
  }
  const owner = await session(r);
  if (!owner) return fail("Sign in", 401);
  if (limit(owner, 150)) return fail("Try again in one minute", 429);
  if (!x) {
    const b = Buffer.from(await r.arrayBuffer()),
      sig = b.subarray(0, 8).toString("hex");
    const mime =
      sig === "89504e470d0a1a0a"
        ? "image/png"
        : sig.startsWith("ffd8ff")
          ? "image/jpeg"
          : sig.startsWith("255044462d")
            ? "application/pdf"
            : "";
    if (!mime || type !== mime || b.length > 5242880)
      return fail("Choose PNG, JPEG or PDF", 400);
    const id = crypto.randomUUID();
    writeFileSync("data/uploads/" + id, b, { flag: "wx" });
    db.run(sql`INSERT INTO files VALUES(${id},${owner},${mime})`);
    return reply({ id });
  }
  if (typeof x.remove === "string") {
    const result = db.run(
      sql`DELETE FROM resumes WHERE owner=${owner} AND id=${x.remove}`,
    );
    return result.changes ? reply({}) : fail();
  }
  const parsed = update.safeParse(x);
  if (!parsed.success)
    return fail(
      parsed.error.issues[0].path.join(".") +
        " " +
        parsed.error.issues[0].message,
      400,
    );
  const { id, revision, access, slug, body } = parsed.data;
  if (access !== "private" && !slug) return fail("Choose a slug", 400);
  for (const file of new Set(attachments(body)))
    if (!db.get(sql`SELECT id FROM files WHERE id=${file} AND owner=${owner}`))
      return fail();
  const key = id || crypto.randomUUID(),
    data = JSON.stringify(body);
  try {
    if (id) {
      if (
        !db.run(
          sql`UPDATE resumes SET slug=${slug || null},access=${access},body=${data},revision=revision+1 WHERE id=${id} AND owner=${owner} AND revision=${revision ?? 0}`,
        ).changes
      )
        return fail("No access or stale copy. Reload to retry.", 409);
    } else
      db.run(
        sql`INSERT INTO resumes (id,owner,slug,access,body) VALUES(${key},${owner},${slug || null},${access},${data})`,
      );
    return reply({ id: key, revision: id ? revision! + 1 : 1 });
  } catch {
    return fail("Slug unavailable", 409);
  }
}
