import { useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useLegalFinance } from "../context/LegalFinanceContext";
import StatusBadge from "./StatusBadge";
import { ModalFrame } from "./ModalHost";
import { STATUS_TONE } from "../utils/status";
import {
  documentCounts,
  formatRequestDate,
  hasPriorDocumentRequest,
  isOpenDocumentRequest,
  requestCounts,
  requestRecipientEmail,
  requestStatusLabel,
  requestWasSent,
  UPLOAD_LINK_EMAILED_MESSAGE,
  usableUploadUrl,
  waitingCategoryNames,
} from "../utils/documentRequest";

function formatRequestType(value) {
  const raw = String(value || "").replace(/_/g, " ").trim().toLowerCase();
  if (!raw) return "";
  return raw.replace(/\b\w/g, (char) => char.toUpperCase());
}

function RevokeConfirmModal({ caseId, requestId, onDone }) {
  const { revokeDocumentRequest, closeModal } = useLegalFinance();
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  const confirm = async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    const ok = await revokeDocumentRequest(caseId, requestId);
    busyRef.current = false;
    setBusy(false);
    if (ok) {
      closeModal();
      onDone?.();
    }
  };

  return (
    <ModalFrame
      title="Revoke document request"
      actions={(
        <button className="btn d" type="button" disabled={busy} onClick={confirm}>
          {busy ? "Revoking…" : "Revoke request"}
        </button>
      )}
    >
      <p>
        Revoke active request #{requestId}? The hospital upload link will stop accepting files.
        This cannot be undone for this request id.
      </p>
    </ModalFrame>
  );
}

export default function DocumentRequestStatus({ c, showLink = false, plain = false }) {
  const { openModal, toast, clientUploadTypes } = useLegalFinance();
  const [open, setOpen] = useState(false);
  const request = c?.documentRequest || null;
  const history = Array.isArray(c?.documentRequestHistory) ? c.documentRequestHistory : [];
  const label = requestStatusLabel(request);
  const tone = STATUS_TONE[label] || "mu";
  const { received, expected } = documentCounts(c, clientUploadTypes);
  const { requested, waiting } = requestCounts(request, c, clientUploadTypes);
  const waitingNames = waitingCategoryNames(c, clientUploadTypes);
  const uploadUrl = usableUploadUrl(request);
  const sent = requestWasSent(request);
  const priorRequest = hasPriorDocumentRequest(c);
  const toEmail = String(request?.email || requestRecipientEmail(c) || "").trim();
  const requestType = formatRequestType(request?.requestType);
  const canRevoke = Boolean(c?.id && request?.requestId != null && isOpenDocumentRequest(request));
  const progressTone = expected > 0 && received >= expected ? "ok" : received > 0 ? "wn" : "mu";
  const hasDetails = sent || waitingNames.length > 0 || canRevoke || history.length > 0 || (showLink && sent) || !sent;
  const requestHint = priorRequest
    ? <>Use <strong>Additional request</strong> to email selected documents again.</>
    : <>Email a secure upload link with <strong>Request documents</strong>.</>;
  const summaryNote = priorRequest ? "Use Additional request" : "Not emailed yet";

  const copyLink = async () => {
    if (!uploadUrl) return;
    try {
      await navigator.clipboard.writeText(uploadUrl);
      toast("Upload link copied");
    } catch {
      toast("The link could not be copied.", true);
    }
  };

  return (
    <section
      className={`lf-request-status tone-${tone}${plain ? " is-plain" : ""}${open ? " is-open" : ""}`}
      aria-label="Document request status"
    >
      {hasDetails ? (
        <button
          className="lf-request-summary"
          type="button"
          aria-expanded={open}
          aria-controls="lf-request-details"
          onClick={() => setOpen((value) => !value)}
        >
          <div className="lf-request-summary-main">
            <h3>Documents</h3>
            <span className={`lf-request-progress tone-${progressTone}`}>
              {received}/{expected} received
            </span>
            <StatusBadge status={label} />
            {sent ? (
              <span className="lf-request-summary-facts">
                {toEmail ? <span title={toEmail}>{toEmail}</span> : null}
                {waiting > 0 ? <span className="is-wait">Waiting {waiting}</span> : null}
                {requestType ? <span className="lf-request-type">{requestType}</span> : null}
              </span>
            ) : (
              <span className="lf-request-summary-note">{summaryNote}</span>
            )}
          </div>
          <span className="lf-request-toggle">
            <span>{open ? "Hide" : "Details"}</span>
            <ChevronDown size={15} aria-hidden="true" />
          </span>
        </button>
      ) : (
        <div className="lf-request-summary is-static">
          <div className="lf-request-summary-main">
            <h3>Documents</h3>
            <span className={`lf-request-progress tone-${progressTone}`}>
              {received}/{expected} received
            </span>
            <StatusBadge status={label} />
            <span className="lf-request-summary-note">{summaryNote}</span>
          </div>
        </div>
      )}

      {!sent && !open ? (
        <p className="lf-request-hint">{requestHint}</p>
      ) : null}

      {open && hasDetails ? (
        <div className="lf-request-details" id="lf-request-details">
          {!sent ? (
            <p className="lf-request-hint">{requestHint}</p>
          ) : (
            <dl className="lf-request-meta" aria-label="Request details">
              <div><dt>To</dt><dd title={toEmail || undefined}>{toEmail || "—"}</dd></div>
              <div><dt>Sent</dt><dd>{formatRequestDate(request?.sentAt)}</dd></div>
              <div><dt>Asked</dt><dd>{requested}</dd></div>
              <div className="is-wait"><dt>Waiting</dt><dd>{waiting}</dd></div>
              {request?.expiresAt ? (
                <div><dt>Expires</dt><dd>{formatRequestDate(request.expiresAt)}</dd></div>
              ) : null}
              {requestType ? (
                <div><dt>Type</dt><dd>{requestType}</dd></div>
              ) : null}
            </dl>
          )}

          {waitingNames.length ? (
            <div className="lf-request-tags" aria-label="Waiting for">
              <span className="lf-request-tags-label">Waiting for</span>
              {waitingNames.map((name) => (
                <span key={name} className="lf-tag is-wait" title={name}>{name}</span>
              ))}
            </div>
          ) : null}

          {(canRevoke || (showLink && sent)) ? (
            <div className="lf-request-actions">
              {canRevoke ? (
                <button
                  className="btn sm d"
                  type="button"
                  onClick={() => openModal(
                    <RevokeConfirmModal caseId={c.id} requestId={request.requestId} />,
                  )}
                >
                  Revoke
                </button>
              ) : null}
              {showLink && sent && uploadUrl ? (
                <>
                  <button className="btn sm" type="button" onClick={copyLink}>Copy link</button>
                  <a className="btn sm p" href={uploadUrl} target="_blank" rel="noopener noreferrer">Open link</a>
                </>
              ) : null}
              {showLink && sent && !uploadUrl ? (
                <span className="lf-request-emailed">{UPLOAD_LINK_EMAILED_MESSAGE}</span>
              ) : null}
            </div>
          ) : null}

          {history.length ? (
            <details className="lf-request-history">
              <summary>History ({history.length})</summary>
              <ul>
                {history.map((row) => (
                  <li key={`${row.requestId}-${row.statusRaw}`}>
                    #{row.requestId || "—"} · {formatRequestType(row.requestType) || "Request"} · {requestStatusLabel(row)}
                    {row.categories?.length ? ` · ${row.categories.join(", ")}` : ""}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
