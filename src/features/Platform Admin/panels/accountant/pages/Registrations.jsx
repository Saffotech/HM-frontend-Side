import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { interpretPlatformError, shouldEndPlatformSession } from "../../../shared/api/platformErrors";
import { mapRegistration } from "../../../shared/api/hospitalRegistration";
import { platformAuth } from "../../../shared/api/platformSession";
import { getRegistration, listRegistrations } from "../../../shared/api/registrationApi";
import Button from "../../../shared/components/Button";
import DataTable from "../../../shared/components/DataTable";
import Pagination from "../../../shared/components/Pagination";
import { LIST_PAGE_SIZE, usePagination } from "../../../shared/hooks/usePagination";
import Modal from "../../../shared/components/Modal";
import SearchBar from "../../../shared/components/SearchBar";
import { usePlatform } from "../../../shared/context/PlatformContext";
import { accountsPath } from "../../../shared/paths";
import { formatDate, formatDateTime } from "../../../shared/utils/formatDate";
import { formatPhoneDisplay } from "../../../shared/utils/phoneNumbers";
import { includesQuery } from "../../../shared/utils/table";
import { InfoBox, InfoRow } from "../components/InvoiceParts";
import "../Accountant.css";
import "./InvoicesPayments.css";
import "./Registrations.css";
import { formatPersonName } from "@/shared/utils/formatPersonName";

const TABS = ["To register", "Registered"];

