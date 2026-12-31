"use client";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import { Resume, contacts } from "./model";
const Scene = dynamic(() => import("./scene"), { ssr: false });
export function file(id: string, slug?: string) {
  return "/api/studio?file=" + id + (slug ? "&slug=" + slug : "");
}
type WorkImage = React.ComponentType<{title: string}>;
export function View({ d, slug, employer: Logo, workplace: Office, portrait }: {
  d: Resume;
  slug?: string;
  employer?: WorkImage;
  workplace?: WorkImage;
  portrait?: React.ReactNode;
}) {
  const reduced = useReducedMotion(),
    [gpu, set] = useState(false);
  useEffect(() => {
    if (
      !["Orbit", "Sculpt"].includes(d.design) ||
      !d.motion ||
      reduced ||
      navigator.hardwareConcurrency < 4
    )
      return;
    try {
      set(
        !!document
          .createElement("canvas")
          .getContext("webgl2", { failIfMajorPerformanceCaveat: true }),
      );
    } catch {
      set(false);
    }
  }, [d.design, d.motion, reduced]);
  return (
    <article
      className={[
        "paper",
        d.design,
        d.dark ? "night" : "",
        d.split ? "split" : "",
        d.motion ? "" : "still",
        d.compact ? "compact" : "",
      ].join(" ")}
      style={
        {
          "--accent": d.accent,
          "--space": d.gap + "px",
          fontFamily: d.font,
        } as React.CSSProperties
      }
    >
      <header>
        <div className="art" aria-hidden>
          {gpu &&
            !reduced &&
            d.motion &&
            ["Orbit", "Sculpt"].includes(d.design) && (
              <Scene orbit={d.design === "Orbit"} color={d.accent} />
            )}
        </div>
        {d.photo ? <img width="108" alt="" src={file(d.photo, slug)} /> : portrait}
        <h1>{d.name || "Your name"}</h1>
        {d.title && <h2>{d.title}</h2>}
        <div className="row">
          {contacts.map(
            (k) =>
              d[k] &&
              (["linkedin", "github", "email"].includes(k) ? (
                <a key={k} href={k === "email" ? "mailto:" + d[k] : d[k]}>
                  {k === "email" ? d[k] : k === "linkedin" ? "LinkedIn" : "GitHub"}
                </a>
              ) : (
                <span key={k}>{d[k]}</span>
              )),
          )}
        </div>
      </header>
      {d.navigation && (
        <nav aria-label="Resume sections" className="row">
          {d.sections.map((s, n) => s.items.length > 0 && (
            <a key={n} href={"#section-" + n}>{s.title || s.kind}</a>
          ))}
        </nav>
      )}
      <div className="chapters">
        {d.sections.map(
          (s, n) =>
            s.items.length > 0 && (
              <motion.section
                id={"section-" + n}
                className={s.print === false ? "screenOnly" : ""}
                key={n}
                initial={false}
                whileInView={!reduced && d.motion ? { y: [6, 0] } : undefined}
                viewport={{ once: true }}
              >
                <h2>{s.title || s.kind}</h2>
                {s.items.map((i, j) => (
                  <div className="entry" key={j}>
                    {Logo && s.kind === "Experience" && <Logo title={i.title} />}
                    <h3>{i.title}</h3>
                    <strong>
                      {[i.role, i.date].filter(Boolean).join(" · ")}
                    </strong>
                    <p>{i.text}</p>
                    {d.details &&
                    (["Experience", "Projects", "Certifications"].includes(
                      s.kind,
                    ) ||
                      i.results ||
                      i.files.length ||
                      i.tools ||
                      i.link ||
                      i.video) ? (
                      <details
                        id={"work-" + n + "-" + j}
                        onToggle={(e) => {
                          if (e.currentTarget.open)
                            e.currentTarget.scrollIntoView({
                              block: "nearest",
                            });
                        }}
                      >
                        <summary>
                          View details{" "}
                          <span className="sr-only">{i.title}</span>
                        </summary>
                        <div>
                          <h3>{i.title}</h3>
                          <p>{i.role}</p>
                          <p>{i.tools}</p>
                          <p>{i.results || i.text}</p>
                          {Office && s.kind === "Experience" && <Office title={i.title} />}
                          {i.link && <a href={i.link}>Project link</a>}{" "}
                          {i.video && <a href={i.video}>Watch video</a>}
                          {i.files.map((f, k) => (
                            <figure key={f}>
                              <img
                                loading="lazy"
                                alt={i.captions?.[f] || i.title + " preview " + (k + 1)}
                                src={file(f, slug)}
                                onError={(e) => (e.currentTarget.hidden = true)}
                              />
                              <a href={file(f, slug)}>
                                Open attachment {k + 1} {i.captions?.[f]}
                              </a>
                            </figure>
                          ))}
                        </div>
                      </details>
                    ) : (
                      <p>
                        {i.results} {i.link && <a href={i.link}>Website</a>}
                      </p>
                    )}
                    {slug &&
                      d.details &&
                      (["Experience", "Certifications", "Projects"].includes(
                        s.kind,
                      ) ||
                        i.files.length ||
                        i.tools ||
                        i.link ||
                        i.video ||
                        i.results) && (
                        <a
                          className="printlink"
                          href={"/p/" + slug + "#work-" + n + "-" + j}
                        >
                          Online details
                        </a>
                      )}
                  </div>
                ))}
              </motion.section>
            ),
        )}
      </div>
    </article>
  );
}
export function Public({ d, slug }: { d: Resume; slug: string }) {
  const [dark, set] = useState(d.dark);
  useEffect(() => {
    function open() {
      const el = document.getElementById(location.hash.slice(1));
      if (el instanceof HTMLDetailsElement) {
        el.open = true;
        el.scrollIntoView();
      }
    }
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return (
    <main>
      <nav>
        <a href="/">Folio</a>
        <button onClick={() => set(!dark)}>Toggle theme</button>
        {d.pdfButton !== false && (
          <button onClick={() => print()}>Print / PDF</button>
        )}
      </nav>
      <View d={{ ...d, dark }} slug={slug} />
    </main>
  );
}
