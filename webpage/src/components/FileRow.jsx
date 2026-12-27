import { extOf, fmt, isShared, kindOf } from "../utils/files";

export default function FileRow({
  file,
  index,
  trashed,
  onStar,
  onRename,
  onShare,
  onDownload,
  onTrash,
  onRestore,
  onDelete,
}) {
  const kind = kindOf(file);

  return (
    <li className="row" style={{ "--i": Math.min(index, 10) }}>
      {kind === "image" ? (
        <img className="thumb" src={file.url} alt="" loading="lazy" />
      ) : (
        <div className={`thumb page k-${kind}`}>{extOf(file.name)}</div>
      )}

      <div className="info">
        <div className="name" title={file.name}>
          {file.name}
        </div>
        <div className="muted small meta">
          <span>{fmt(file.size)}</span>
          <span>{new Date(file.createdAt).toLocaleDateString()}</span>
          {isShared(file) && <span className="tag">Link active</span>}
        </div>
      </div>

      <div className="actions">
        {trashed ? (
          <>
            <button className="btn" onClick={() => onRestore(file)}>
              Restore
            </button>
            <button className="btn danger" onClick={() => onDelete(file)}>
              Permanently delete
            </button>
          </>
        ) : (
          <>
            <button
              className={`btn star ${file.starred ? "on" : ""}`}
              onClick={() => onStar(file)}
              aria-pressed={file.starred}
              aria-label="Star"
              title="Star"
            >
              {file.starred ? "★" : "☆"}
            </button>
            <button
              className="btn"
              onClick={() => window.open(file.url, "_blank", "noopener")}
            >
              Preview
            </button>
            <button className="btn" onClick={() => onDownload(file)}>
              Download
            </button>
            <button className="btn" onClick={() => onShare(file)}>
              Share
            </button>
            <button className="btn" onClick={() => onRename(file)}>
              Rename
            </button>
            <button className="btn danger" onClick={() => onTrash(file)}>
              Delete
            </button>
          </>
        )}
      </div>
    </li>
  );
}
