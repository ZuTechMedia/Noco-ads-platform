"use client";

import { useEffect, useRef, useState } from "react";

// Vercel rejects request bodies over 4.5 MB before the server action runs, and
// phone photos are often larger than that. Rendered inside a <form>, this
// shrinks the selected images in the browser before the form is submitted.
// 3000 px on the long side is still above 300 dpi for the largest print ad.
const MAX_TOTAL_BYTES = 3_800_000;
const MAX_EDGE = 3000;

async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || typeof createImageBitmap !== "function") return file;
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  // Keep transparency for PNG/WebP logos; photos become JPEG.
  const keepAlpha = file.type === "image/png" || file.type === "image/webp";
  const type = keepAlpha ? "image/webp" : "image/jpeg";
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, 0.9));
  if (!blob || blob.size >= file.size) return file;
  const extension = blob.type === "image/webp" ? "webp" : blob.type === "image/png" ? "png" : "jpg";
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + `.${extension}`, { type: blob.type });
}

export function ShrinkImages() {
  const marker = useRef<HTMLSpanElement>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const form = marker.current?.closest("form");
    if (!form) return;
    let passThrough = false;
    const fileInputs = () => Array.from(form.querySelectorAll<HTMLInputElement>('input[type="file"]'));
    const totalBytes = () => fileInputs().reduce((sum, input) => sum + Array.from(input.files ?? []).reduce((acc, file) => acc + file.size, 0), 0);

    const onSubmit = async (event: SubmitEvent) => {
      if (passThrough) {
        passThrough = false;
        return;
      }
      if (totalBytes() <= MAX_TOTAL_BYTES) return;
      // Hold the submit (stop it reaching React) while the images shrink.
      event.preventDefault();
      event.stopPropagation();
      setMessage("Preparing your images…");
      try {
        for (const input of fileInputs()) {
          if (!input.files?.length) continue;
          const transfer = new DataTransfer();
          for (const file of Array.from(input.files)) transfer.items.add(await shrink(file));
          input.files = transfer.files;
        }
      } catch {
        /* fall through with the original files */
      }
      if (totalBytes() > MAX_TOTAL_BYTES) {
        setMessage("These images are too large to upload together. Choose fewer or smaller images (under 4 MB in total).");
        return;
      }
      setMessage("");
      passThrough = true;
      form.requestSubmit((event.submitter as HTMLElement | null) ?? undefined);
    };

    form.addEventListener("submit", onSubmit);
    return () => form.removeEventListener("submit", onSubmit);
  }, []);

  return (
    <span ref={marker} role="status" className="text-sm text-muted">
      {message}
    </span>
  );
}
