import { Resume, contacts } from "./model";
export function download(name: string, blob: Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function lines(d: Resume, base: string) {
  const rows = [d.name, d.title, ...contacts.map((k) => d[k])];
  d.sections.forEach((s, n) => {
    if (!s.items.length || s.print === false) return;
    rows.push((s.kind === "Custom" ? s.title : s.kind).toUpperCase());
    s.items.forEach((i, j) => {
      rows.push(
        i.title,
        i.role,
        i.date,
        i.text,
        i.tools,
        i.results,
        i.link,
        i.video,
      );
      if (
        base &&
        d.details &&
        (["Experience", "Projects", "Certifications"].includes(s.kind) ||
          i.files.length ||
          i.results ||
          i.tools ||
          i.link ||
          i.video)
      )
        rows.push(base + "#work-" + n + "-" + j);
    });
  });
  return rows.filter(Boolean);
}
export async function exportFile(
  mode: string,
  d: Resume,
  base: string,
  letter: boolean,
) {
  const rows = lines(d, base);
  if (mode === "ATS PDF") {
    const { jsPDF } = await import("jspdf");
    const pdf = new jsPDF({ format: letter ? "letter" : "a4", unit: "pt" });
    let y = 52;
    for (const row of rows) {
      const heading = row === d.name || /^[A-Z ]+$/.test(row);
      pdf
        .setFont("helvetica", heading ? "bold" : "normal")
        .setFontSize(row === d.name ? 19 : 11);
      for (const line of pdf.splitTextToSize(row, 500)) {
        if (y > pdf.internal.pageSize.height - 52) {
          pdf.addPage();
          y = 52;
        }
        if (/^https?:/.test(row)) pdf.textWithLink(line, 48, y, { url: row });
        else pdf.text(line, 48, y);
        y += 17;
      }
      y += 4;
    }
    pdf.save("resume.pdf");
  } else if (mode === "DOCX") {
    const { Document, Paragraph, Packer, TextRun, ExternalHyperlink } =
      await import("docx");
    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              size: letter
                ? { width: 12240, height: 15840 }
                : { width: 11906, height: 16838 },
            },
          },
          children: rows.flatMap((row) =>
            row
              .split("\n")
              .map(
                (text) =>
                  new Paragraph({
                    spacing: { after: 100 },
                    children: [
                      /^https?:/.test(row)
                        ? new ExternalHyperlink({
                            children: [
                              new TextRun({ text, style: "Hyperlink" }),
                            ],
                            link: row,
                          })
                        : new TextRun({
                            text,
                            bold: row === d.name || /^[A-Z ]+$/.test(row),
                          }),
                    ],
                  }),
              ),
          ),
        },
      ],
    });
    download("resume.docx", await Packer.toBlob(doc));
  } else {
    const { zipSync, strToU8 } = await import("fflate");
    const node = document
      .querySelector("article.paper")!
      .cloneNode(true) as HTMLElement;
    node.querySelectorAll("canvas,.printlink").forEach((e) => e.remove());
    const files: Record<string, Uint8Array> = {};
    for (const a of node.querySelectorAll<HTMLAnchorElement | HTMLImageElement>(
      "a,img",
    )) {
      const url = a.getAttribute("src") || a.getAttribute("href");
      if (!url?.startsWith("/api/studio")) continue;
      const res = await fetch(url);
      if (!res.ok) throw Error("Missing attachment");
      const ext = res.headers.get("content-type")!.split("/")[1];
      const path =
        new URL(url, location.href).searchParams.get("file") + "." + ext;
      files[path] = new Uint8Array(await res.arrayBuffer());
      if (a instanceof HTMLImageElement) {
        if (ext === "pdf") a.remove();
        else a.src = path;
      } else a.href = path;
    }
    const css = Array.from(document.styleSheets)
      .flatMap((s) => Array.from(s.cssRules).map((r) => r.cssText))
      .join("\n");
    files["index.html"] = strToU8(
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Portfolio</title><style>' +
        css +
        "</style><main>" +
        node.outerHTML +
        "</main></html>",
    );
    download("website.zip", new Blob([new Uint8Array(zipSync(files))]));
  }
}
export async function privateBackup(d: Resume) {
  const { attachments } = await import("./model");
  const media: Record<string, string> = {};
  for (const id of new Set(attachments(d))) {
    const res = await fetch("/api/studio?file=" + id);
    if (!res.ok) throw Error("Cannot back up missing file");
    const blob = await res.blob();
    media[id] = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(Error("Reading attachment failed"));
      reader.readAsDataURL(blob);
    });
  }
  download(
    "private.json",
    new Blob([JSON.stringify({ resume: d, media })], {
      type: "application/json",
    }),
  );
}
