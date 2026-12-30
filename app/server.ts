import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { APIError } from "better-auth/api";
import { cookies } from "next/headers";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { sql } from "drizzle-orm";
import { createHmac } from "node:crypto";
import { attachments, clean, Resume } from "./model";
mkdirSync("data/uploads", { recursive: true });
const sqlite = new Database("data/folio.sqlite");
sqlite.pragma("journal_mode = WAL");
sqlite.exec(readFileSync("migrations/001.sql", "utf8"));
export const db = drizzle(sqlite);
const env = process.env;
export const google = !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
export function ticket(time: string) {
  return (
    time +
    "." +
    createHmac("sha256", env.BETTER_AUTH_SECRET!)
      .update("join:" + time + ":" + env.INVITE_CODE)
      .digest("hex")
  );
}
export type Row = {
  id: string;
  owner: string;
  access: string;
  slug: string | null;
  body: string;
  revision: number;
  views: number;
};
export function shared(slug: string) {
  const r = db.get<Row>(
    sql`SELECT * FROM resumes WHERE slug=${slug} AND access IN ('public','unlisted')`,
  );
  if (r) return { ...r, data: clean(JSON.parse(r.body)) };
}
export function collect(owner: string) {
  const used = new Set(
    db
      .all<Row>(sql`SELECT body FROM resumes WHERE owner=${owner}`)
      .flatMap((r) => attachments(JSON.parse(r.body) as Resume)),
  );
  for (const { id } of db.all<{ id: string }>(
    sql`SELECT id FROM files WHERE owner=${owner}`,
  )) {
    if (!used.has(id)) {
      rmSync("data/uploads/" + id, { force: true });
      db.run(sql`DELETE FROM files WHERE id=${id}`);
    }
  }
}
function initialize() {
  if (
    !env.BETTER_AUTH_SECRET ||
    env.BETTER_AUTH_SECRET.length < 32 ||
    !env.BETTER_AUTH_URL
  )
    throw Error("Configure .env first");
  const auth = betterAuth({
    database: sqlite,
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    rateLimit: { enabled: true, max: 80, window: 60, storage: "database" },
    emailAndPassword: {
      enabled: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        if (!env.SMTP_URL) {
          console.info("Private password reset link", url);
          return;
        }
        const mail = await import("nodemailer");
        await mail
          .createTransport(env.SMTP_URL)
          .sendMail({
            from: env.MAIL_FROM,
            to: user.email,
            subject: "Reset your Folio password",
            text: url,
          });
      },
    },
    socialProviders: google
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID!,
            clientSecret: env.GOOGLE_CLIENT_SECRET!,
          },
        }
      : {},
    databaseHooks: {
      user: {
        create: {
          before: async () => {
            const token = (await cookies()).get("join")?.value || "",
              time = token.split(".")[0];
            if (
              !env.INVITE_CODE ||
              Number(time) < Date.now() ||
              ticket(time) !== token
            )
              throw new APIError("FORBIDDEN", {
                message: "Enter a valid invitation first",
              });
          },
        },
      },
    },
    user: {
      deleteUser: {
        enabled: true,
        afterDelete: async (user) => {
          db.run(sql`DELETE FROM resumes WHERE owner=${user.id}`);
          collect(user.id);
        },
      },
    },
  });
  return getMigrations(auth.options).then(async (m) => {
    await m.runMigrations();
    return auth;
  });
}
let instance: ReturnType<typeof initialize> | undefined;
export function account() {
  return (instance ??= initialize());
}
