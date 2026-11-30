export interface ShareCardInput {
  displayName: string;
  username: string;
  body: string;
  founder?: boolean;
  blueTick?: boolean;
  avatarUrl?: string | null;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = next;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 12);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

export async function renderPostCard(input: ShareCardInput): Promise<Blob> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not draw the share image.");

  ctx.fillStyle = "#0b1220";
  ctx.fillRect(0, 0, width, height);
  round(ctx, 64, 80, width - 128, height - 280, 40);
  ctx.fillStyle = "#162033";
  ctx.fill();

  const avatar = input.avatarUrl ? await loadImage(input.avatarUrl) : null;
  ctx.save();
  ctx.beginPath();
  ctx.arc(168, 210, 48, 0, Math.PI * 2);
  ctx.fillStyle = "#4c1d95";
  ctx.fill();
  ctx.clip();
  if (avatar) ctx.drawImage(avatar, 120, 162, 96, 96);
  else {
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 36px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(input.displayName.slice(0, 1).toUpperCase(), 168, 224);
  }
  ctx.restore();

  ctx.textAlign = "left";
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 40px sans-serif";
  ctx.fillText(input.displayName, 240, 200);
  ctx.fillStyle = "#94a3b8";
  ctx.font = "500 30px sans-serif";
  ctx.fillText(`@${input.username}`, 240, 244);
  let badgeX = 240 + ctx.measureText(`@${input.username}`).width + 16;
  if (input.founder) {
    drawPill(ctx, badgeX, 214, "Founder", "#fbbf24", "#422006");
    badgeX += 150;
  }
  if (input.blueTick) drawPill(ctx, badgeX, 214, "Verified", "#38bdf8", "#082f49");

  ctx.fillStyle = "#e7eefc";
  ctx.font = "500 42px sans-serif";
  const lines = wrap(ctx, input.body || "Shared on Luckey", 860);
  lines.forEach((line, index) => ctx.fillText(line, 120, 380 + index * 58));

  ctx.fillStyle = "#0b1220";
  ctx.fillRect(0, height - 180, width, 180);
  const logo = await loadImage("/brand/luckey-wordmark.png");
  if (logo) {
    const logoHeight = 72;
    const logoWidth = (logo.width / logo.height) * logoHeight;
    ctx.drawImage(logo, (width - logoWidth) / 2, height - 126, logoWidth, logoHeight);
  } else {
    ctx.fillStyle = "#c4b5fd";
    ctx.font = "800 48px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Luckey", width / 2, height - 78);
  }

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not export the share image.");
  return blob;
}

function round(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPill(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, fill: string, ink: string) {
  ctx.font = "700 22px sans-serif";
  const width = ctx.measureText(label).width + 28;
  round(ctx, x, y, width, 36, 18);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.textAlign = "left";
  ctx.fillText(label, x + 14, y + 25);
}

export async function shareText(body: string, url: string): Promise<"shared" | "copied"> {
  const text = body.trim() ? `${body.trim()}\n\n${url}` : url;
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title: "Luckey", text, url });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "copied";
    }
  }
  await navigator.clipboard.writeText(text);
  return "copied";
}

export async function shareImageFile(blob: Blob, text: string): Promise<"shared" | "downloaded"> {
  const file = new File([blob], "luckey-post.png", { type: "image/png" });
  if (typeof navigator.canShare === "function" && navigator.canShare({ files: [file] }) && typeof navigator.share === "function") {
    try {
      await navigator.share({ files: [file], text, title: "Luckey" });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "downloaded";
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "luckey-post.png";
  link.click();
  URL.revokeObjectURL(url);
  return "downloaded";
}
