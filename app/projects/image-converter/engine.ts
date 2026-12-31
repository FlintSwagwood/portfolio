export const formats = {
  webp: "image/webp",
  jpg: "image/jpeg",
  png: "image/png",
} as const;
export type Format = keyof typeof formats;
export type Source = { file: File; bitmap: ImageBitmap };

export function size(bytes: number) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1048576).toFixed(2) + " MB";
}

export function supported(format: Format) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  return canvas.toDataURL(formats[format]).startsWith("data:" + formats[format] + ";");
}

// Check the file signature too. Some file managers supply an empty MIME type.
export async function openImage(file: File): Promise<Source> {
  if (file.size > 25 * 1024 * 1024) throw new Error("Choose an image up to 25 MB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const at = (offset: number, count: number) =>
    String.fromCharCode(...bytes.subarray(offset, offset + count));
  const png = at(0, 8) === "\x89PNG\r\n\x1a\n";
  const webp = at(0, 4) === "RIFF" && at(8, 4) === "WEBP";
  const jpg = at(0, 3) === "\xff\xd8\xff";
  if (!png && !webp && !jpg) throw new Error("Choose a PNG, JPEG or WebP image.");
  const view = new DataView(bytes.buffer);
  // Reject animated files rather than quietly dropping the other frames.
  if (png || webp) {
    for (let pos = png ? 8 : 12; pos + 8 <= bytes.length;) {
      const type = at(pos + (png ? 4 : 0), 4);
      if (type === "acTL" || type === "ANIM" || type === "ANMF")
        throw new Error("Animated images aren't supported. Choose a still image.");
      if (type === "IDAT" || type === "VP8 " || type === "VP8L") break;
      const n = view.getUint32(pos + (png ? 0 : 4), webp);
      pos += png ? 12 + n : 8 + n + (n % 2);
    }
  }
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" })
    .catch(() => { throw new Error("Couldn't decode that image. Try another file."); });
  if (bitmap.width * bitmap.height > 24_000_000 || Math.max(bitmap.width, bitmap.height) > 8192) {
    bitmap.close();
    throw new Error("Use an image up to 24 megapixels and 8,192 pixels per side.");
  }
  return { file, bitmap };
}

function encode(canvas: HTMLCanvasElement, format: Format, quality: number): Promise<Blob> {
  const mime = formats[format];
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob && blob.type === mime) resolve(blob);
      else reject(new Error("This browser couldn't export " + format.toUpperCase() + ". Try PNG or a smaller size."));
    }, mime, format === "png" ? undefined : quality / 100);
  });
}

export async function convert(source: Source, format: Format, quality: number, width: number, matte: string) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = Math.max(1, Math.round(source.bitmap.height * width / source.bitmap.width));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable. Try another browser.");
  if (format === "jpg") {
    ctx.fillStyle = matte;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source.bitmap, 0, 0, canvas.width, canvas.height);
  try {
    return await encode(canvas, format, quality);
  } finally {
    canvas.width = canvas.height = 0;
  }
}

// Locally drawn demo file. No remote assets or network calls.
export async function sampleFile() {
  const canvas = document.createElement("canvas");
  canvas.width = 1600;
  canvas.height = 1000;
  const c = canvas.getContext("2d");
  if (!c) throw new Error("Canvas unavailable.");
  let seed = 912;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  }
  const sky = c.createLinearGradient(0, 0, 0, 680);
  sky.addColorStop(0, "#48297d");
  sky.addColorStop(.36, "#d7628c");
  sky.addColorStop(.74, "#ff995e");
  sky.addColorStop(1, "#ffdc94");
  c.fillStyle = sky;
  c.fillRect(0, 0, 1600, 1000);
  c.fillStyle = "#fff4b9";
  c.beginPath();
  c.arc(1010, 395, 142, 0, Math.PI * 2);
  c.fill();
  for (const [index, colour] of ["#bc536b", "#8c406a", "#572e62", "#29214c", "#141635"].entries()) {
    c.fillStyle = colour;
    c.beginPath();
    c.moveTo(0, 1000);
    let rough = 0;
    for (let x = 0; x <= 1600; x += 2) {
      rough = .95 * rough + (random() - .5) * 8;
      const y = 400 + 99 * index + Math.sin(x / 200 + index * 1.4) * 85 +
        Math.cos(x / 67 + index) * 30 + rough + 100 * Math.sin(x / 560);
      c.lineTo(x, y);
      if (index > 2 && random() < .24) {
        const h = (12 + random() * 52) * (index - 2);
        c.lineTo(x + h * .14, y - h);
        c.lineTo(x + h * .26, y + 5);
        c.lineTo(x, y);
      }
    }
    c.lineTo(1600, 1000);
    c.fill();
  }
  const pixels = c.getImageData(0, 0, 1600, 1000);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const noise = Math.round((random() - .5) * 14);
    for (let j = 0; j < 3; j++) pixels.data[i + j] += noise;
  }
  c.putImageData(pixels, 0, 0);
  return new File([await encode(canvas, "png", 100)], "twilight.png", { type: "image/png" });
}
