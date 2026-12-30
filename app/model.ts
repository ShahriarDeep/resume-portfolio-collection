import { z } from "zod";
export const designs = [
  "Ledger",
  "Column",
  "Terminal",
  "Folio",
  "Offset",
  "Stack",
  "Orbit",
  "Sculpt",
];
export const types = [
  "General",
  "Fresher",
  "Experienced",
  "Developer",
  "Designer",
  "Academic",
  "Executive",
  "Freelancer",
];
export const kinds = [
  "Summary",
  "Experience",
  "Education",
  "Skills",
  "Projects",
  "Certifications",
  "Awards",
  "Publications",
  "Languages",
  "Volunteering",
  "References",
  "Links",
  "Custom",
];
export const contacts = [
  "email",
  "phone",
  "location",
  "linkedin",
  "github",
] as const;
const short = z.string().trim().max(180),
  url = z.union([z.literal(""), z.url({ protocol: /^https?$/ }).max(2048)]);
const file = z.uuid();
export const entry = z.object({
  title: short,
  role: short,
  date: short,
  text: z.string().max(6000),
  tools: z.string().max(500),
  results: z.string().max(2000),
  video: url,
  link: url,
  hidden: z.boolean(),
  captions: z.record(file, short).optional(),
  files: z.array(file).max(12),
  visible: z.array(file).max(12),
});
export const blank = {
  title: "",
  role: "",
  date: "",
  text: "",
  tools: "",
  results: "",
  video: "",
  link: "",
  hidden: false,
  files: [],
  visible: [],
};
export const schema = z.object({
  label: short.min(1),
  type: z.enum(types),
  name: short,
  title: short,
  email: z.union([z.email(), z.literal("")]),
  phone: short,
  location: short,
  linkedin: url,
  github: url,
  photo: z.union([file, z.literal("")]),
  show: z.array(z.enum([...contacts, "photo"])),
  design: z.enum(designs),
  accent: z.string().regex(/^#[0-9a-f]{6}$/i),
  font: z.enum(["Arial", "Georgia", "monospace"]),
  gap: z.number().int().min(8).max(48),
  dark: z.boolean(),
  split: z.boolean(),
  motion: z.boolean(),
  details: z.boolean(),
  pdfButton: z.boolean().optional(),
  compact: z.boolean().optional(),
  navigation: z.boolean().optional(),
  sections: z
    .array(
      z.object({
        kind: z.enum(kinds),
        print: z.boolean().optional(),
        title: short,
        hidden: z.boolean(),
        items: z.array(entry).max(100),
      }),
    )
    .max(50),
});
export type Resume = z.infer<typeof schema>;
export type Item = z.infer<typeof entry>;
export function clean(data: Resume) {
  const d = structuredClone(data);
  for (const k of [...contacts, "photo"] as const)
    if (!d.show.includes(k)) d[k] = "";
  d.label = d.name;
  d.sections = d.sections.filter((s) => !s.hidden);
  for (const s of d.sections) {
    s.items = s.items.filter((i) => !i.hidden);
    for (const i of s.items) {
      i.visible = i.files = i.files.filter((f) => i.visible.includes(f));
      i.captions = Object.fromEntries(i.files.map(id => [id, i.captions?.[id] || ""]));
      if (!d.details)
        Object.assign(i, {
          captions: {},
          tools: "",
          video: "",
          results: "",
          files: [],
          visible: [],
        });
    }
  }
  return d;
}
export function attachments(d: Resume) {
  return [
    d.photo,
    ...d.sections.flatMap((s) => s.items.flatMap((i) => i.files)),
  ].filter(Boolean);
}
export function migrate(x: any = {}): Resume {
  const settings = x.settings || {},
    sec = settings.sections || {},
    fields = settings.fields || {};
  const d: Resume = {
    name: "",
    title: "",
    email: "",
    phone: "",
    location: "",
    linkedin: "",
    github: "",
    photo: "",
    show: [],
    label: x.name || "Untitled",
    type: "General",
    design: "Ledger",
    accent: settings.accent || "#ed7739",
    dark: settings.theme === "dark",
    split: settings.layout === "double",
    motion: settings.motion !== false,
    pdfButton: settings.pdfButton !== false,
    navigation: settings.layout === "pages",
    compact: settings.pdfLayout === "compact",
    details: settings.details !== false,
    gap: 24,
    font: "Arial",
    sections: [],
  };
  for (const k of ["name", "title", ...contacts] as const) d[k] = x[k] || "";
  d.show = x.name
    ? contacts.filter((k) => fields[k] !== false && sec.contact !== false)
    : [];
  function add(
    key: string,
    kind: string,
    items: any[],
    title = kind,
    hidden = sec[key] === false,
  ) {
    d.sections.push({
      kind,
      print: settings.pdf?.[key] !== false,
      title: settings.labels?.[key] || title,
      hidden,
      items: items.map((i) => ({ ...blank, ...i })),
    });
  }
  add(
    "summary",
    "Summary",
    x.summary ? [{ text: x.summary }] : [],
    "Summary",
    fields.summary === false,
  );
  const jobs = (x.jobs || []).map((j: any) => ({
    title: j.co,
    role: j.role,
    date: [j.dt, j.loc].filter(Boolean).join(" · "),
    text: j.pts.join("\n"),
    tools: j.tools.join(", "),
    results: j.blog || "",
    hidden: !!j.hidden,
  }));
  add("experience", "Experience", jobs);
  for (const [key, kind] of Object.entries({
    education: "Education",
    skills: "Skills",
    projects: "Projects",
    certifications: "Certifications",
    languages: "Languages",
    stats: "Highlights",
    journal: "Journal",
  })) {
    const items = (x[key] || []).map((a: any) =>
      typeof a === "string"
        ? { title: a }
        : {
            title: a[0],
            text: String(a[1] ?? "") + (key === "skills" ? "%" : ""),
            results:
              key === "projects" &&
              !x.jobs.find((j: any) => j.id === a[2])?.hidden
                ? jobs[x.jobs.findIndex((j: any) => j.id === a[2])]?.results ||
                  ""
                : "",
          },
    );
    if (key === "skills" && x.tools?.length)
      items.push({ title: "Tools", text: x.tools.join(", ") });
    if (items.length || !x.name)
      add(key, kinds.includes(kind) ? kind : "Custom", items, kind);
  }
  for (const p of x.custom || []) {
    add(p.id, "Custom", [{ text: p.body }], p.title, p.visible === false);
    d.sections[d.sections.length - 1].print = p.pdf !== false;
  }
  const order = settings.order || [];
  const rank = (s: Resume["sections"][number]) =>
    s.kind === "Summary"
      ? -1
      : order.includes(s.kind.toLowerCase())
        ? order.indexOf(s.kind.toLowerCase())
        : 99;
  d.sections.sort((a, b) => rank(a) - rank(b));
  return d;
}
