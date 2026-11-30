import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-static";

export function generateStaticParams() {
  return [{ size: "180" }, { size: "192" }, { size: "512" }];
}

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size: raw } = await params;
  const size = ["180", "192", "512"].includes(raw) ? raw : "192";
  const file = await readFile(path.join(process.cwd(), "public", "icons", `icon-${size}.png`));
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
