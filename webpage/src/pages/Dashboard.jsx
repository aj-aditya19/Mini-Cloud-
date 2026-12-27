import { useCallback, useEffect, useState } from "react";
import { useDropzone } from "react-dropzone";
import api from "../api";
import { useAuth } from "../context/AuthContext";
import Dialog from "../components/Dialog";
import FileRow from "../components/FileRow";
import { KINDS, fmt, isShared, kindOf, shareUrl } from "../utils/files";

const SORTS = {
  new: ["Newest first", (a, b) => new Date(b.createdAt) - new Date(a.createdAt)],
  name: ["Name A-Z", (a, b) => a.name.localeCompare(b.name)],
  size: ["Largest first", (a, b) => b.size - a.size],
};

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [files, setFiles] = useState([]);
  const [used, setUsed] = useState(0);
  const [quota, setQuota] = useState(10 * 1024 * 1024);
  const [progress, setProgress] = useState(null);
  const [msg, setMsg] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("new");
  const [dialog, setDialog] = useState(null);

  const fail = (err, text) =>
    setMsg({ type: "error", text: err.response?.data?.message || text });
  const ok = (text) => setMsg({ type: "ok", text });
  const replace = (file) =>
    setFiles((list) => list.map((x) => (x._id === file._id ? file : x)));
  const close = () => setDialog(null);

  const load = useCallback(async () => {
    const { data } = await api.get("/files");
    setFiles(data.files);
    setUsed(data.used);
    setQuota(data.quota);
    setLoaded(true);
  }, []);

  useEffect(() => {
    load().catch(() =>
      setMsg({
        type: "error",
        text: "Could not load files. Please refresh the page.",
      }),
    );
  }, [load]);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(
      () => setMsg(null),
      msg.type === "error" ? 7000 : 3500,
    );
    return () => clearTimeout(t);
  }, [msg]);

  const onDrop = useCallback(async (accepted) => {
    setMsg(null);
    const failed = [];
    let done = 0;
    for (const file of accepted) {
      const fd = new FormData();
      fd.append("file", file);
      try {
        setProgress({ name: file.name, pct: 0 });
        const { data } = await api.post("/files/upload", fd, {
          onUploadProgress: (e) =>
            setProgress({
              name: file.name,
              pct: Math.round((e.loaded * 100) / (e.total || file.size)),
            }),
        });
        setFiles((f) => [data.file, ...f]);
        setUsed(data.used);
        done++;
      } catch (err) {
        failed.push(
          `${file.name}: ${err.response?.data?.message || "Upload failed"}`,
        );
      }
    }
    setProgress(null);
    if (failed.length) setMsg({ type: "error", text: failed.join(" | ") });
    else if (done)
      setMsg({
        type: "ok",
        text:
          done === 1 ? "File uploaded" : `${done} files uploaded`,
      });
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    disabled: !!progress,
  });

  const download = async (f) => {
    try {
      const res = await api.get(`/files/${f._id}/download`, {
        responseType: "blob",
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = f.name;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      fail(err, "Download failed");
    }
  };

  const update = async (request, success) => {
    try {
      const { data } = await request();
      replace(data.file);
      if (success) ok(success);
      return data.file;
    } catch (err) {
      fail(err, "Action failed. Please try again.");
    }
  };

  const star = (f) =>
    update(() => api.patch(`/files/${f._id}`, { starred: !f.starred }));
  const trash = (f) =>
    update(() => api.delete(`/files/${f._id}`), "Moved to trash");
  const restore = (f) =>
    update(() => api.post(`/files/${f._id}/restore`), "File restored");

  const rename = async (e) => {
    e.preventDefault();
    const name = new FormData(e.target).get("name");
    if (
      await update(
        () => api.patch(`/files/${dialog.file._id}`, { name }),
        "File renamed",
      )
    )
      close();
  };

  const createLink = async (days) => {
    const file = await update(() =>
      api.post(`/files/${dialog.file._id}/share`, { days }),
    );
    if (file) setDialog({ type: "share", file });
  };

  const stopLink = async () => {
    if (
      await update(
        () => api.delete(`/files/${dialog.file._id}/share`),
        "Share link turned off",
      )
    )
      close();
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl(dialog.file));
      ok("Share link copied");
      close();
    } catch {
      fail({}, "Could not copy the link. Select the link and copy it manually.");
    }
  };

  const confirmDelete = async () => {
    const { file } = dialog;
    close();
    try {
      const { data } = await api.delete(
        file ? `/files/${file._id}/permanent` : "/files/trash",
      );
      setFiles((list) =>
        list.filter((x) => (file ? x._id !== file._id : !x.deletedAt)),
      );
      setUsed(data.used);
      ok(data.message);
    } catch (err) {
      fail(err, "Delete failed");
      load().catch(() => {});
    }
  };

  const active = files.filter((f) => !f.deletedAt);
  const trashed = files.filter((f) => f.deletedAt);
  const tabs = [
    ["all", "My files", active],
    ["starred", "Starred", active.filter((f) => f.starred)],
    ["trash", "Trash", trashed],
  ];
  const source = tabs.find(([id]) => id === tab)[2];
  const shown = source
    .filter((f) => f.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort(SORTS[sort][1]);

  const parts = [
    ...Object.entries(KINDS).map(([k, label]) => [
      k,
      label,
      active.filter((f) => kindOf(f) === k).reduce((sum, f) => sum + f.size, 0),
    ]),
    ["trash", "Trash", trashed.reduce((sum, f) => sum + f.size, 0)],
  ].filter(([, , size]) => size > 0);
  const pct = Math.min(100, (used / quota) * 100);

  const empty = query
    ? "No file matches this name."
    : {
        all: "No files yet. Upload your first file using the area above.",
        starred: "Click ☆ on a file to add it here.",
        trash: "Trash is empty.",
      }[tab];

  return (
    <div className="shell">
      <header className="top">
        <strong className="brand">
          <span className="logo" aria-hidden="true" />
          Mini Cloud
        </strong>
        <div className="who">
          <span className="avatar" aria-hidden="true">
            {user.name.charAt(0).toUpperCase()}
          </span>
          <span className="who-name">{user.name}</span>
          <button className="btn" onClick={logout}>
            Logout
          </button>
        </div>
      </header>

      <main className="wrap">
        <section className="folder">
          <div className="meter-head">
            <h1>
              {fmt(used)} <span>/ {fmt(quota)} used</span>
            </h1>
            <span className={pct > 90 ? "full" : "muted"}>
              {fmt(Math.max(quota - used, 0))} available
            </span>
          </div>
          <div
            className="bar stack"
            role="img"
            aria-label={`Storage ${Math.round(pct)}% full`}
          >
            {parts.map(([k, label, size]) => (
              <div
                key={k}
                className={`seg k-${k}`}
                style={{ width: `${(size / quota) * 100}%` }}
                title={`${label}: ${fmt(size)}`}
              />
            ))}
          </div>
          <ul className="legend small">
            {parts.map(([k, label, size]) => (
              <li key={k}>
                <i className={`k-${k}`} />
                {label} <span className="muted">{fmt(size)}</span>
              </li>
            ))}
          </ul>
        </section>

        <div
          {...getRootProps({
            className: `drop ${isDragActive ? "active" : ""}`,
          })}
        >
          <input {...getInputProps()} />
          <div className="papers" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          {progress ? (
            <div className="prog" role="status">
              <span>
                {progress.name} - {progress.pct}%
              </span>
              <div className="bar thin">
                <div className="fill" style={{ width: `${progress.pct}%` }} />
              </div>
            </div>
          ) : (
            <p>
              {isDragActive
                ? "Drop files to upload"
                : "Drag a file here or click to choose"}
            </p>
          )}
        </div>

        <div className="toolbar">
          <nav className="tabs">
            {tabs.map(([id, label, list]) => (
              <button
                key={id}
                className={tab === id ? "on" : ""}
                aria-pressed={tab === id}
                onClick={() => setTab(id)}
              >
                {label} <span>{list.length}</span>
              </button>
            ))}
          </nav>
          <input
            className="field search"
            type="search"
            placeholder="Search files"
            aria-label="Search files"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select
            className="field"
            aria-label="Sort"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            {Object.entries(SORTS).map(([k, [label]]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </div>

        {tab === "trash" && trashed.length > 0 && (
          <div className="trash-note">
            <span className="muted small">
              Files in trash still use storage.
            </span>
            <button
              className="btn danger"
              onClick={() => setDialog({ type: "delete" })}
            >
              Empty trash
            </button>
          </div>
        )}

        {!loaded && !msg && <div className="skeleton" aria-label="Loading" />}
        {loaded && shown.length === 0 && <p className="muted empty">{empty}</p>}

        <ul className="list" key={tab}>
          {shown.map((f, i) => (
            <FileRow
              key={f._id}
              file={f}
              index={i}
              trashed={tab === "trash"}
              onStar={star}
              onRename={(file) => setDialog({ type: "rename", file })}
              onShare={(file) => setDialog({ type: "share", file })}
              onDownload={download}
              onTrash={trash}
              onRestore={restore}
              onDelete={(file) => setDialog({ type: "delete", file })}
            />
          ))}
        </ul>
      </main>

      {msg && (
        <div className={`toast alert ${msg.type}`} role="status">
          {msg.text}
        </div>
      )}

      {dialog?.type === "rename" && (
        <Dialog title="Rename file" onClose={close}>
          <form onSubmit={rename}>
            <input
              className="field"
              name="name"
              defaultValue={dialog.file.name}
              maxLength={200}
              required
              autoFocus
            />
            <div className="dialog-actions">
              <button type="button" className="btn" onClick={close}>
                Cancel
              </button>
              <button className="btn primary">Save</button>
            </div>
          </form>
        </Dialog>
      )}

      {dialog?.type === "share" && (
        <Dialog title="Share file" onClose={close}>
          {isShared(dialog.file) ? (
            <>
              <p className="small muted">
                Anyone with this link can download the file. It expires on{" "}
                {new Date(dialog.file.shareExpiresAt).toLocaleDateString()}.
              </p>
              <input
                className="field"
                readOnly
                value={shareUrl(dialog.file)}
                onFocus={(e) => e.target.select()}
                aria-label="Share link"
              />
              <div className="dialog-actions">
                <button className="btn danger" onClick={stopLink}>
                  Turn off link
                </button>
                <button className="btn" onClick={close}>
                  Close
                </button>
                <button className="btn primary" onClick={copyLink}>
                  Copy link
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="small muted">
                Choose how many days this link should remain active. Anyone with
                the link can download the file.
              </p>
              <div className="dialog-actions">
                <button className="btn" onClick={close}>
                  Cancel
                </button>
                {[1, 7, 30].map((d) => (
                  <button
                    key={d}
                    className="btn primary"
                    onClick={() => createLink(d)}
                  >
                    {d} days
                  </button>
                ))}
              </div>
            </>
          )}
        </Dialog>
      )}

      {dialog?.type === "delete" && (
        <Dialog title="Permanently delete?" onClose={close}>
          <p className="small">
            {dialog.file
              ? `"${dialog.file.name}"`
              : `${trashed.length} trashed files`}{" "}
            will be permanently deleted and cannot be recovered.
          </p>
          <div className="dialog-actions">
            <button className="btn" onClick={close}>
              Cancel
            </button>
            <button className="btn danger" onClick={confirmDelete}>
              Delete
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
