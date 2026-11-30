import { useEffect, useState } from "react";
import { documentFileError } from "../../../shared/api/legalCaseModel";
import { useLegalFinance } from "../context/LegalFinanceContext";
import { availableUploadOptions } from "../utils/checklistMap";
import { ModalFrame } from "./ModalHost";
import StatusBadge from "./StatusBadge";
import useDocActions from "../hooks/useDocActions";

function useDocumentUrl(caseId, doc) {
  const { loadDocumentFile } = useLegalFinance();
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!doc?.id) return undefined;
    let active = true;
    let objectUrl = "";
    setUrl("");
    setError("");
    loadDocumentFile(caseId, doc.id).then((file) => {
      if (!active) return;
      if (!file?.blob) {
        setError("The document could not be opened.");
        return;
      }
      objectUrl = URL.createObjectURL(file.blob);
      setUrl(objectUrl);
    });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [caseId, doc?.id, loadDocumentFile]);

  return { url, error };
}

function DocumentFrame({ caseId, doc }) {
  const { url, error } = useDocumentUrl(caseId, doc);
  if (error) return <p className="err">{error}</p>;
  if (!url) return <p className="mu">Loading document…</p>;
  return (
    <iframe
      title={doc.n}
      src={url}
      style={{ width: "100%", height: "100%", minHeight: 250, border: "1px solid var(--bd)", background: "#fff" }}
    />
  );
}

export function DocPreviewModal({ caseId, index }) {
  const { cases, closeModal, openModal, setDocStatus } = useLegalFinance();
  const { downloadDoc } = useDocActions();
  const c = cases.find((item) => item.id === caseId);
  const d = c && c.docs[index];
  if (!d) return null;
  return (
    <>
      <h2>{d.n}</h2>
      <div className="g h2c">
        <DocumentFrame caseId={caseId} doc={d} />
        <div>
          <p>{d.t}<br />Uploaded by {d.by}<br /><StatusBadge status={d.s} /></p>
        </div>
      </div>
      <div className="row" style={{ justifyContent: "flex-end", marginTop: 12 }}>
        <button className="btn" type="button" onClick={() => openModal(<DocFullModal caseId={caseId} index={index} />, { wide: true })}>View full document</button>
        <button className="btn" type="button" onClick={() => downloadDoc(d, c)}>Download</button>
        <button className="btn" type="button" onClick={() => { closeModal(); setDocStatus(caseId, index, "Changes Requested"); }}>Request changes</button>
        <button className="btn p" type="button" onClick={() => { closeModal(); setDocStatus(caseId, index, "Verified"); }}>Verify</button>
      </div>
    </>
  );
}

export function DocFullModal({ caseId, index }) {
  const { cases, closeModal, openModal } = useLegalFinance();
  const { downloadDoc } = useDocActions();
  const c = cases.find((item) => item.id === caseId);
  const d = c && c.docs[index];
  if (!d) return null;
  return (
    <>
      <div className="hh" style={{ marginBottom: 10, paddingBottom: 10 }}>
        <div className="hi" style={{ width: 40, height: 40, fontSize: 20 }}>📄</div>
        <div style={{ flex: 1 }}>
          <h2 style={{ margin: 0 }}>{d.n}</h2>
          <span className="mu">{d.t} · {d.by}</span>
        </div>
        <StatusBadge status={d.s} />
      </div>
      <div style={{ height: "68vh" }}>
        <DocumentFrame caseId={caseId} doc={d} />
      </div>
      <div className="row" style={{ justifyContent: "flex-end", margin: "12px 0 0" }}>
        <button className="btn" type="button" onClick={() => openModal(<DocPreviewModal caseId={caseId} index={index} />)}>← Back to preview</button>
        <button className="btn" type="button" onClick={() => downloadDoc(d, c)}>Download</button>
        <button className="btn p" type="button" onClick={closeModal}>Close</button>
      </div>
    </>
  );
}

function formatBytes(size) {
  if (!size) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function UploadDocModal({ caseId }) {
  const { cases, addDocument, closeModal, toast } = useLegalFinance();
  const current = cases.find((item) => item.id === caseId);
  const options = availableUploadOptions(current);
  const optionKey = options.map((item) => item.value).join("\n");
  const [category, setCategory] = useState(options[0]?.value || "");
  const [file, setFile] = useState(null);
  const [fileKey, setFileKey] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const values = optionKey ? optionKey.split("\n") : [];
    setCategory((current) => (values.includes(current) ? current : (values[0] || "")));
  }, [optionKey]);

  const upload = async () => {
    const problem = documentFileError(file);
    if (problem) {
      toast(problem, true);
      return;
    }
    if (!options.some((item) => item.value === category)) {
      toast(options.length ? "Choose a checklist category that has no file yet." : "Every checklist item already has a file.", true);
      return;
    }
    setBusy(true);
    const saved = await addDocument(caseId, { category, file });
    setBusy(false);
    if (saved) closeModal();
  };

  return (
    <ModalFrame
      title="Upload document"
      actions={<button className="btn p" type="button" disabled={busy || !options.length} onClick={upload}>{busy ? "Uploading…" : "Upload"}</button>}
    >
      <label className="lf-upload-label" htmlFor="lf-upload-category">Category</label>
      {options.length ? (
        <select
          id="lf-upload-category"
          className="lf-upload-select"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          {options.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
        </select>
      ) : (
        <p className="mu">Every checklist item already has a file.</p>
      )}
      <label className="lf-upload-label" htmlFor="lf-upload-file">File</label>
      <div className={`lf-upload-file${file ? " has-file" : ""}`}>
        <div className="lf-upload-file-meta">
          <strong title={file?.name || ""}>{file ? file.name : "No file chosen"}</strong>
          <span>{file ? formatBytes(file.size) : "PDF, JPG, PNG, or WEBP · max 5 MB"}</span>
        </div>
        <input
          id="lf-upload-file"
          key={fileKey}
          className="lf-upload-input"
          type="file"
          accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
          onChange={(event) => setFile(event.target.files?.[0] || null)}
        />
        <label className="lf-upload-choose" htmlFor="lf-upload-file">{file ? "Replace" : "Choose file"}</label>
        {file ? (
          <button
            className="lf-upload-clear"
            type="button"
            onClick={() => {
              setFile(null);
              setFileKey((value) => value + 1);
            }}
          >
            Remove
          </button>
        ) : null}
      </div>
    </ModalFrame>
  );
}
