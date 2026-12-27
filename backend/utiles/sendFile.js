import { Readable } from "stream";
import { pipeline } from "stream/promises";

export default async function sendFile(res, file) {
  const upstream = await fetch(file.url);
  if (!upstream.ok) {
    console.error(
      "DOWNLOAD FAIL:",
      upstream.status,
      upstream.headers.get("x-cld-error"),
      file.url,
    );
    return res.status(502).json({ message: "Could not retrieve the file from Cloudinary" });
  }

  res.setHeader("Content-Type", file.mimeType);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
  );
  try {
    await pipeline(Readable.fromWeb(upstream.body), res);
  } catch (err) {
    console.error("STREAM ERROR:", err.message);
  }
}
