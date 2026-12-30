"use client";
import { useState, useEffect, useRef, ReactNode } from "react";
import { api, Row, upload } from "./client";
import { Resume, clean, blank, kinds, designs, types, contacts } from "./model";
import { View, file } from "./view";
type ListItem = { hidden: boolean; title: string };
function Sort<T extends ListItem>({
  list,
  apply,
  children,
  name,
}: {
  list: T[];
  apply: (items: T[]) => void;
  children: (item: T, index: number) => ReactNode;
  name: string;
}) {
  function move(i: number, j: number) {
    if (j < 0 || j >= list.length) return;
    const next = list.slice();
    next.splice(j, 0, ...next.splice(i, 1));
    apply(next);
  }
  return list.map((item, i) => (
    <details
      key={i}
      onDragOver={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
      onDrop={(e) => {
        e.stopPropagation();
        e.preventDefault();
        const v = e.dataTransfer.getData("text/plain");
        const n = list.findIndex((_, j) => v === name + j);
        if (n >= 0) move(n, i);
      }}
    >
      <summary
        draggable
        onDragStart={(e) => {
          e.stopPropagation();
          e.dataTransfer.setData("text/plain", name + i);
        }}
      >
        ⠿ {item.title || "Entry " + (i + 1)} {item.hidden ? "(hidden)" : ""}
      </summary>
      <button disabled={!i} aria-label="Move up" onClick={() => move(i, i - 1)}>
        ↑
      </button>
      <button
        disabled={i === list.length - 1}
        aria-label="Move down"
        onClick={() => move(i, i + 1)}
      >
        ↓
      </button>
      <button
        onClick={() =>
          apply(list.map((x, j) => (i === j ? { ...x, hidden: !x.hidden } : x)))
        }
      >
        {item.hidden ? "Show" : "Hide"}
      </button>
      <button onClick={() => apply(list.filter((_, j) => j !== i))}>
        Remove
      </button>
      {children(item, i)}
    </details>
  ));
}
export default function Editor({
  initial,
  close,
}: {
  initial: Row;
  close: () => void;
}) {
  const [row, set] = useState(initial),
    [status, say] = useState("Saved"),
    [past, back] = useState<Row[]>([]),
    [future, forward] = useState<Row[]>([]),
    [kind, select] = useState("Experience"),
    [job, match] = useState(""),
    [qr, show] = useState(""),
    [paper, size] = useState("A4"),
    [error, warn] = useState("");
  const [busy, lock] = useState(false);
  const rev = useRef(initial.revision),
    queue = useRef(Promise.resolve()),
    edited = useRef(false);
  const d = row.body,
    p = clean(d),
    live =
      row.access !== "private" && row.slug
        ? location.origin + "/p/" + row.slug
        : "";
  function change(r: Row) {
    edited.current = true;
    back([...past.slice(-59), row]);
    forward([]);
    set(r);
  }
  function patch(x: Partial<Resume>) {
    change({ ...row, body: { ...d, ...x } });
  }
  useEffect(() => {
    if (!edited.current) return;
    let current = true;
    say("Saving…");
    const id = setTimeout(() => {
      queue.current = queue.current.then(async () => {
        try {
          const saved = await api({ ...row, revision: rev.current });
          rev.current = saved.revision;
          if (current) say("Saved");
        } catch (e) {
          if (current) say(String(e));
        }
      });
    }, 440);
    return () => {
      current = false;
      clearTimeout(id);
    };
  }, [row]);
  useEffect(() => {
    function prevent(e: BeforeUnloadEvent) {
      if (status !== "Saved") e.preventDefault();
    }
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [status]);
  useEffect(() => {
    let ok = true;
    show("");
    if (live)
      void import("qrcode")
        .then((q) => q.toDataURL(live))
        .then((url) => {
          if (ok) show(url);
        });
    return () => {
      ok = false;
    };
  }, [live]);
  async function run(fn: () => Promise<void>) {
    warn("");
    lock(true);
    try {
      await fn();
    } catch (e) {
      warn(String(e));
    } finally {
      lock(false);
    }
  }
  const words = Array.from(
    new Set(job.toLowerCase().match(/[a-z0-9+#.-]{4,}/g) || []),
  );
  const content = [
    p.name,
    p.title,
    p.email,
    ...p.sections.flatMap((s) =>
      s.items.flatMap((i) => [i.title, i.role, i.tools, i.results, i.text]),
    ),
  ]
    .join(" ")
    .toLowerCase();
  const missing = words.filter((w) => !content.includes(w));
  const checks = [
    p.name,
    p.title,
    p.email,
    ...["Summary", "Experience", "Education", "Skills"].map((k) =>
      p.sections
        .find((s) => s.kind === k)
        ?.items.some((i) => i.title || i.text),
    ),
  ];
  const score = Math.round((checks.filter(Boolean).length / 7) * 100);
  function toggle(label: string, value: boolean, fn: (v: boolean) => void) {
    return (
      <label>
        <input
          type="checkbox"
          checked={value}
          onChange={(e) => fn(e.target.checked)}
        />
        {label}
      </label>
    );
  }
  function field(
    label: string,
    value: string,
    fn: (v: string) => void,
    long = false,
  ) {
    return (
      <label>
        {label}
        {long ? (
          <textarea value={value} onChange={(e) => fn(e.target.value)} />
        ) : (
          <input value={value} onChange={(e) => fn(e.target.value)} />
        )}
      </label>
    );
  }
  function options(
    label: string,
    value: string,
    items: string[],
    fn: (v: string) => void,
  ) {
    return (
      <label>
        {label}
        <select value={value} onChange={(e) => fn(e.target.value)}>
          {items.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <main className="studio">
      <style>{"@page {size:" + paper + "; margin: 14mm}"}</style>
      <nav>
        <button
          onClick={() => {
            if (
              status === "Saved" ||
              confirm("Leave without saving pending edits?")
            )
              close();
          }}
        >
          Dashboard
        </button>
        <button
          disabled={!past.length}
          onClick={() => {
            forward([row, ...future]);
            set(past.at(-1)!);
            back(past.slice(0, -1));
          }}
        >
          Undo
        </button>
        <button
          disabled={!future.length}
          onClick={() => {
            back([...past, row]);
            set(future[0]);
            forward(future.slice(1));
          }}
        >
          Redo
        </button>
        <span role="status">
          {status} · {score}% complete
        </span>
        <span role="alert">{error}</span>
      </nav>
      <div className="workspace">
        <aside>
          <fieldset className="min-w-0" disabled={busy}>
            {field("Resume label", d.label, (label) => patch({ label }))}
            {options("Type", d.type, types, (type) => patch({ type }))}
            <details open>
              <summary>Personal information</summary>
              <p>
                Start with your name and professional title. For social
                profiles, use a full URL.
              </p>
              {(["name", "title", ...contacts] as const).map((k) => (
                <div key={k}>{field(k, d[k], (v) => patch({ [k]: v }))}</div>
              ))}
              <label>
                Photo
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f)
                      void run(async () => patch({ photo: await upload(f) }));
                  }}
                />
              </label>
              {d.photo && (
                <button onClick={() => patch({ photo: "" })}>
                  Remove photo
                </button>
              )}
              <h3>Include in preview, exports and shared page</h3>
              {([...contacts, "photo"] as const).map((k) => (
                <div key={k}>
                  {toggle(k, d.show.includes(k), (v) =>
                    patch({
                      show: v ? [...d.show, k] : d.show.filter((a) => a !== k),
                    }),
                  )}
                </div>
              ))}
            </details>
            <details>
              <summary>Design</summary>
              {options("Template", d.design, designs, (design) =>
                patch({ design }),
              )}
              {options(
                "Font",
                d.font,
                ["Arial", "Georgia", "monospace"],
                (font) => patch({ font: font as Resume["font"] }),
              )}
              <label>
                Accent
                <input
                  type="color"
                  value={d.accent}
                  onChange={(e) => patch({ accent: e.target.value })}
                />
              </label>
              <label>
                Spacing
                <input
                  type="range"
                  min="8"
                  max="48"
                  value={d.gap}
                  onChange={(e) => patch({ gap: +e.target.value })}
                />
              </label>
              {(["dark", "split", "motion", "details"] as const).map((k) => (
                <div key={k}>{toggle(k, d[k], (v) => patch({ [k]: v }))}</div>
              ))}
            </details>
            <h2>Sections</h2>
            <p>
              Open a section to edit it. Drag its heading or use the arrows to
              reorder.
            </p>
            <Sort
              list={d.sections}
              name="s"
              apply={(sections) => patch({ sections })}
            >
              {(section, n) => {
                const update = (v: Partial<typeof section>) =>
                  patch({
                    sections: d.sections.map((x, j) =>
                      n === j ? { ...x, ...v } : x,
                    ),
                  });
                return (
                  <>
                    {toggle(
                      "Include in print and documents",
                      section.print !== false,
                      (print) => update({ print }),
                    )}
                    {field("Section heading", section.title, (title) =>
                      update({ title }),
                    )}
                    <Sort
                      list={section.items}
                      name={"i" + n + "-"}
                      apply={(items) => update({ items })}
                    >
                      {(item, j) => {
                        const modify = (v: Partial<typeof item>) =>
                          update({
                            items: section.items.map((x, i) =>
                              i === j ? { ...x, ...v } : x,
                            ),
                          });
                        return (
                          <>
                            {(
                              [
                                "title",
                                "role",
                                "date",
                                "text",
                                "tools",
                                "results",
                                "link",
                                "video",
                              ] as const
                            ).map((k) => (
                              <div key={k}>
                                {field(
                                  (
                                    {
                                      text: "Description",
                                      link: "External URL",
                                      video: "Video URL",
                                    } as Record<string, string>
                                  )[k] || k,
                                  item[k],
                                  (v) => modify({ [k]: v }),
                                  k === "text" || k === "results",
                                )}
                              </div>
                            ))}
                            <p>
                              Describe your role, tools and measurable results.
                              Use full links beginning with https://.
                            </p>
                            <label>
                              Attach PNG, JPEG or PDF
                              <input
                                type="file"
                                accept="image/png,image/jpeg,application/pdf"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f)
                                    void run(async () =>
                                      modify({
                                        files: [...item.files, await upload(f)],
                                      }),
                                    );
                                }}
                              />
                            </label>
                            {item.files.map((id, i) => (
                              <div key={id}>
                                <a href={file(id)}>File {i + 1}</a>
                                {field("File description", item.captions?.[id] || "", caption =>
                                  modify({ captions: { ...item.captions, [id]: caption } })
                                )}
                                {toggle(
                                  "Include attachment",
                                  item.visible.includes(id),
                                  (v) =>
                                    modify({
                                      visible: v
                                        ? [...item.visible, id]
                                        : item.visible.filter((f) => f !== id),
                                    }),
                                )}
                                <button
                                  onClick={() =>
                                    modify({
                                      files: item.files.filter((f) => f !== id),
                                      visible: item.visible.filter(
                                        (f) => f !== id,
                                      ),
                                    })
                                  }
                                >
                                  Detach
                                </button>
                              </div>
                            ))}
                          </>
                        );
                      }}
                    </Sort>
                    <button
                      onClick={() =>
                        update({ items: [...section.items, blank] })
                      }
                    >
                      Add entry
                    </button>
                  </>
                );
              }}
            </Sort>
            {options("Section type", kind, kinds, select)}
            <button
              onClick={() =>
                patch({
                  sections: [
                    ...d.sections,
                    { title: kind, kind, hidden: false, items: [blank] },
                  ],
                })
              }
            >
              Add section
            </button>
            <details>
              <summary>Share</summary>
              {field("Slug", row.slug || "", (slug) =>
                change({ ...row, slug }),
              )}
              {options(
                "Visibility",
                row.access,
                ["private", "public", "unlisted"],
                (access) => change({ ...row, access }),
              )}
              {live && status === "Saved" && (
                <>
                  <a href={live}>{live}</a>
                  {qr && <img src={qr} alt="QR code for resume" />}
                </>
              )}
              <button onClick={() => change({ ...row, access: "private" })}>
                Unpublish
              </button>
            </details>
            <details>
              <summary>ATS check</summary>
              <p>
                Missing{" "}
                {[
                  "name",
                  "title",
                  "email",
                  "summary",
                  "experience",
                  "education",
                  "skills",
                ]
                  .filter((_, i) => !checks[i])
                  .join(", ") || "nothing"}
              </p>
              <p>
                {/\d+%/.test(content)
                  ? "Measurable results found"
                  : "Consider adding measurable results."}
              </p>
              {field("Job description", job, match, true)}
              {words.length > 0 && (
                <p>
                  {Math.round(100 - (100 * missing.length) / words.length)}%
                  match. Missing keywords {missing.join(", ")}
                </p>
              )}
            </details>
            <details>
              <summary>Export</summary>
              {toggle(
                "Show print button on shared page",
                d.pdfButton !== false,
                (pdfButton) => patch({ pdfButton }),
              )}
              {toggle("Show section navigation", !!d.navigation, (navigation) =>
                patch({ navigation }),
              )}
              {toggle("Compact print layout", !!d.compact, (compact) =>
                patch({ compact }),
              )}
              {options("Page size", paper, ["A4", "Letter"], size)}
              <button onClick={() => print()}>Print / PDF</button>
              {["ATS PDF", "DOCX", "Website ZIP", "Backup JSON"].map((mode) => (
                <button
                  key={mode}
                  onClick={() =>
                    run(async () => {
                      const mod = await import("./export");
                      if (mode === "Backup JSON") await mod.privateBackup(d);
                      else
                        await mod.exportFile(mode, p, live, paper === "Letter");
                    })
                  }
                >
                  {mode}
                </button>
              ))}
            </details>
          </fieldset>
        </aside>
        <div>
          <View
            d={p}
            slug={live && status === "Saved" ? row.slug! : undefined}
          />
        </div>
      </div>
    </main>
  );
}