export default function Registrations() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signOutPortal } = usePlatform();
  const signOutRef = useRef(signOutPortal);
  signOutRef.current = signOutPortal;
  const [tab, setTab] = useState(() => (TABS.includes(location.state?.tab) ? location.state.tab : "To register"));
  const [search, setSearch] = useState("");
  const [viewId, setViewId] = useState(null);
  const [waiting, setWaiting] = useState([]);
  const [registered, setRegistered] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hasLoaded, setHasLoaded] = useState(false);
  const [stale, setStale] = useState(false);
  const requestRef = useRef(0);
  const hasLoadedRef = useRef(false);
  const listVersion = useRef(0);

  const load = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const [agreed, done] = await Promise.all([
        listRegistrations("agreed"),
        listRegistrations("registered"),
      ]);
      if (requestId !== requestRef.current) return;
      if (!Array.isArray(agreed) || !Array.isArray(done)) {
        setError("The registration list was not in the expected format.");
        setStale(hasLoadedRef.current);
        return;
      }
      setWaiting(agreed.map(mapRegistration));
      setRegistered(done.map(mapRegistration));
      hasLoadedRef.current = true;
      listVersion.current += 1;
      setHasLoaded(true);
      setStale(false);
      setError("");
    } catch (err) {
      if (requestId !== requestRef.current) return;
      const result = interpretPlatformError(err);
      setError(result.toast);
      setStale(hasLoadedRef.current);
      if (shouldEndPlatformSession(err)) signOutRef.current("accountant");
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    return () => {
      requestRef.current += 1;
    };
  }, [load]);

  const waitingRows = useMemo(
    () => waiting.filter((item) => includesQuery([item.hospitalName, item.city, formatPersonName(item.contactPerson), item.agreedBy, item.plan, item.hospitalCode], search)),
    [search, waiting],
  );
  const registeredRows = useMemo(
    () => registered.filter((item) => includesQuery([item.hospitalName, item.city, formatPersonName(item.contactPerson), item.agreedBy, item.plan, item.hospitalCode], search)),
    [registered, search],
  );
  const rows = tab === "To register" ? waitingRows : registeredRows;
  const pagination = usePagination(rows, LIST_PAGE_SIZE, `${tab}|${search}`);
  const viewing = useMemo(
    () => waiting.find((item) => item.id === viewId) || registered.find((item) => item.id === viewId) || null,
    [registered, viewId, waiting],
  );
  const counts = { "To register": waiting.length, Registered: registered.length };
  const submitted = viewing ? platformAuth.recallLeadSubmission(viewing.id) : null;


  const openRow = async (row) => {
    setViewId(row.id);
    if (row.status !== "Registered" || row.hospitalCode) return;
    const version = listVersion.current;
    try {
      const detail = mapRegistration(await getRegistration(row.id));
      if (version !== listVersion.current) return;
      setRegistered((current) => current.map((item) => (item.id === row.id ? { ...item, ...detail } : item)));
    } catch {
      /* The list row remains usable when the detail call fails. */
    }
  };

  const hospitalCell = (row) => (
    <>
      <span className="inv-name">{row.hospitalName}</span>
      <span className="inv-sub">{[row.city, row.state].filter(Boolean).join(", ") || "—"}</span>
    </>
  );

  const waitingColumns = [
    { key: "hospital", label: "Hospital", render: hospitalCell },
    { key: "contact", label: "Contact", render: (row) => <><span className="inv-name">{formatPersonName(row.contactPerson)}</span><span className="inv-sub">{formatPhoneDisplay(row.contactPhone)}</span></> },
    { key: "plan", label: "Agreed plan", render: (row) => <span className="inv-name">{row.plan || "—"} · {row.billingCycle || "—"}</span> },
    { key: "agreed", label: "Sent by CRM", render: (row) => <><span className="inv-name">{row.agreedBy || "—"}</span><span className="inv-sub">{formatDate(row.agreedAt)}</span></> },
    { key: "note", label: "Note from CRM", render: (row) => <span className="hr-note" title={row.handoverNote}>{row.handoverNote || "—"}</span> },
    {
      key: "actions",
      label: "Actions",
      render: (row) => (
        <div className="inv-actions">
          <button type="button" className="action-link" onClick={() => openRow(row)}>View</button>
        </div>
      ),
    },
  ];

  const registeredColumns = [
    { key: "hospital", label: "Hospital", render: hospitalCell },
    { key: "code", label: "Code", render: (row) => row.hospitalCode || (row.hospitalId != null ? `ID ${row.hospitalId}` : "—") },
    { key: "plan", label: "Plan", render: (row) => `${row.plan || "—"} · ${row.billingCycle || "—"}` },
    { key: "crm", label: "Agreed by (CRM)", render: (row) => row.agreedBy || "—" },
    { key: "registeredBy", label: "Registered by", render: (row) => row.registeredBy || "—" },
    { key: "registeredAt", label: "Registered", render: (row) => formatDate(row.registeredAt) },
    {
      key: "actions",
      label: "Actions",
      render: (row) => (
        <div className="inv-actions">
          <button type="button" className="action-link" onClick={() => openRow(row)}>View</button>
        </div>
      ),
    },
  ];

  return (
    <section className="inv-page hr-page">
      <section className="inv-panel">
        <nav className="hr-tabs" role="tablist" aria-label="Registration status">
          {TABS.map((item) => (
            <button key={item} type="button" role="tab" aria-selected={tab === item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>
              {item}
              <span>{counts[item]}</span>
            </button>
          ))}
        </nav>
        <div className="hr-toolbar">
          <SearchBar value={search} onChange={setSearch} placeholder="Search hospital, city, contact or CRM name" />
        </div>
        {error && (
          <div className="hr-load-error" role="alert">
            <span>
              {error}
              {stale ? " Showing the last successful load. These rows may be out of date." : ""}
            </span>
            <Button variant="secondary" onClick={load} disabled={loading}>Retry</Button>
          </div>
        )}
        {loading && hasLoaded && !error ? <p className="panel-copy" role="status">Refreshing registrations.</p> : null}
        <DataTable
          rows={hasLoaded ? pagination.rows : []}
          columns={tab === "To register" ? waitingColumns : registeredColumns}
          emptyTitle={loading && !hasLoaded ? "Loading registrations" : error && !hasLoaded ? "Registrations could not be loaded" : search.trim() ? "No hospitals match your search." : tab === "To register" ? "Nothing to register" : "No registrations yet"}
          emptyMessage={loading && !hasLoaded ? "Fetching the registration queue." : error && !hasLoaded ? "Retry the request. Nothing was saved in this browser." : search.trim() ? "Try a hospital name, city or contact." : tab === "To register" ? "Hospitals appear here only after Legal & Finance approves the case." : "Hospitals you register will appear here."}
        />
        {hasLoaded ? <Pagination {...pagination} onPageChange={pagination.setPage} /> : null}
      </section>

      <Modal
        open={Boolean(viewing)}
        title={viewing?.hospitalName || "Hospital"}
        subtitle={viewing ? `${viewing.id} · ${viewing.status === "Registered" ? "Registered" : "Agreed"} ${formatDateTime(viewing.status === "Registered" ? viewing.registeredAt : viewing.agreedAt)}` : ""}
        onClose={() => setViewId(null)}
        size="lg"
        footer={viewing && (
          <div className="inv-modal-footer">
            <Button variant="secondary" onClick={() => setViewId(null)}>Close</Button>
            {viewing.status === "Agreed" && (
              <Button onClick={() => navigate(accountsPath(`/registrations/${viewing.id}`))}>Register hospital</Button>
            )}
          </div>
        )}
      >
        {viewing && (
          <div className="inv-view">
            <section className="inv-hero hr-hero">
              <div>
                <span className="inv-hero-label">{viewing.status === "Registered" ? "Plan on the lead" : "Agreed plan"}</span>
                <strong className="inv-hero-amount">{viewing.plan || "—"} · {viewing.billingCycle || "—"}</strong>
                <span className="inv-hero-sub">Plan names come from the lead. The server does not publish prices.</span>
              </div>
              <div className="inv-hero-side">
                <span className="hr-chip">{viewing.status === "Registered" ? "Registered" : "Waiting for registration"}</span>
                <span className="inv-hero-due">Sent by {formatPersonName(viewing.agreedBy) || "CRM"} (CRM)</span>
              </div>
            </section>

            <div className="inv-view-grid">
              <InfoBox title="Hospital">
                <InfoRow label="Name" value={viewing.hospitalName} />
                <InfoRow label="Type" value={viewing.type} />
                <InfoRow label="Location" value={[viewing.city, viewing.state].filter(Boolean).join(", ")} />
                <InfoRow label="Hospital email" value={viewing.hospitalEmail} />
                {viewing.status === "Registered" && <InfoRow label="Hospital id" value={viewing.hospitalId ?? "—"} />}
                {viewing.status === "Registered" && <InfoRow label="Hospital code" value={viewing.hospitalCode || "Not included in the queue response"} />}
              </InfoBox>
              <InfoBox title="Contact">
                <InfoRow label="Contact person" value={formatPersonName(viewing.contactPerson)} />
                <InfoRow label="Designation" value={viewing.designation} />
                <InfoRow label="Phone" value={formatPhoneDisplay(viewing.contactPhone)} />
                <InfoRow label="Email" value={viewing.contactEmail} />
              </InfoBox>
            </div>

            <InfoBox title={viewing.status === "Registered" ? "Registration" : "Handover from CRM"}>
              <InfoRow label="Agreed by" value={formatPersonName(viewing.agreedBy)} />
              <InfoRow label="Agreed on" value={formatDateTime(viewing.agreedAt)} />
              <InfoRow label="Lead source" value={viewing.source} />
              {viewing.status === "Registered" && <InfoRow label="Registered by" value={formatPersonName(viewing.registeredBy)} />}
              {viewing.status === "Registered" && <InfoRow label="Registered on" value={formatDateTime(viewing.registeredAt)} />}
              {viewing.handoverNote && <p className="hr-handover">{viewing.handoverNote}</p>}
              {viewing.status === "Registered" && submitted && (
                <p className="hr-handover">Submitted with this registration: trial {submitted.trialPeriod || "—"}, tenant status {submitted.tenantStatus || "—"}. Renewal dates are not in this response.</p>
              )}
              {viewing.status === "Registered" && !submitted && (
                <p className="hr-handover">Trial period, tenant status, and renewal dates are not included in the registration response.</p>
              )}
            </InfoBox>
          </div>
        )}
      </Modal>
    </section>
  );
}
