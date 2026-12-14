import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ClipboardList,
  Database,
  Download,
  FilePenLine,
  LogOut,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X
} from "lucide-react";
import { get, onValue, push, ref, remove, set, update } from "firebase/database";
import { database } from "./firebase";
import { formatRecordId, matchesSearchQuery, validateRecordFields } from "./utils/recordUtils";
import { applyPasscodeInput, previousPasscodeIndex } from "./utils/passcodeUtils";
import { getRememberedUsername, rememberUsername } from "./utils/sessionUtils";
import { createPersonRecord, personDatabaseKey } from "./utils/peopleUtils";
import { resetRecordForm } from "./utils/recordFormUtils";
import { nextDatabaseSeries } from "./utils/recordFormUtils";
import { getLatestRecord, sortRecordsByDate } from "./utils/recordSortUtils";
import { buildIarExportHtml, buildPoReportHtml, buildRecordExportHtml } from "./utils/exportUtils";
import { modeLabel } from "./utils/modeLabelUtils";
import { formatPoReportDatabaseDate, formatPoReportDate, getLocalDateInputValue } from "./utils/poReportUtils";
import developerCredit from "./assets/developer-credit.jpg";
import developerAvatar from "./assets/developer-avatar.png";

const emptyForm = { month: "", day: "", series: "1" };
const INACTIVITY_TIMEOUT_MS = 20 * 60 * 1000;
const MIN_LOGIN_LOADING_MS = 450;

function App() {
  const [user, setUser] = useState(null);
  const [appLoading, setAppLoading] = useState(true);
  const [lockedUser, setLockedUser] = useState(null);
  const [selectedPerson, setSelectedPerson] = useState(null);
  const [mode, setMode] = useState(null);
  const [showDirectory, setShowDirectory] = useState(false);
  const [showIar, setShowIar] = useState(false);
  const [showPoReport, setShowPoReport] = useState(false);
  const [people, setPeople] = useState([]);
  const [notice, setNotice] = useState(null);
  const logout = useCallback(() => {
    sessionStorage.removeItem("pcrsir-user");
    setLockedUser(null);
    setUser(null);
    setSelectedPerson(null);
    setMode(null);
    setShowDirectory(false);
    setShowIar(false);
    setShowPoReport(false);
  }, []);
  const lockSession = useCallback(() => {
    sessionStorage.removeItem("pcrsir-user");
    setLockedUser(user);
    setUser(null);
    setAppLoading(true);
    setSelectedPerson(null);
    setMode(null);
    setShowDirectory(false);
    setShowIar(false);
    setShowPoReport(false);
  }, [user]);

  useEffect(() => {
    if (!appLoading) return undefined;
    const timeoutId = window.setTimeout(() => setAppLoading(false), 1200);
    return () => window.clearTimeout(timeoutId);
  }, [appLoading]);

  useEffect(() => {
    if (!user) return undefined;
    return onValue(ref(database, "people"), (snapshot) => {
      const data = snapshot.val() || {};
      setPeople(Object.entries(data).map(([id, person]) => ({ id, ...person })));
    }, () => setNotice({ type: "error", text: "Unable to load people. Check your Firebase Realtime Database rules." }));
  }, [user]);

  useEffect(() => {
    if (!user) return undefined;
    let lastActivityAt = 0;
    let timeoutId = window.setTimeout(lockSession, INACTIVITY_TIMEOUT_MS);
    const resetInactivityTimer = () => {
      const now = Date.now();
      if (now - lastActivityAt < 1000) return;
      lastActivityAt = now;
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(lockSession, INACTIVITY_TIMEOUT_MS);
    };
    const activityEvents = ["pointerdown", "pointermove", "keydown", "scroll", "touchstart"];
    activityEvents.forEach((eventName) => window.addEventListener(eventName, resetInactivityTimer, { passive: true }));

    return () => {
      window.clearTimeout(timeoutId);
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, resetInactivityTimer));
    };
  }, [user, lockSession]);

  const login = (person) => {
    sessionStorage.setItem("pcrsir-user", JSON.stringify(person));
    setLockedUser(null);
    setUser(person);
  };

  if (appLoading) return <LoadingScreen message={lockedUser ? "Loading your locked session..." : "Loading NIA Property HUB..."} />;
  if (!user) return <Login onLogin={login} lockedUser={lockedUser} />;
  if (showIar) {
    return <IarWorkspace currentUser={user} onBack={() => setShowIar(false)} onLogout={logout} notice={notice} setNotice={setNotice} />;
  }
  if (showPoReport) {
    return <PoReportWorkspace currentUser={user} onBack={() => setShowPoReport(false)} onLogout={logout} notice={notice} setNotice={setNotice} />;
  }
  if (selectedPerson && mode) {
    return <Workspace person={selectedPerson} mode={mode} onModeChange={setMode} onBack={() => setMode(null)} onDirectory={() => { setSelectedPerson(null); setMode(null); }} notice={notice} setNotice={setNotice} />;
  }
  if (selectedPerson) {
    return <PersonChoice person={selectedPerson} onChoose={setMode} onBack={() => setSelectedPerson(null)} />;
  }
  if (showDirectory) {
    return <Directory people={people} currentUser={user} onSelect={(person) => setSelectedPerson(person)} onBackToSystems={() => { setSelectedPerson(null); setMode(null); setShowDirectory(false); }} onLogout={logout} notice={notice} setNotice={setNotice} />;
  }
  return <SystemMenu currentUser={user} onOpenPcRis={() => setShowDirectory(true)} onOpenIar={() => setShowIar(true)} onOpenPoReport={() => setShowPoReport(true)} onLogout={logout} />;
}

function LoadingScreen({ message }) {
  return <main className="loading-screen" role="status" aria-live="polite">
    <div className="loading-image-frame">
      <span className="loading-spinner" aria-hidden="true" />
      <img src={`${import.meta.env.BASE_URL}NIA-LOGO.png`} alt="" />
    </div>
    <p>{message}</p>
  </main>;
}

