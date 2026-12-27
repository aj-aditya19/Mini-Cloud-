export const fmt = (b) =>
  b < 1024
    ? `${b} B`
    : b < 1048576
      ? `${(b / 1024).toFixed(1)} KB`
      : `${(b / 1048576).toFixed(2)} MB`;

export const KINDS = {
  image: "Photos",
  video: "Video / audio",
  doc: "Documents",
  other: "Other",
};

export const kindOf = ({ mimeType = "", name = "" }) => {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/") || mimeType.startsWith("audio/"))
    return "video";
  if (
    mimeType.startsWith("text/") ||
    /\.(pdf|docx?|xlsx?|pptx?|txt|md|csv)$/i.test(name)
  )
    return "doc";
  return "other";
};

export const extOf = (name) =>
  name.includes(".") ? name.split(".").pop().slice(0, 4) : "file";

export const isShared = (f) =>
  !!f.shareToken && new Date(f.shareExpiresAt) > new Date();

export const shareUrl = (f) =>
  `${window.location.origin}/api/share/${f.shareToken}`;
