import { useEffect, useMemo, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import BrandLogo from "@/shared/components/common/BrandLogo";
import { APP_NAME } from "@/shared/constants";
import {
  loadPublicDocumentUpload,
  publicUploadErrorMessage,
  publicUploadFileError,
  submitPublicDocuments,
} from "../api/publicDocumentUploadApi";
import { UPLOAD_RULES, formatRequestDate, previewUploadView } from "../../legalFinance/utils/documentRequest";
import { uploadCategoryLabel } from "../../legalFinance/utils/checklistMap";
import "@/shared/styles/publicDocumentUpload.css";
import { formatPersonName } from "@/shared/utils/formatPersonName";

function formatBytes(size) {
  if (!size) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function selectedEntries(categories, files) {
  return categories
    .filter((item) => item.outstanding && files[item.itemId])
    .map((item) => ({ itemId: item.itemId, category: item.category, file: files[item.itemId] }));
}

function isImageFile(file) {
  const type = String(file?.type || "");
  const name = String(file?.name || "").toLowerCase();
  return type.startsWith("image/") || /\.(jpe?g|png|webp)$/.test(name);
}

function LocalFilePreview({ file, onClose }) {
  const [url, setUrl] = useState("");
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);

  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="public-doc-preview" role="dialog" aria-modal="true" aria-label={file.name}>
      <button className="public-doc-preview-backdrop" type="button" aria-label="Close preview" onClick={onClose} />
      <div className="public-doc-preview-card">
        <header className="public-doc-preview-head">
          <strong title={file.name}>{file.name}</strong>
          <button className="public-doc-secondary" type="button" onClick={onClose}>Close</button>
        </header>
        {url && isImageFile(file) ? (
          <img key={url} className="public-doc-preview-image" src={url} alt={file.name} />
        ) : null}
        {url && !isImageFile(file) ? (
          <iframe key={url} className="public-doc-preview-frame" title={file.name} src={url} />
        ) : null}
      </div>
    </div>
  );
}

function acceptAttribute(item) {
  const extensions = item?.allowedExtensions?.length
    ? item.allowedExtensions
    : [".pdf", ".jpg", ".jpeg", ".png", ".webp"];
  return extensions.join(",");
}