function Login({ onLogin, lockedUser }) {
  const [username, setUsername] = useState(() => lockedUser?.id || getRememberedUsername());
  const [usernameLocked, setUsernameLocked] = useState(() => Boolean(lockedUser || getRememberedUsername()));
  const [digits, setDigits] = useState(["", "", "", ""]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [invalidAttempt, setInvalidAttempt] = useState(0);

  useEffect(() => {
    if (username) document.getElementById("passcode-0")?.focus();
  }, []);

  useEffect(() => {
    if (invalidAttempt) document.getElementById("passcode-0")?.focus();
  }, [invalidAttempt]);

  const submit = async (passcode = digits.join("")) => {
    const normalizedUsername = username.trim();
    if (!normalizedUsername || passcode.length !== 4) return;
    setBusy(true);
    setError("");
    const loadingStartedAt = Date.now();
    const waitForMinimumLoading = async () => {
      const remaining = MIN_LOGIN_LOADING_MS - (Date.now() - loadingStartedAt);
      if (remaining > 0) await new Promise((resolve) => window.setTimeout(resolve, remaining));
    };
    try {
      const usersSnapshot = await get(ref(database, "users"));
      const snapshot = await get(ref(database, `users/${normalizedUsername}`));
      const person = snapshot.val();
      if (!person && normalizedUsername === "admin" && passcode === "1234" && !usersSnapshot.exists()) {
        const admin = { name: "Administrator", role: "System Administrator", passcode: "1234" };
        await set(ref(database, "users/admin"), admin);
        rememberUsername("admin");
        await waitForMinimumLoading();
        onLogin({ id: "admin", ...admin });
        return;
      }
      if (!person || String(person.passcode) !== passcode) throw new Error("Invalid username or passcode.");
      rememberUsername(normalizedUsername);
      await waitForMinimumLoading();
      onLogin({ id: normalizedUsername, ...person });
    } catch (loginError) {
      const invalidCredentials = loginError.message === "Invalid username or passcode.";
      setError(invalidCredentials ? loginError.message : "Could not connect to Firebase. Please try again.");
      setDigits(["", "", "", ""]);
      if (invalidCredentials) setInvalidAttempt((current) => current + 1);
    } finally {
      await waitForMinimumLoading();
      setBusy(false);
    }
  };

  const changeDigit = (value, index) => {
    const next = applyPasscodeInput(digits, index, value);
    setDigits(next);
    if (error) setError("");
    const enteredDigits = value.replace(/\D/g, "");
    const lastIndex = Math.min(index + enteredDigits.length - 1, 3);
    if (enteredDigits && lastIndex < 3) document.getElementById(`passcode-${lastIndex + 1}`)?.focus();
    if (enteredDigits && next.join("").length === 4) submit(next.join(""));
  };

  if (busy) return <LoadingScreen message="Signing in to NIA Property HUB..." />;

  return <>
    <main className={lockedUser ? "login-shell session-locked" : "login-shell"}>
      <section className="login-panel">
        <img className="brand-mark" src={`${import.meta.env.BASE_URL}NIA-LOGO.png`} alt="National Irrigation Administration logo" />
        <p className="eyebrow">NIA • Property HUB</p>
        <h1>{lockedUser ? "Session locked." : "Welcome back."}</h1>
        <p className="muted login-intro">{lockedUser ? "Enter your passcode to continue." : "Sign in to continue."}</p>
        <form onSubmit={(event) => { event.preventDefault(); submit(); }} className="login-form">
          {usernameLocked ? <div className="passcode-session"><div><span className="muted small">{lockedUser ? "Session locked for" : "Signing in as"}</span><strong>{username}</strong></div>{!lockedUser && <button type="button" className="text-button" onClick={() => { setUsernameLocked(false); setUsername(""); setDigits(["", "", "", ""]); }}>Change account</button>}</div> : <><label htmlFor="username">Username / ID</label><input id="username" value={username} onChange={(event) => { setUsername(event.target.value); setDigits(["", "", "", ""]); }} placeholder="Enter your username" autoComplete="username" /> </>}
          <div className="label-row"><label>4-digit passcode</label></div>
          <div key={invalidAttempt} className={`passcode-row${invalidAttempt ? " invalid-attempt" : ""}`}>
            {digits.map((digit, index) => <input key={index} id={`passcode-${index}`} type="password" inputMode="numeric" autoComplete={index === 0 ? "one-time-code" : "off"} maxLength="4" value={digit} onChange={(event) => changeDigit(event.target.value, index)} onKeyDown={(event) => event.key === "Backspace" && !digit && previousPasscodeIndex(index, digit) !== index && document.getElementById(`passcode-${index - 1}`)?.focus()} aria-label={`Passcode digit ${index + 1}`} aria-invalid={Boolean(error)} aria-describedby={error ? "login-error" : undefined} autoFocus={Boolean(lockedUser && index === 0)} />)}
          </div>
          {error && <p className="form-error" id="login-error" role="alert">{error}</p>}
          {!lockedUser && <button className="primary-button wide" disabled={busy || !username || digits.join("").length !== 4}>{busy ? "Signing in..." : "Sign in"} <ArrowRight size={17} /></button>}
        </form>
      </section>
    </main>
    <DeveloperCreditWidget />
  </>;
}

function Directory({ people, currentUser, onSelect, onBackToSystems, onLogout, notice, setNotice }) {
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState("");
  const [newPerson, setNewPerson] = useState({ name: "" });
  const filtered = people.filter((person) => `${person.name} ${person.id} ${person.role}`.toLowerCase().includes(search.toLowerCase()));

  const addPerson = async (event) => {
    event.preventDefault();
    if (!newPerson.name.trim()) {
      setNotice({ type: "error", text: "A person's name is required." });
      return;
    }
    try {
      await set(ref(database, `people/${personDatabaseKey(newPerson.name)}`), createPersonRecord(newPerson.name));
      setNewPerson({ name: "" });
      setShowAdd(false);
      setNotice({ type: "success", text: "Person added to the directory." });
    } catch {
      setNotice({ type: "error", text: "Could not add person. Check your Firebase permissions." });
    }
  };

  return <div className="app-shell">
    <Header currentUser={currentUser} onLogout={onLogout} />
    <main className="page-content">
      <div className="directory-navigation"><button className="back-button" onClick={onBackToSystems}><ArrowLeft size={16} /> Systems</button></div>
      <div className="page-heading"><div><p className="eyebrow">DIRECTORY</p><h1>Choose a person</h1><p className="muted">Select a person to manage their PC and RIS records.</p></div><div className="page-heading-actions"><button className="primary-button" onClick={() => setShowAdd(true)}><UserPlus size={17} /> Add people</button></div></div>
      {notice && <Notice notice={notice} onClose={() => setNotice(null)} />}
      <div className="toolbar"><div className="search-box"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search people..." /></div><span className="muted small">{filtered.length} people</span></div>
      <section className="people-grid">{filtered.map((person) => <button className="person-card" key={person.id} onClick={() => onSelect(person)}><div className="avatar">{(person.name || person.id).slice(0, 1).toUpperCase()}</div><div className="person-info"><strong>{person.name || person.id}</strong><span>{person.role || "Personnel"}</span><small>@{person.id}</small></div><ArrowRight className="card-arrow" size={18} /></button>)}</section>
      {!filtered.length && <EmptyState icon={<Users />} title="No people found" text="Add a person or try another search." />}
    </main>
    {showAdd && <Modal title="Add a person" onClose={() => setShowAdd(false)}><form className="modal-form" onSubmit={addPerson}><Field label="Full name" value={newPerson.name} onChange={(value) => setNewPerson({ name: value })} placeholder="e.g. Juan Dela Cruz" /><p className="modal-help">PC and RIS access are enabled by default. Login details are only required for the administrator.</p><button className="primary-button wide">Add to directory <Plus size={17} /></button></form></Modal>}
  </div>;
}

function SystemMenu({ currentUser, onOpenPcRis, onOpenIar, onOpenPoReport, onLogout }) {
  return <div className="app-shell">
    <Header currentUser={currentUser} onLogout={onLogout} />
    <main className="system-menu-page">
      <div className="system-menu-content">
        <p className="eyebrow">NIA PROPERTY HUB</p>
        <h1>Choose a system</h1>
        <p className="muted">Select an area to continue.</p>
        <nav className="system-menu-options" aria-label="Property systems">
          <button className="system-menu-button pc-ris" onClick={onOpenPcRis}><span className="system-menu-icon"><Users size={22} /></span><span className="system-menu-label"><strong>PC / RIS</strong><small>Personnel and records</small></span><ArrowRight size={19} /></button>
          <button className="system-menu-button iar" onClick={onOpenIar}><span className="system-menu-icon"><ClipboardList size={22} /></span><span className="system-menu-label"><strong>IAR</strong><small>PR series tracking</small></span><ArrowRight size={19} /></button>
          <button className="system-menu-button po-report" onClick={onOpenPoReport}><span className="system-menu-icon"><FilePenLine size={22} /></span><span className="system-menu-label"><strong>PO REPORT</strong><small>Purchase order submissions</small></span><ArrowRight size={19} /></button>
        </nav>
      </div>
    </main>
  </div>;
}

function PoReportWorkspace({ currentUser, onBack, onLogout, notice, setNotice }) {
  const [tab, setTab] = useState("fillup");
  const [reportDate, setReportDate] = useState(getLocalDateInputValue());
  const [purchaseOrders, setPurchaseOrders] = useState([""]);
  const [reportGroups, setReportGroups] = useState({});
  const [previewReport, setPreviewReport] = useState(null);
  const [previewReady, setPreviewReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const printFrame = useRef(null);
  const databaseDate = formatPoReportDatabaseDate(new Date());
  const headerUrl = new URL(`${import.meta.env.BASE_URL}po-report-header.png`, window.location.origin).href;
  const footerUrl = new URL(`${import.meta.env.BASE_URL}po-report-footer.png`, window.location.origin).href;
  const reports = Object.entries(reportGroups).flatMap(([savedDate, savedReports]) =>
    Object.entries(savedReports || {}).map(([id, report]) => ({ id, ...report, databaseDate: savedDate }))
  ).sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
  const previewHtml = previewReport ? buildPoReportHtml(previewReport, headerUrl, footerUrl) : "";

  useEffect(() => onValue(ref(database, "poReports"), (snapshot) => {
    setReportGroups(snapshot.val() || {});
  }, () => setNotice({ type: "error", text: "Unable to load PO reports. Check your Firebase Realtime Database rules." })), [setNotice]);

  const setPurchaseOrder = (index, value) => {
    setPurchaseOrders((current) => current.map((item, itemIndex) => itemIndex === index ? value : item));
  };
  const addPurchaseOrder = () => setPurchaseOrders((current) => [...current, ""]);
  const removePurchaseOrder = (index) => setPurchaseOrders((current) => current.length === 1
    ? [""]
    : current.filter((_, itemIndex) => itemIndex !== index));

  const reportFromForm = () => ({
    reportDate,
    purchaseOrders: purchaseOrders.map((purchaseOrder) => purchaseOrder.trim()).filter(Boolean)
  });

  const save = async (event) => {
    event.preventDefault();
    const report = reportFromForm();
    if (!report.reportDate) {
      setNotice({ type: "error", text: "Choose a report date." });
      return;
    }
    if (!report.purchaseOrders.length) {
      setNotice({ type: "error", text: "Enter at least one purchase order." });
      return;
    }

    setSaving(true);
    try {
      const savedReport = { ...report, createdAt: Date.now() };
      await push(ref(database, `poReports/${databaseDate}`), savedReport);
      setPurchaseOrders([""]);
      setNotice({ type: "success", text: "PO report saved successfully." });
    } catch {
      setNotice({ type: "error", text: "Could not save the PO report. Check your Firebase permissions." });
    } finally {
      setSaving(false);
    }
  };

  const printReport = (report) => {
    if (!report.reportDate || !report.purchaseOrders?.length) {
      setNotice({ type: "error", text: "Choose a report date and enter at least one purchase order before printing." });
      return;
    }
    setPreviewReady(false);
    setPreviewReport(report);
  };

  const printPreview = () => {
    const previewWindow = printFrame.current?.contentWindow;
    if (!previewWindow || !previewReady) {
      setNotice({ type: "error", text: "The PO report preview is not ready to print yet." });
      return;
    }
    previewWindow.focus();
    previewWindow.print();
  };

  const deleteReport = async (report) => {
    try {
      await remove(ref(database, `poReports/${report.databaseDate}/${report.id}`));
      setNotice({ type: "success", text: "PO report deleted." });
    } catch {
      setNotice({ type: "error", text: "Could not delete the PO report." });
    }
  };

  return <div className="app-shell">
    <Header currentUser={currentUser} onLogout={onLogout} />
    <main className="page-content workspace">
      <div className="workspace-heading po-report-workspace-heading"><button className="back-button" onClick={onBack}><ArrowLeft size={16} /> Directory</button><div className="system-title po-report"><span className="system-title-icon"><ClipboardList size={28} /></span><span><strong>PO REPORT</strong><em>PURCHASE ORDER SUBMISSION</em></span></div></div>
      <nav className="tabs" aria-label="PO report sections"><button className={tab === "fillup" ? "active" : ""} onClick={() => setTab("fillup")}><FilePenLine size={17} /> Fill up</button><button className={tab === "database" ? "active" : ""} onClick={() => setTab("database")}><Database size={17} /> Database</button></nav>
      {notice && <Notice notice={notice} onClose={() => setNotice(null)} />}
      {tab === "fillup" ? <section className="form-layout single-column"><div className="form-card glass-card po-report-form-card">
        <div className="section-title"><div className="icon-tile po-report"><ClipboardList size={20} /></div><div><h2>New PO report</h2><p className="muted">Set the report date and enter each purchase order.</p></div></div>
        <form onSubmit={save}>
          <Field label="Report date" type="date" required value={reportDate} onChange={setReportDate} />
          <div className="po-input-heading"><strong>Purchase orders</strong><span>Saved in database: {databaseDate}</span></div>
          <div className="po-input-list">{purchaseOrders.map((purchaseOrder, index) => <div className="po-input-row" key={index}><span className="po-input-number">{index + 1}.</span><Field label={`PO #${index + 1}`} value={purchaseOrder} onChange={(value) => setPurchaseOrder(index, value)} placeholder="e.g. 2026-10-383 POA-2026-063" /><button className="icon-button po-remove-button" type="button" onClick={() => removePurchaseOrder(index)} aria-label={`Remove PO ${index + 1}`}><X size={17} /></button></div>)}</div>
          <button className="secondary-button po-add-button" type="button" onClick={addPurchaseOrder}><Plus size={16} /> Add another PO</button>
          <div className="po-report-form-actions"><button className="secondary-button" type="button" onClick={() => printReport(reportFromForm())}>Preview / Print</button><button className={`primary-button po-report-button ${saving ? "is-saving" : ""}`} disabled={saving}>{saving ? "Saving..." : "Save report"} <Check size={17} /></button></div>
        </form>
      </div></section> : <section className="database-card po-report-database-card">
        <div className="database-toolbar"><div><h2>PO reports</h2><span className="sort-hint">Grouped by save date; today: {databaseDate}</span></div><span className="muted small">{reports.length} reports</span></div>
        <div className="po-report-list">{reports.map((report) => <article className="po-report-record" key={`${report.databaseDate}-${report.id}`}><div className="po-report-record-details"><p className="eyebrow">REPORT DATE</p><strong>{formatPoReportDate(report.reportDate)}</strong><span>Saved {report.databaseDate} · {report.purchaseOrders?.length || 0} purchase orders</span></div><ol>{(report.purchaseOrders || []).slice(0, 3).map((purchaseOrder, index) => <li key={`${report.id}-${index}`}>{purchaseOrder}</li>)}{report.purchaseOrders?.length > 3 && <li className="po-more-items">and {report.purchaseOrders.length - 3} more</li>}</ol><div className="po-report-record-actions"><button className="secondary-button" onClick={() => printReport(report)}>Preview / Print</button><button className="danger-button" onClick={() => deleteReport(report)} aria-label={`Delete PO report dated ${formatPoReportDate(report.reportDate)}`}><Trash2 size={16} /></button></div></article>)}{!reports.length && <EmptyState icon={<Database />} title="No PO reports yet" text="Saved reports will appear here." />}</div>
      </section>}
    </main>
    {previewReport && <Modal title="PO report print preview" className="po-preview-modal" onClose={() => setPreviewReport(null)}><iframe ref={printFrame} className="po-preview-frame" srcDoc={previewHtml} title={`Print preview for PO report dated ${formatPoReportDate(previewReport.reportDate)}`} onLoad={() => setPreviewReady(true)} /><div className="po-preview-actions"><button className="secondary-button" onClick={() => setPreviewReport(null)}>Close preview</button><button className="primary-button po-report-button" disabled={!previewReady} onClick={printPreview}><Download size={16} /> Print / Save as PDF</button></div></Modal>}
  </div>;
}

function IarWorkspace({ currentUser, onBack, onLogout, notice, setNotice }) {
  const [tab, setTab] = useState("fillup");
  const [prNumber, setPrNumber] = useState("");
  const [records, setRecords] = useState([]);
  const [selected, setSelected] = useState([]);
  const [editMode, setEditMode] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const latestRecord = getLatestRecord(records);
  const nextSeries = nextDatabaseSeries(records);
  const sortedRecords = [...records].sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
  const filteredRecords = sortedRecords.filter((record) => matchesSearchQuery(`${record.series}-${record.prNumber}`, searchQuery));
  const allSelected = filteredRecords.length > 0 && filteredRecords.every((record) => selected.includes(record.id));

  useEffect(() => onValue(ref(database, "iarRecords"), (snapshot) => {
    setRecords(Object.entries(snapshot.val() || {}).map(([id, record]) => ({ id, ...record })));
  }, () => setNotice({ type: "error", text: "Unable to load IAR records. Check your Firebase Realtime Database rules." })), [setNotice]);

  const toggleSelected = (id) => setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  const toggleAll = () => setSelected(allSelected ? [] : filteredRecords.map((record) => record.id));

  const save = async (event) => {
    event.preventDefault();
    const normalizedPrNumber = prNumber.trim();
    if (!/^\d+$/.test(normalizedPrNumber) || !Number.isSafeInteger(Number(normalizedPrNumber)) || Number(normalizedPrNumber) < 1) {
      setNotice({ type: "error", text: "Enter a valid PR number." });
      return;
    }

    setSaving(true);
    const record = { series: nextSeries, prNumber: normalizedPrNumber, createdAt: Date.now() };
    try {
      const recordRef = await push(ref(database, "iarRecords"), record);
      setRecords((current) => current.some((item) => item.id === recordRef.key) ? current : [...current, { id: recordRef.key, ...record }]);
      setPrNumber("");
      setNotice({ type: "success", text: "IAR entry saved successfully." });
    } catch {
      setNotice({ type: "error", text: "Could not save the IAR entry. Check your Firebase permissions." });
    } finally {
      setSaving(false);
    }
  };

  const deleteSelected = async () => {
    if (!selected.length) return;
    try {
      await Promise.all(selected.map((id) => remove(ref(database, `iarRecords/${id}`))));
      setSelected([]);
      setNotice({ type: "success", text: "Selected IAR entries deleted." });
    } catch {
      setNotice({ type: "error", text: "Could not delete the selected IAR entries." });
    }
  };

  const saveEdit = async (event) => {
    event.preventDefault();
    const normalizedPrNumber = editing.prNumber.trim();
    const normalizedSeries = editing.series.trim();
    if (!/^\d+$/.test(normalizedPrNumber) || !Number.isSafeInteger(Number(normalizedPrNumber)) || Number(normalizedPrNumber) < 1) {
      setNotice({ type: "error", text: "Enter a valid PR number." });
      return;
    }
    if (!/^\d+$/.test(normalizedSeries) || !Number.isSafeInteger(Number(normalizedSeries)) || Number(normalizedSeries) < 1) {
      setNotice({ type: "error", text: "Enter a valid series number." });
      return;
    }
    if (records.some((record) => record.id !== editing.id && Number(record.series) === Number(normalizedSeries))) {
      setNotice({ type: "error", text: "That series number is already in use." });
      return;
    }

    setEditSaving(true);
    try {
      await update(ref(database, `iarRecords/${editing.id}`), { prNumber: normalizedPrNumber, series: Number(normalizedSeries) });
      setEditing(null);
      setNotice({ type: "success", text: "IAR entry updated successfully." });
    } catch {
      setNotice({ type: "error", text: "Could not update the IAR entry." });
    } finally {
      setEditSaving(false);
    }
  };

  const exportIar = () => {
    const blob = new Blob([buildIarExportHtml(sortedRecords)], { type: "application/vnd.ms-excel" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "IAR-records.xls";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return <div className="app-shell">
    <Header currentUser={currentUser} onLogout={onLogout} />
    <main className="page-content workspace">
      <div className="workspace-heading iar-workspace-heading"><button className="back-button" onClick={onBack}><ArrowLeft size={16} /> Directory</button><div className="system-title iar"><span className="system-title-icon"><ClipboardList size={28} /></span><span><strong>IAR</strong><em>PR SERIES TRACKING</em></span></div></div>
      <nav className="tabs" aria-label="IAR sections"><button className={tab === "fillup" ? "active" : ""} onClick={() => { setTab("fillup"); setEditMode(false); setSelected([]); }}><FilePenLine size={17} /> Fill up</button><button className={tab === "database" ? "active" : ""} onClick={() => setTab("database")}><Database size={17} /> Database</button></nav>
      {notice && <Notice notice={notice} onClose={() => setNotice(null)} />}
      {tab === "fillup" ? <section className="form-layout single-column"><div className="form-card glass-card">
        <section className="latest-entry-preview" aria-label="Latest IAR entry"><div><p className="eyebrow">LATEST IAR ENTRY</p>{latestRecord ? <IdentifierPreview mode="IAR" series={latestRecord.series} prNumber={latestRecord.prNumber} /> : <strong>No IAR entries yet</strong>}</div>{latestRecord && Number.isFinite(Number(latestRecord.createdAt)) && <time dateTime={new Date(Number(latestRecord.createdAt)).toISOString()}>{new Date(Number(latestRecord.createdAt)).toLocaleString()}</time>}</section>
        <div className="section-title"><div className="icon-tile iar"><ClipboardList size={20} /></div><div><h2>New IAR entry</h2></div><GuideButton mode="IAR" onClick={() => setShowGuide(true)} /></div>
        <form onSubmit={save}><Field label="PR number" type="number" min="1" step="1" required value={prNumber} onChange={setPrNumber} placeholder="e.g. 1234" autoFocus /><div className="preview"><span>Identifier preview</span><IdentifierPreview mode="IAR" series={nextSeries} prNumber={prNumber || "PR"} /></div><button className={`primary-button wide save-button iar-button ${saving ? "is-saving" : ""}`} disabled={saving}>{saving ? "Saving..." : "Save"} <Check size={17} /></button></form>
      </div>{showGuide && <QuickGuide mode="IAR" onClose={() => setShowGuide(false)} />}</section> : <section className="database-card iar-database-card">
        <div className="database-toolbar"><div><h2>IAR</h2><span className="sort-hint">Series and PR numbers, newest first</span></div><form className="database-search" onSubmit={(event) => { event.preventDefault(); setSearchQuery(search); }}><div className="search-box"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search IAR entries..." aria-label="Search IAR entries" /></div><button className="secondary-button" type="submit"><Search size={16} /> Search</button></form><div className="toolbar-actions iar-database-actions"><span className="muted small">{records.length} entries</span><button className="secondary-button" disabled={!records.length} onClick={exportIar}><Download size={16} /> Export</button>{editMode ? <><label className="iar-select-all"><input type="checkbox" checked={allSelected} onChange={toggleAll} /> Select all</label><button className="danger-button" disabled={!selected.length} onClick={deleteSelected}><Trash2 size={16} /> Remove {selected.length ? `(${selected.length})` : ""}</button><button className="secondary-button" onClick={() => { setEditMode(false); setSelected([]); }}>Done</button></> : <button className="secondary-button" disabled={!records.length} onClick={() => setEditMode(true)}><FilePenLine size={16} /> Edit</button>}</div></div>
        <div className="iar-record-list">{filteredRecords.map((record) => <article className="iar-record" key={record.id}>{editMode && <label className="iar-record-select"><input type="checkbox" checked={selected.includes(record.id)} onChange={() => toggleSelected(record.id)} aria-label={`Select IAR series ${record.series}, PR ${record.prNumber}`} /></label>}<div className="iar-record-details"><p className="eyebrow">IAR</p><strong>{record.series}-{record.prNumber}</strong></div><div className="iar-record-actions">{Number.isFinite(Number(record.createdAt)) && <time dateTime={new Date(Number(record.createdAt)).toISOString()}>{new Date(Number(record.createdAt)).toLocaleString()}</time>}{editMode && <button className="secondary-button iar-edit-button" onClick={() => setEditing({ ...record, series: String(record.series), prNumber: String(record.prNumber) })}><FilePenLine size={15} /> Edit</button>}</div></article>)}{!filteredRecords.length && <EmptyState icon={<Database />} title={records.length ? "No matching IAR entries" : "No IAR entries yet"} text={records.length ? "Try another search." : "Saved IAR series and PR numbers will appear here."} />}</div>
      </section>}
    </main>
    {editing && <Modal title="Edit IAR entry" onClose={() => setEditing(null)}><form className="modal-form" onSubmit={saveEdit}><Field label="Series number" type="number" min="1" step="1" required value={editing.series} onChange={(value) => setEditing({ ...editing, series: value })} /><Field label="PR number" type="number" min="1" step="1" required value={editing.prNumber} onChange={(value) => setEditing({ ...editing, prNumber: value })} /><div className="preview"><span>Identifier preview</span><IdentifierPreview mode="IAR" series={editing.series} prNumber={editing.prNumber} /></div><button className="primary-button wide" disabled={editSaving}>{editSaving ? "Saving..." : "Save changes"} <Check size={17} /></button></form></Modal>}
  </div>;
}

function IdentifierPreview({ mode, month, day, series, prNumber }) {
  if (mode === "IAR") {
    return <strong className="identifier-preview"><span className="series-number">{series}</span><span>-{prNumber}</span></strong>;
  }
  return <strong className="identifier-preview">{mode === "PC" ? "IAR: PC-" : "RIS: "}{month}-{day}-<span className="series-number">{series}</span></strong>;
}

function PersonChoice({ person, onChoose, onBack }) {
  return <div className="app-shell"><Header currentUser={person} onLogout={onBack} /><main className="page-content choice-page">
    <button className="back-button" onClick={onBack}><ArrowLeft size={16} /> Directory</button>
    <div className="choice-heading"><div className="avatar large">{(person.name || person.id).slice(0, 1).toUpperCase()}</div><p className="eyebrow">PERSON SELECTED</p><h1>{person.name || person.id}</h1><p className="muted">@{person.id} · {person.role || "Personnel"}</p></div>
    <div className="choice-grid"><button className="choice-card pc" onClick={() => onChoose("PC")}><span className="choice-icon"><ClipboardList size={26} /></span><span><strong>PC</strong><small>Personnel Clearance</small><em>Manage IAR identifiers</em></span><ArrowRight size={20} /></button><button className="choice-card ris" onClick={() => onChoose("RIS")}><span className="choice-icon"><Database size={26} /></span><span><strong>RIS</strong><small>Records Information System</small><em>Manage RIS identifiers</em></span><ArrowRight size={20} /></button></div>
  </main></div>;
}

function Workspace({ person, mode, onModeChange, onBack, onDirectory, notice, setNotice }) {
  const [tab, setTab] = useState("fillup");
  const activeMode = modeLabel(mode);
  const switchMode = (nextMode) => {
    if (nextMode === mode) return;
    onModeChange(nextMode);
    setNotice({ type: "success", text: `Switched to ${nextMode}.` });
  };
  return <div className="app-shell"><Header currentUser={person} onLogout={onDirectory} /><main className="page-content workspace">
    <div className="workspace-heading"><button className="back-button" onClick={onBack}><ArrowLeft size={16} /> Directory</button><div className="workspace-title-row"><div className={`system-title ${mode.toLowerCase()}`}><span className="system-title-icon">{mode === "PC" ? <ClipboardList size={28} /> : <Database size={28} />}</span><span><strong>{activeMode.short}</strong><em>{activeMode.title}</em></span></div><h1>{person.name || person.id}</h1></div><div className="mode-controls"><div className="mode-switcher" role="group" aria-label="Switch record system"><button className={mode === "PC" ? "active pc" : ""} aria-pressed={mode === "PC"} onClick={() => switchMode("PC")}>PC</button><button className={mode === "RIS" ? "active ris" : ""} aria-pressed={mode === "RIS"} onClick={() => switchMode("RIS")}>RIS</button></div></div></div>
    <nav className="tabs"><button className={tab === "fillup" ? "active" : ""} onClick={() => setTab("fillup")}><FilePenLine size={17} /> Fill up</button><button className={tab === "database" ? "active" : ""} onClick={() => setTab("database")}><Database size={17} /> Database</button></nav>
    {notice && <Notice notice={notice} onClose={() => setNotice(null)} />}
    {tab === "fillup" ? <Fillup person={person} mode={mode} onModeChange={switchMode} setNotice={setNotice} /> : <RecordsDatabase key={`${person.id}-${mode}`} person={person} mode={mode} setNotice={setNotice} />}
  </main></div>;
}

function Fillup({ person, mode, onModeChange, setNotice }) {
  const [form, setForm] = useState(emptyForm);
  const [records, setRecords] = useState([]);
  const [saving, setSaving] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  useEffect(() => {
    setRecords([]);
    return onValue(ref(database, `records/${person.id}/${mode}`), (snapshot) => setRecords(Object.entries(snapshot.val() || {}).map(([id, record]) => ({ id, ...record }))));
  }, [person.id, mode]);
  useEffect(() => setForm((current) => ({ ...current, series: String(nextDatabaseSeries(records)) })), [records]);
  const latestRecord = getLatestRecord(records);
  const save = async (event) => {
    event.preventDefault();
    const error = validateRecordFields(form.month, form.day, form.series);
    if (error) return setNotice({ type: "error", text: error });
    setSaving(true);
    try {
      const record = { ...form, month: Number(form.month), day: Number(form.day), series: Number(form.series), identifier: formatRecordId(mode, form.month, form.day, form.series), createdAt: Date.now() };
      await push(ref(database, `records/${person.id}/${mode}`), record);
      const nextMode = mode === "PC" ? "RIS" : "PC";
      onModeChange(nextMode);
      setNotice({ type: "success", text: `${mode} record saved successfully. Switched to ${nextMode}.` });
      setForm(resetRecordForm(nextDatabaseSeries([...records, record])));
    } catch { setNotice({ type: "error", text: "Could not save the record. Check your Firebase permissions." }); }
    finally { setSaving(false); }
  };
  return <section className="form-layout single-column"><div className="form-card glass-card">
    <section className="latest-entry-preview" aria-label={`Latest ${mode} entry`}>
      <div><p className="eyebrow">LATEST {mode} ENTRY</p>{latestRecord ? <IdentifierPreview mode={mode} month={latestRecord.month} day={latestRecord.day} series={latestRecord.series} /> : <strong>No {mode} entries yet</strong>}</div>
      {latestRecord && Number.isFinite(Number(latestRecord.createdAt)) && <time dateTime={new Date(Number(latestRecord.createdAt)).toISOString()}>{new Date(Number(latestRecord.createdAt)).toLocaleString()}</time>}
    </section>
    <div className="section-title"><div className={`icon-tile ${mode.toLowerCase()}`}>{mode === "PC" ? <ClipboardList size={20} /> : <Database size={20} />}</div><div><h2>New {mode} entry</h2><p className="muted">Enter the parts of the identifier below.</p></div><GuideButton mode={mode} onClick={() => setShowGuide(true)} /></div><form onSubmit={save}><div className="field-grid"><Field label="Month" type="number" min="1" max="12" value={form.month} onChange={(value) => setForm({ ...form, month: value })} /><Field label="Day" type="number" min="1" max="31" value={form.day} onChange={(value) => setForm({ ...form, day: value })} /><Field label="Series" type="number" min="1" value={form.series} onChange={(value) => setForm({ ...form, series: value })} /></div><div className="preview"><span>Identifier preview</span><IdentifierPreview mode={mode} month={form.month || "—"} day={form.day || "—"} series={form.series || "—"} /></div><button className={`primary-button wide save-button ${saving ? "is-saving" : ""}`} disabled={saving}>{saving ? "Saving..." : "Save"} <Check size={17} /></button></form></div>{showGuide && <QuickGuide mode={mode} onClose={() => setShowGuide(false)} />}</section>;
}

function RecordsDatabase({ person, mode, setNotice }) {
  const [records, setRecords] = useState([]);
  const [selected, setSelected] = useState([]);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  useEffect(() => onValue(ref(database, `records/${person.id}/${mode}`), (snapshot) => setRecords(sortRecordsByDate(Object.entries(snapshot.val() || {}).map(([id, record]) => ({ id, ...record }))))), [person.id, mode]);
  const filtered = useMemo(() => sortRecordsByDate(records.filter((record) => matchesSearchQuery(record.identifier, searchQuery))), [records, searchQuery]);
  const toggle = (id) => setSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  const toggleAll = () => setSelected(selected.length === filtered.length ? [] : filtered.map((record) => record.id));
  const deleteSelected = async () => { if (!selected.length) return; try { await Promise.all(selected.map((id) => remove(ref(database, `records/${person.id}/${mode}/${id}`)))); setSelected([]); setNotice({ type: "success", text: "Selected records deleted." }); } catch { setNotice({ type: "error", text: "Could not delete selected records." }); } };
  const saveEdit = async (event) => { event.preventDefault(); const error = validateRecordFields(editing.month, editing.day, editing.series); if (error) return setNotice({ type: "error", text: error }); try { await update(ref(database, `records/${person.id}/${mode}/${editing.id}`), { ...editing, month: Number(editing.month), day: Number(editing.day), series: Number(editing.series), identifier: formatRecordId(mode, editing.month, editing.day, editing.series) }); setEditing(null); setNotice({ type: "success", text: "Record updated successfully." }); } catch { setNotice({ type: "error", text: "Could not update the record." }); } };
  const exportExcel = () => { const blob = new Blob([buildRecordExportHtml(person.name || person.id, mode, filtered)], { type: "application/vnd.ms-excel" }); const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${person.id}-${mode}-records.xls`; anchor.click(); URL.revokeObjectURL(url); };
  return <section className="database-card"><div className="database-toolbar"><div><form className="database-search" onSubmit={(event) => { event.preventDefault(); setSearchQuery(search); }}><div className="search-box"><Search size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search identifiers..." aria-label={`Search ${mode} identifiers`} /></div><button className="secondary-button" type="submit"><Search size={16} /> Search</button></form><span className="sort-hint">Sorted by month, day, then series</span></div><div className="toolbar-actions"><button className="secondary-button" onClick={exportExcel}><Download size={16} /> Export Excel</button><button className="danger-button" disabled={!selected.length} onClick={deleteSelected}><Trash2 size={16} /> Delete {selected.length ? `(${selected.length})` : ""}</button></div></div><div className="table-wrap"><table><thead><tr><th><input type="checkbox" checked={filtered.length > 0 && selected.length === filtered.length} onChange={toggleAll} /></th><th>Identifier</th><th>Month</th><th>Day</th><th>Series</th><th>Created</th><th /></tr></thead><tbody>{filtered.map((record) => <tr key={record.id}><td><input type="checkbox" checked={selected.includes(record.id)} onChange={() => toggle(record.id)} /></td><td><strong>{record.identifier}</strong></td><td>{record.month}</td><td>{record.day}</td><td>{record.series}</td><td>{new Date(record.createdAt).toLocaleDateString()}</td><td><button className="icon-button" title="Edit record" onClick={() => setEditing(record)}><FilePenLine size={16} /></button></td></tr>)}</tbody></table>{!filtered.length && <EmptyState icon={<Database />} title={records.length ? `No matching ${mode} records` : "No records yet"} text={records.length ? "Try another search." : "Saved identifiers will appear here."} />}</div>{editing && <Modal title="Edit record" onClose={() => setEditing(null)}><form className="modal-form" onSubmit={saveEdit}><div className="field-grid"><Field label="Month" type="number" value={String(editing.month)} onChange={(value) => setEditing({ ...editing, month: value })} /><Field label="Day" type="number" value={String(editing.day)} onChange={(value) => setEditing({ ...editing, day: value })} /><Field label="Series" type="number" value={String(editing.series)} onChange={(value) => setEditing({ ...editing, series: value })} /></div><div className="preview"><span>Updated identifier</span><IdentifierPreview mode={mode} month={editing.month} day={editing.day} series={editing.series} /></div><button className="primary-button wide">Save changes <Check size={17} /></button></form></Modal>}</section>;
}

function Header({ currentUser, onLogout }) {
  return <>
    <header className="topbar"><button className="brand" onClick={() => window.location.reload()}><img className="brand-icon" src={`${import.meta.env.BASE_URL}NIA-LOGO.png`} alt="" /><span>NIA <b>Property HUB</b></span></button><div className="user-menu"><div className="mini-avatar">{(currentUser.name || currentUser.id).slice(0, 1).toUpperCase()}</div><div className="user-name"><strong>{currentUser.name || currentUser.id}</strong><span>@{currentUser.id}</span></div><button className="icon-button" onClick={onLogout} title="Sign out" aria-label="Sign out"><LogOut size={17} /></button></div></header>
  </>;
}

function DeveloperCreditWidget() {
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    if (!expanded) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setExpanded(false);
    };
    const minimizeTimeout = window.setTimeout(() => setExpanded(false), 3200);
    window.addEventListener("keydown", closeOnEscape);
    return () => {
      window.clearTimeout(minimizeTimeout);
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [expanded]);

  return <>
    <aside className="developer-credit-widget">
      <button className="developer-credit-trigger" type="button" onClick={() => setExpanded(true)} aria-haspopup="dialog" aria-expanded={expanded} aria-label="Show developer credit">
        <img src={developerAvatar} alt="" />
      </button>
    </aside>
    {expanded && <div className="developer-credit-overlay" onMouseDown={(event) => event.target === event.currentTarget && setExpanded(false)}>
      <section className="developer-credit-modal" role="dialog" aria-modal="true" aria-label="Developer credit">
        <button className="developer-credit-close-icon" type="button" onClick={() => setExpanded(false)} aria-label="Close developer credit"><X size={21} /></button>
        <img className="developer-credit-image" src={developerCredit} alt="Developed by JM Eugenio" />
        <button className="developer-credit-close-button" type="button" onClick={() => setExpanded(false)}>CLOSE</button>
      </section>
    </div>}
  </>;
}
function Field({ label, value, onChange, type = "text", ...props }) { return <label className="field"><span>{label}</span><input type={type} value={value} onChange={(event) => onChange(event.target.value)} {...props} /></label>; }
function GuideButton({ mode, onClick }) { return <button type="button" className={`guide-button ${mode.toLowerCase()}`} aria-label={`Open ${mode} quick guide`} aria-haspopup="dialog" onClick={onClick}>?</button>; }
function QuickGuide({ mode, onClose }) {
  const isIar = mode === "IAR";
  const isPc = mode === "PC";
  return <Modal title={`${mode} quick guide`} onClose={onClose}>
    <div className="quick-guide-content">
      <p className="eyebrow">QUICK GUIDE</p>
      <h3>{isIar || isPc ? "IAR format" : "RIS format"}</h3>
      <div className="format-display">{isIar ? <>IAR <span>series</span>-<span>PR number</span></> : <>{isPc && "IAR: PC-"}<span>month</span>-<span>day</span>-<span>series</span></>}</div>
      <p className="muted">{isIar ? "The series number is generated from existing IAR records. Enter only the PR number." : "Series numbers are automatically suggested from existing records with the same month and day."}</p>
      <div className="tip-item"><Check size={15} /> Edit or remove {isIar ? "entries" : "records"} from the Database</div>
      <div className="tip-item"><Check size={15} /> Export records to Excel</div>
    </div>
  </Modal>;
}
function Notice({ notice, onClose }) {
  useEffect(() => {
    const timeoutId = window.setTimeout(onClose, 4500);
    return () => window.clearTimeout(timeoutId);
  }, [notice.type, notice.text, onClose]);
  return <div className={`notice ${notice.type}`} role={notice.type === "error" ? "alert" : "status"} aria-live={notice.type === "error" ? "assertive" : "polite"}><span>{notice.text}</span><button onClick={onClose} aria-label="Dismiss notification"><X size={15} /></button></div>;
}
function EmptyState({ icon, title, text }) { return <div className="empty-state">{icon}<strong>{title}</strong><span>{text}</span></div>; }
function Modal({ title, onClose, children, className = "" }) { return <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><div className={`modal ${className}`} role="dialog" aria-modal="true" aria-label={title}><div className="modal-header"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={18} /></button></div>{children}</div></div>; }

export default App;
