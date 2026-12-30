import { ImageResponse } from "next/og";
import { shared } from "../../../server";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const p = shared((await params).slug);
  if (!p) return new Response(null, { status: 404 });
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        padding: 80,
        width: "100%",
        height: "100%",
        background: "#151b26",
        color: "white",
        fontSize: 80,
        borderTop: "36px solid " + p.data.accent,
      }}
    >
      {p.data.name}
      <span style={{ fontSize: 44 }}>{p.data.title}</span>
    </div>,
    { headers: { "Cache-Control": "no-store" } },
  );
}
