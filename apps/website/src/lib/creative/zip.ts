import { ZipArchive } from "archiver";
import { PassThrough } from "stream";

export async function buildZip(files: { name: string; data: Buffer | string }[]) {
  const archive = new ZipArchive({ zlib: { level: 9 } });
  const stream = new PassThrough();
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    stream.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
    archive.on("error", reject);
  });
  archive.pipe(stream);
  for (const file of files) archive.append(file.data, { name: file.name });
  await archive.finalize();
  return done;
}
