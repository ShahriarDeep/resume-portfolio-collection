"use client";
import { useEffect, useState } from "react";
import { api, auth, Row, restore } from "./client";
import { designs, migrate, Resume, schema, types } from "./model";
import sample from "../sample.json";
import { View } from "./view";
import dynamic from "next/dynamic";
const profile = schema.parse(sample);
const Editor = dynamic(() => import("./editor"), {
  loading: () => <p>Opening editor…</p>,
});
export default function Page() {
  const [rows, set] = useState<Row[] | null>(),
    [active, edit] = useState<Row>(),
    [msg, say] = useState(""),
    [mode, change] = useState("Log in"),
    [google, enable] = useState(false),
    [design, pick] = useState("Orbit"),
    [token, reset] = useState(""),
    [type, choose] = useState("Experienced");
  async function run(fn: () => Promise<void>) {
    say("Working…");
    try {
      await fn();
    } catch (e) {
      say(String(e));
    }
  }
  async function reload() {
    const x = await api();
    set(x.rows);
    enable(x.google);
    say("");
  }
  useEffect(() => {
    const t = new URLSearchParams(location.search).get("token");
    if (t) {
      change("Reset password");
      reset(t);
    }
    void run(reload);
  }, []);
  async function create(body: Resume) {
    const r = { body, slug: null, access: "private", views: 0 };
    const saved = await api(r);
    await reload();
    edit({ ...r, ...saved });
  }
  if (active)
    return (
      <Editor
        initial={active}
        close={() => {
          edit(undefined);
          void run(reload);
        }}
      />
    );
  return (
    <main>
      <nav>
        <a className="brand" href="/">
          ◒ Folio
        </a>
        <a href="#gallery">Templates</a>
        {rows ? (
          <button
            onClick={() =>
              run(async () => {
                const r = await auth.signOut();
                if (r.error) throw Error(r.error.message);
                change("Log in");
                await reload();
              })
            }
          >
            Log out
          </button>
        ) : (
          <a href="#account">Log in</a>
        )}
      </nav>
      <p role="status">{msg}</p>
      {rows === undefined ? (
        <p>Loading account…</p>
      ) : rows ? (
        <section>
          <h1>My resumes</h1>
          <div className="row">
            <label>
              Resume type
              <select value={type} onChange={(e) => choose(e.target.value)}>
                {types.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <button
              className="primary"
              onClick={() =>
                run(async () => {
                  const d = migrate();
                  d.type = type;
                  d.design = design;
                  const first = [
                    "Summary",
                    "Education",
                    "Experience",
                    "Projects",
                    "Projects",
                    "Publications",
                    "Experience",
                    "Projects",
                  ][types.indexOf(type)];
                  if (first === "Publications")
                    d.sections.push({
                      kind: first,
                      title: first,
                      items: [],
                      hidden: false,
                    });
                  d.sections.sort(
                    (a, b) =>
                      Number(b.kind === first) - Number(a.kind === first),
                  );
                  await create(d);
                })
              }
            >
              New resume
            </button>
            <button
              onClick={() => run(() => create({ ...profile, design }))}
            >
              Use sample
            </button>
          </div>
          {!rows.length && (
            <p>Start from scratch or explore Shams Mohammad Nasif’s profile.</p>
          )}
          <div className="grid gap-4 md:grid-cols-3">
            {rows.map((r) => (
              <section className="card" key={r.id}>
                <h2>{r.body.label}</h2>
                <p>
                  {r.body.design} · {r.access} · {r.views} views
                </p>
                <button onClick={() => edit(r)}>Edit</button>
                <button
                  onClick={() =>
                    run(() =>
                      create({
                        ...r.body,
                        label: r.body.label.slice(0, 170) + " copy",
                      }),
                    )
                  }
                >
                  Duplicate
                </button>
                <button
                  onClick={() =>
                    confirm("Delete resume?") &&
                    run(async () => {
                      await api({ remove: r.id });
                      await reload();
                    })
                  }
                >
                  Delete
                </button>
              </section>
            ))}
          </div>
          <details>
            <summary>Import backup</summary>
            <label>
              Studio v3 or Folio JSON
              <input
                type="file"
                accept=".json"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f)
                    void run(async () =>
                      create(await restore(JSON.parse(await f.text()))),
                    );
                }}
              />
            </label>
            <button
              onClick={() =>
                run(async () => {
                  const x = localStorage.getItem("portfolio-studio-v3");
                  if (!x) throw Error("No Studio backup on this origin");
                  await create(await restore(JSON.parse(x)));
                })
              }
            >
              Import browser data
            </button>
          </details>
          <button
            onClick={() =>
              confirm("Permanently delete account, files and all resumes?") &&
              run(async () => {
                const r = await auth.deleteUser();
                if (r.error)
                  throw Error(r.error.message || "Log in again first");
                location.assign("/");
              })
            }
          >
            Delete account
          </button>
        </section>
      ) : (
        <div className="hero">
          <section>
            <small>RESUME & PORTFOLIO STUDIO</small>
            <h1>
              One story.
              <br />
              <em>Eight ways</em>
              <br />
              to tell it.
            </h1>
            <p>
              Build a resume, publish your work and print a copy for the
              interview.
            </p>
            <a href="#gallery">Explore templates ↓</a>
          </section>
          <form
            id="account"
            className="card"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget),
                email = String(f.get("email")),
                password = String(f.get("password"));
              void run(async () => {
                if (mode === "Sign up") await api({ invite: f.get("invite") });
                const r =
                  mode === "Sign up"
                    ? await auth.signUp.email({
                        email,
                        password,
                        name: email.split("@")[0],
                      })
                    : mode === "Forgot password"
                      ? await auth.requestPasswordReset({
                          email,
                          redirectTo: location.origin,
                        })
                      : token
                        ? await auth.resetPassword({
                            newPassword: password,
                            token,
                          })
                        : await auth.signIn.email({ email, password });
                if (r.error) throw Error(r.error.message);
                if (mode === "Forgot password") {
                  say(
                    "Check email or ask the server owner for the reset link.",
                  );
                  return;
                }
                if (token) location.assign("/");
                else await reload();
              });
            }}
          >
            <h2>{mode}</h2>
            {!token && (
              <label>
                Email
                <input name="email" type="email" required />
              </label>
            )}
            {mode !== "Forgot password" && (
              <label>
                Password
                <input name="password" type="password" required minLength={8} />
              </label>
            )}
            {mode === "Sign up" && (
              <label>
                Invite code
                <input name="invite" type="password" required />
              </label>
            )}
            <button className="primary">{mode}</button>
            {google && !token && (
              <button
                type="button"
                onClick={(e) => {
                  const f = new FormData(e.currentTarget.form!);
                  void run(async () => {
                    if (mode === "Sign up")
                      await api({ invite: f.get("invite") });
                    const r = await auth.signIn.social({
                      provider: "google",
                      callbackURL: "/",
                    });
                    if (r.error) throw Error(r.error.message);
                  });
                }}
              >
                Google
              </button>
            )}
            {!token &&
              ["Log in", "Sign up", "Forgot password"]
                .filter((m) => m !== mode)
                .map((m) => (
                  <button
                    type="button"
                    key={m}
                    onClick={() => {
                      change(m);
                      say("");
                    }}
                  >
                    {m}
                  </button>
                ))}
          </form>
        </div>
      )}
      <section id="gallery">
        <h2>Template gallery</h2>
        <div className="gallery">
          {designs.map((name, i) => (
            <button
              key={name}
              aria-pressed={name === design}
              onClick={() => pick(name)}
            >
              <span className={"tile t" + i}>Aa</span>
              {name}
            </button>
          ))}
        </div>
        <View key={design} d={{ ...profile, design }} />
      </section>
      <footer>
        <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a>
      </footer>
    </main>
  );
}