export default function PublicDocumentUpload() {
  const { token: pathToken = "" } = useParams();
  const [searchParams] = useSearchParams();
  const queryToken = String(searchParams.get("token") || "").trim();
  const token = queryToken || String(pathToken || "").trim();
  const preview = searchParams.get("preview") === "1" || token === "preview";
  const previewKey = searchParams.toString();
  const [view, setView] = useState(null);
  const [phase, setPhase] = useState("loading");
  const [error, setError] = useState("");
  const [files, setFiles] = useState({});
  const [formatHints, setFormatHints] = useState({});
  const [fileKeys, setFileKeys] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [progress, setProgress] = useState(null);
  const [outstanding, setOutstanding] = useState([]);
  const [previewFile, setPreviewFile] = useState(null);
  const sending = useRef(false);

  useEffect(() => {
    let active = true;
    if (preview) {
      setView(previewUploadView(new URLSearchParams(previewKey)));
      setPhase("form");
      setError("");
      return undefined;
    }
    if (!token) {
      setError("This upload link is invalid or missing a token.");
      setPhase("error");
      return undefined;
    }
    setPhase("loading");
    setError("");
    setView(null);
    loadPublicDocumentUpload(token)
      .then((next) => {
        if (!active) return;
        setView(next);
        setPhase("form");
      })
      .catch((reason) => {
        if (!active) return;
        setError(publicUploadErrorMessage(reason));
        setPhase("error");
      });
    return () => {
      active = false;
    };
  }, [preview, previewKey, token]);

  const outstandingCategories = useMemo(
    () => (view?.categories || []).filter((item) => item.outstanding),
    [view],
  );
  const orderedCategories = useMemo(
    () => [...(view?.categories || [])].sort((a, b) => Number(b.requirement === "Mandatory") - Number(a.requirement === "Mandatory")),
    [view],
  );

  const setFile = (item, file) => {
    const key = item.itemId;
    setFiles((current) => {
      if (!file) {
        const next = { ...current };
        delete next[key];
        return next;
      }
      return { ...current, [key]: file };
    });
    const name = String(file?.name || "").toLowerCase();
    const hasUnsupportedFormat = Boolean(file)
      && !(item.allowedExtensions || []).some((extension) => name.endsWith(extension));
    setFormatHints((current) => ({ ...current, [key]: hasUnsupportedFormat }));
    if (!file) setFileKeys((current) => ({ ...current, [key]: (current[key] || 0) + 1 }));
    setFieldErrors((current) => {
      if (!file) {
        if (!current[key]) return current;
        const next = { ...current };
        delete next[key];
        return next;
      }
      const problem = publicUploadFileError(file, item);
      if (problem) return { ...current, [key]: problem };
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  };

  const review = () => {
    const problems = {};
    outstandingCategories.forEach((item) => {
      const file = files[item.itemId];
      if (!file) {
        if (item.requirement === "Mandatory") problems[item.itemId] = "This document is required.";
        return;
      }
      const problem = publicUploadFileError(file, item);
      if (problem) problems[item.itemId] = problem;
    });
    const entries = selectedEntries(outstandingCategories, files);
    if (!entries.length && !Object.keys(problems).length) {
      setFieldErrors({});
      setError("Choose at least one document to submit.");
      return;
    }
    setFieldErrors(problems);
    setError(Object.keys(problems).length ? "Check the files below before submitting." : "");
    if (!Object.keys(problems).length) setPhase("confirm");
  };

  const submit = async () => {
    if (sending.current || phase === "uploading") return;
    sending.current = true;
    const entries = selectedEntries(outstandingCategories, files);
    if (!entries.length) {
      sending.current = false;
      setError("Choose at least one document to submit.");
      setPhase("form");
      return;
    }
    if (preview) {
      const left = outstandingCategories
        .filter((item) => !files[item.itemId])
        .map((item) => item.category);
      setOutstanding(left);
      setPhase("done");
      sending.current = false;
      return;
    }
    setPhase("uploading");
    setProgress(0);
    setError("");
    try {
      const result = await submitPublicDocuments(token, entries, setProgress);
      const leftOptional = outstandingCategories
        .filter((item) => item.requirement === "Optional" && !files[item.itemId])
        .map((item) => item.category);
      setOutstanding(result.outstanding?.length ? result.outstanding : leftOptional);
      setProgress(100);
      setPhase("done");
    } catch (reason) {
      setError(publicUploadErrorMessage(reason));
      setProgress(null);
      setPhase("confirm");
    } finally {
      sending.current = false;
    }
  };

  return (
    <main className="public-doc-upload">
      {preview ? (
        <p className="public-doc-note" role="status">Reference preview. This page does not email the hospital or save files.</p>
      ) : null}
      <header className="public-doc-head">
        <BrandLogo size={40} />
        <div>
          <p className="public-doc-brand">{APP_NAME}</p>
          <h1>Submit Your Hospital Documents</h1>
        </div>
      </header>

      {phase === "loading" ? <p className="public-doc-note" role="status">Loading the document request…</p> : null}

      {phase === "error" ? (
        <section className="public-doc-card" role="alert">
          <h2>This link cannot be used</h2>
          <p>{error}</p>
        </section>
      ) : null}

      {view && phase !== "error" && phase !== "done" ? (
        <section className="public-doc-card">
          <h2>Hospital information</h2>
          <dl className="public-doc-facts">
            <div><dt>Hospital name</dt><dd>{view.hospitalName || "—"}</dd></div>
            {formatPersonName(view.contactPerson) ? <div><dt>Contact person</dt><dd>{formatPersonName(view.contactPerson)}</dd></div> : null}
            {view.recipientEmail ? <div><dt>Email</dt><dd>{view.recipientEmail}</dd></div> : null}
            <div><dt>Expires</dt><dd>{formatRequestDate(view.expiresAt || view.requestedAt)}</dd></div>
          </dl>
        </section>
      ) : null}

      {view && (phase === "form" || phase === "confirm" || phase === "uploading") ? (
        <section className="public-doc-card">
          <h2>{phase === "confirm" || phase === "uploading" ? "Confirm submission" : "Requested documents"}</h2>
          {phase === "form" ? (
            <>
              {!outstandingCategories.length ? <p className="public-doc-note">No documents are waiting on this link.</p> : null}
              <div className="public-doc-cats">
                {orderedCategories.map((item) => {
                  const inputId = `public-doc-${item.itemId}`;
                  const file = files[item.itemId];
                  return (
                    <article key={item.itemId} className="public-doc-cat">
                      <div className="public-doc-category-icon" aria-hidden="true">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M7 3.75h7l4.25 4.3v12.2H7a2 2 0 0 1-2-2v-12.5a2 2 0 0 1 2-2Z" />
                          <path d="M14 3.75v4.5h4.25M9 12h7M9 15.5h7" />
                        </svg>
                      </div>
                      <div className="public-doc-category-info">
                        <div className="public-doc-cat-title">
                          <h3>{uploadCategoryLabel(item.category)}</h3>
                          {item.requirement !== "Optional" ? <span>{item.requirement}</span> : null}
                        </div>
                        <p>{item.explanation}</p>
                      </div>
                      <div className={`public-doc-upload-zone${file ? " has-file" : ""}${!item.outstanding ? " is-complete" : ""}`}>
                        {item.outstanding ? (
                          <>
                            {file ? (
                              <div className="public-doc-uploaded-state">
                                <span className="public-doc-uploaded-mark" aria-hidden="true">✓</span>
                                <div className="public-doc-copy">
                                  <strong>Document uploaded</strong>
                                  <span className="public-doc-file-line">
                                    <span className="public-doc-file-name" title={file.name}>{file.name}</span>
                                    <span className="public-doc-file-size">{formatBytes(file.size)}</span>
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="public-doc-empty-state">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <path d="M12 16V4m0 0L8 8m4-4 4 4M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" />
                                </svg>
                                <div className="public-doc-copy">
                                  <strong>{item.existingFile ? "A document is already on file" : "No document uploaded yet"}</strong>
                                  <span>PDF, JPG, PNG or WEBP · max {item.maxSize || "5 MB"}</span>
                                </div>
                              </div>
                            )}
                          <div className="public-doc-picker">
                            <input
                              className="public-doc-picker-input"
                              id={inputId}
                              key={fileKeys[item.itemId] || 0}
                              type="file"
                              accept={acceptAttribute(item)}
                              onChange={(event) => {
                                const next = event.target.files?.[0];
                                if (next) setFile(item, next);
                              }}
                            />
                            {file ? (
                              <button className="public-doc-view" type="button" onClick={() => setPreviewFile(file)}>
                                View
                              </button>
                            ) : null}
                            <label className="public-doc-picker-button" htmlFor={inputId}>
                              <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M10 13V3m0 0L6.5 6.5M10 3l3.5 3.5M4 12.5v3A1.5 1.5 0 0 0 5.5 17h9a1.5 1.5 0 0 0 1.5-1.5v-3" />
                              </svg>
                              {file ? "Replace file" : "Upload file"}
                            </label>
                            {file ? (
                              <button
                                className="public-doc-remove"
                                type="button"
                                onClick={() => {
                                  if (previewFile === file) setPreviewFile(null);
                                  setFile(item, null);
                                }}
                              >
                                Remove
                              </button>
                            ) : null}
                          </div>
                          {fieldErrors[item.itemId] ? <p className="public-doc-error" role="alert">{fieldErrors[item.itemId]}</p> : null}
                          {formatHints[item.itemId] ? (
                            <p className="public-doc-meta">Accepted formats: {item.formats}. Maximum {item.maxSize} per file.</p>
                          ) : null}
                          </>
                        ) : (
                          <div className="public-doc-complete-state">
                            <span className="public-doc-uploaded-mark" aria-hidden="true">✓</span>
                            <div className="public-doc-copy">
                              <strong>Document received</strong>
                              {item.existingFile ? <span className="public-doc-file-name" title={item.existingFile}>{item.existingFile}</span> : null}
                            </div>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
              <h3>Before you upload</h3>
              <ul className="public-doc-rules">
                {UPLOAD_RULES.filter((rule) => !rule.startsWith("Allowed formats:") && !rule.startsWith("Maximum file size:")).map((rule) => <li key={rule}>{rule}</li>)}
              </ul>
              {error ? <p className="public-doc-error" role="alert">{error}</p> : null}
              <button className="public-doc-primary" type="button" onClick={review} disabled={!outstandingCategories.length}>
                Submit Documents
              </button>
            </>
          ) : (
            <>
              <ul className="public-doc-summary">
                {selectedEntries(outstandingCategories, files).map((entry) => (
                  <li key={entry.itemId}>
                    <b>{uploadCategoryLabel(entry.category)}</b>
                    <span>{entry.file.name} · {formatBytes(entry.file.size)}</span>
                  </li>
                ))}
              </ul>
              {outstandingCategories.some((item) => item.requirement === "Optional" && !files[item.itemId]) ? (
                <p className="public-doc-note">Optional documents without a file will not be included. After submit, this link cannot be used again.</p>
              ) : null}
              {phase === "uploading" ? (
                <div className="public-doc-progress">
                  <label htmlFor="public-doc-progress">Uploading documents</label>
                  <progress id="public-doc-progress" max="100" value={progress || 0}>{progress || 0}%</progress>
                </div>
              ) : null}
              {error ? <p className="public-doc-error" role="alert">{error}</p> : null}
              <div className="public-doc-actions">
                <button className="public-doc-secondary" type="button" disabled={phase === "uploading"} onClick={() => { setPhase("form"); setError(""); }}>
                  Back
                </button>
                <button className="public-doc-primary" type="button" disabled={phase === "uploading"} onClick={submit}>
                  {phase === "uploading" ? "Submitting…" : "Submit Documents"}
                </button>
              </div>
            </>
          )}
        </section>
      ) : null}

      {phase === "done" ? (
        <section className="public-doc-card public-doc-success" role="status">
          <h2>{preview ? "Reference form completed" : "Documents submitted successfully!"}</h2>
          <p>
            {preview
              ? "This was a frontend preview. The files stayed in this browser and were not sent."
              : "Your documents have been received and are pending verification by our Legal team."}
          </p>
          {outstanding.length ? (
            <>
              <h3>{preview ? "Still outstanding" : "Optional documents not included"}</h3>
              <ul className="public-doc-rules">
                {outstanding.map((name) => <li key={name}>{name}</li>)}
              </ul>
              {preview ? (
                <button
                  className="public-doc-primary"
                  type="button"
                  onClick={() => {
                    setFiles({});
                    setFieldErrors({});
                    setOutstanding([]);
                    setPreviewFile(null);
                    setError("");
                    setView(previewUploadView(new URLSearchParams(previewKey)));
                    setPhase("form");
                  }}
                >
                  Upload remaining documents
                </button>
              ) : (
                <p className="public-doc-note">This upload link is now closed. Contact Legal if additional documents are needed.</p>
              )}
            </>
          ) : null}
        </section>
      ) : null}
      {previewFile ? <LocalFilePreview file={previewFile} onClose={() => setPreviewFile(null)} /> : null}
    </main>
  );
}
