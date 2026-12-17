import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  GripVertical,
  Check,
  ClipboardList,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  FileSpreadsheet,
  FilePenLine,
  KeyRound,
  LogOut,
  Plus,
  Pencil,
  Printer,
  QrCode,
  Search,
  Settings,
  ShoppingCart,
  Trash2,
  UserPlus,
  Upload,
  Users,
  X
} from "lucide-react";
import { endBefore, get, limitToLast, onValue, orderByKey, push, query, ref, remove, set, update } from "firebase/database";
import { database } from "./firebase";
import propertyHubMain from "./assets/property-hub-main.png";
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
import {
  buildPurchaseOrderSpreadsheetData,
  formatPurchaseOrderAmount,
  getPurchaseOrderColumnWidths,
  matchesPurchaseOrderNumberSearch,
  makeSupplierDatabaseKey,
  normalizePurchaseOrderAmount,
  parsePurchaseOrderSheetRows,
  selectPurchaseOrderSheetRows,
  sortPurchaseOrdersBySeries,
  validatePurchaseOrder
} from "./utils/purchaseOrderUtils";
import {
  buildRpcppeSummaryRows,
  buildRpcppeWorkbookSheets,
  getRpcppeCategoriesForFund,
  formatRpcppeReportDate,
  getRpcppePeriodLabel,
  matchesRpcppeRecord,
  normalizeRpcppeRecord,
  RPCPPE_ACCOUNTS,
  RPCPPE_ARTICLES,
  RPCPPE_CATEGORIES_STORAGE_KEY,
  RPCPPE_FUNDS,
  RPCPPE_PAGE_BREAK_PREVIEW_FEATURE,
  RPCPPE_PROCESS_KEY,
  RPCPPE_UNIT_MEASURES,
  restoreRpcppeCustomCategories,
  validateRpcppeRecord
} from "./utils/rpcppeUtils";
import {
  buildRpcppePrintHtml,
  RPCPPE_PRINT_SETTINGS_KEY,
  restoreRpcppePrintSettings
} from "./utils/rpcppePrintUtils";
import developerCredit from "./assets/developer-credit.jpg";
import developerAvatar from "./assets/developer-avatar.png";
import { OfficerAvatar, OFFICER_AVATARS } from "./components/OfficerAvatar";

const emptyForm = { month: "", day: "", series: "1" };
const INACTIVITY_TIMEOUT_MS = 10 * 60 * 1000;
const APP_LOADING_DURATION_MS = 350;
const MIN_LOGIN_LOADING_MS = 150;
const SESSION_USER_KEY = "pcrsir-user";
const SESSION_ACTIVITY_KEY = "pcrsir-last-activity";
const SESSION_VIEW_KEY = "pcrsir-view";
const APP_INSTALLED_KEY = "nia-property-hub-installed";
const PC_RIS_TAB_KEY = "pcrsir-pc-ris-tab";
const IAR_TAB_KEY = "pcrsir-iar-tab";
const PO_REPORT_TAB_KEY = "pcrsir-po-report-tab";
const PO_LIST_TAB_KEY = "pcrsir-po-list-tab";
const RPCPPE_TAB_KEY = "pcrsir-rpcppe-tab";
const PROPERTY_TAG_QR_SETTINGS_KEY = "property-tag-qr-settings";
const DEFAULT_PROPERTY_TAG_QR_SETTINGS = { name: "Property Tag QR", url: "https://proptagqr.lovable.app/" };
const SYSTEM_DIRECTORY_ORDER_KEY = "system-directory-order";
const DEFAULT_SYSTEM_DIRECTORY_ORDER = ["pc-ris", "iar", "po-report", "purchase-order-list", "property-tag-qr", "rpcppe"];

function restoreSystemDirectoryOrder() {
  const serializedOrder = localStorage.getItem(SYSTEM_DIRECTORY_ORDER_KEY);
  if (!serializedOrder) return DEFAULT_SYSTEM_DIRECTORY_ORDER;
  try {
    const savedOrder = JSON.parse(serializedOrder);
    if (!Array.isArray(savedOrder)) return DEFAULT_SYSTEM_DIRECTORY_ORDER;
    const validOrder = savedOrder.filter((id, index) =>
      DEFAULT_SYSTEM_DIRECTORY_ORDER.includes(id) && savedOrder.indexOf(id) === index
    );
    return [...validOrder, ...DEFAULT_SYSTEM_DIRECTORY_ORDER.filter((id) => !validOrder.includes(id))];
  } catch {
    return DEFAULT_SYSTEM_DIRECTORY_ORDER;
  }
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function isRunningAsInstalledApp() {
  const displayModes = ["standalone", "minimal-ui", "fullscreen", "window-controls-overlay"];
  return localStorage.getItem(APP_INSTALLED_KEY) === "true" ||
    window.navigator.standalone === true || (
      typeof window.matchMedia === "function" &&
      displayModes.some((mode) => window.matchMedia(`(display-mode: ${mode})`).matches)
    );
}

function restorePropertyTagQrSettings() {
  const serializedSettings = localStorage.getItem(PROPERTY_TAG_QR_SETTINGS_KEY);
  if (!serializedSettings) return DEFAULT_PROPERTY_TAG_QR_SETTINGS;
  try {
    const settings = JSON.parse(serializedSettings);
    if (typeof settings.name !== "string" || !settings.name.trim() || typeof settings.url !== "string" || !isHttpUrl(settings.url)) {
      return DEFAULT_PROPERTY_TAG_QR_SETTINGS;
    }
    return { name: settings.name.trim(), url: settings.url };
  } catch {
    return DEFAULT_PROPERTY_TAG_QR_SETTINGS;
  }
}

function restoreTab(key) {
  return sessionStorage.getItem(key) === "database" ? "database" : "fillup";
}

function restoreSession() {
  const serializedUser = sessionStorage.getItem(SESSION_USER_KEY);
  if (!serializedUser) return { user: null, lockedUser: null, clearStoredUser: false, lastActivityAt: null };

  let user;
  try {
    user = JSON.parse(serializedUser);
  } catch {
    return { user: null, lockedUser: null, clearStoredUser: true, lastActivityAt: null };
  }
  if (!user || typeof user.id !== "string" || !user.id) {
    return { user: null, lockedUser: null, clearStoredUser: true, lastActivityAt: null };
  }

  const now = Date.now();
  const lastActivityAt = Number(sessionStorage.getItem(SESSION_ACTIVITY_KEY));
  if (Number.isFinite(lastActivityAt) && lastActivityAt > 0 && lastActivityAt <= now) {
    if (now - lastActivityAt >= INACTIVITY_TIMEOUT_MS) {
      return { user: null, lockedUser: user, clearStoredUser: true, lastActivityAt: null };
    }
    return { user, lockedUser: null, clearStoredUser: false, lastActivityAt };
  }
  return { user, lockedUser: null, clearStoredUser: false, lastActivityAt: now };
}

function restoreView() {
  const serializedView = sessionStorage.getItem(SESSION_VIEW_KEY);
  if (!serializedView) return {};
  try {
    const view = JSON.parse(serializedView);
    if (!view || typeof view !== "object") return {};
    return {
      showDirectory: Boolean(view.showDirectory),
      showIar: Boolean(view.showIar),
      showPoReport: Boolean(view.showPoReport),
      showPurchaseOrderList: Boolean(view.showPurchaseOrderList),
      showRpcppe: Boolean(view.showRpcppe),
      selectedPerson: view.selectedPerson && typeof view.selectedPerson.id === "string" ? view.selectedPerson : null,
      mode: view.mode === "PC" || view.mode === "RIS" ? view.mode : null
    };
  } catch {
    return {};
  }
}

function App() {
  const [initialSession] = useState(restoreSession);
  const [initialView] = useState(() => initialSession.user || initialSession.lockedUser ? restoreView() : {});
  const [user, setUser] = useState(initialSession.user);
  const [appLoading, setAppLoading] = useState(true);
  const [lockedUser, setLockedUser] = useState(initialSession.lockedUser);
  const [selectedPerson, setSelectedPerson] = useState(initialView.selectedPerson || null);
  const [mode, setMode] = useState(initialView.mode || null);
  const [showDirectory, setShowDirectory] = useState(Boolean(initialView.showDirectory));
  const [showIar, setShowIar] = useState(Boolean(initialView.showIar));
  const [showPoReport, setShowPoReport] = useState(Boolean(initialView.showPoReport));
  const [showPurchaseOrderList, setShowPurchaseOrderList] = useState(Boolean(initialView.showPurchaseOrderList));
  const [showRpcppe, setShowRpcppe] = useState(Boolean(initialView.showRpcppe));
  const [showHubPopup, setShowHubPopup] = useState(!initialSession.user);
  const [people, setPeople] = useState([]);
  const [notice, setNotice] = useState(null);
  const logout = useCallback(() => {
    sessionStorage.removeItem(SESSION_USER_KEY);
    sessionStorage.removeItem(SESSION_ACTIVITY_KEY);
    sessionStorage.removeItem(SESSION_VIEW_KEY);
    sessionStorage.removeItem(PC_RIS_TAB_KEY);
    sessionStorage.removeItem(IAR_TAB_KEY);
    sessionStorage.removeItem(PO_REPORT_TAB_KEY);
    sessionStorage.removeItem(PO_LIST_TAB_KEY);
    sessionStorage.removeItem(RPCPPE_TAB_KEY);
    setLockedUser(null);
    setUser(null);
    setShowHubPopup(true);
    setSelectedPerson(null);
    setMode(null);
    setShowDirectory(false);
    setShowIar(false);
    setShowPoReport(false);
    setShowPurchaseOrderList(false);
    setShowRpcppe(false);
  }, []);
  const updateUser = useCallback((updatedUser) => {
    sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(updatedUser));
    setUser(updatedUser);
  }, []);
  const lockSession = useCallback(() => {
    sessionStorage.removeItem(SESSION_USER_KEY);
    sessionStorage.removeItem(SESSION_ACTIVITY_KEY);
    setLockedUser(user);
    setUser(null);
    setShowHubPopup(true);
  }, [user]);

  useEffect(() => {
    if (initialSession.clearStoredUser) {
      sessionStorage.removeItem(SESSION_USER_KEY);
      sessionStorage.removeItem(SESSION_ACTIVITY_KEY);
    } else if (initialSession.lastActivityAt !== null) {
      sessionStorage.setItem(SESSION_ACTIVITY_KEY, String(initialSession.lastActivityAt));
    }
  }, [initialSession]);

  useEffect(() => {
    if (!user && !lockedUser) {
      sessionStorage.removeItem(SESSION_VIEW_KEY);
      return;
    }
    sessionStorage.setItem(SESSION_VIEW_KEY, JSON.stringify({ showDirectory, showIar, showPoReport, showPurchaseOrderList, showRpcppe, selectedPerson, mode }));
  }, [user, lockedUser, showDirectory, showIar, showPoReport, showPurchaseOrderList, showRpcppe, selectedPerson, mode]);

  useEffect(() => {
    if (!appLoading) return undefined;
    const timeoutId = window.setTimeout(() => setAppLoading(false), APP_LOADING_DURATION_MS);
    return () => window.clearTimeout(timeoutId);
  }, [appLoading]);

  useEffect(() => {
    if (!user || !showDirectory) {
      setPeople([]);
      return undefined;
    }
    return onValue(ref(database, "people"), (snapshot) => {
      const data = snapshot.val() || {};
      setPeople(Object.entries(data).map(([id, person]) => ({ id, ...person })));
    }, () => setNotice({ type: "error", text: "Unable to load people. Check your Firebase Realtime Database rules." }));
  }, [user, showDirectory]);

  useEffect(() => {
    if (!user) return undefined;
    let lastActivityAt = Number(sessionStorage.getItem(SESSION_ACTIVITY_KEY)) || Date.now();
    let timeoutId;
    const scheduleLock = () => {
      window.clearTimeout(timeoutId);
      const remaining = INACTIVITY_TIMEOUT_MS - (Date.now() - lastActivityAt);
      if (remaining <= 0) {
        lockSession();
        return;
      }
      timeoutId = window.setTimeout(scheduleLock, remaining);
    };
    const resetInactivityTimer = () => {
      const now = Date.now();
      if (now - lastActivityAt >= INACTIVITY_TIMEOUT_MS) {
        lockSession();
        return;
      }
      if (now - lastActivityAt < 1000) return;
      lastActivityAt = now;
      sessionStorage.setItem(SESSION_ACTIVITY_KEY, String(lastActivityAt));
      scheduleLock();
    };
    const checkInactivity = () => scheduleLock();
    const activityEvents = ["pointerdown", "pointermove", "keydown", "scroll", "touchstart"];
    activityEvents.forEach((eventName) => window.addEventListener(eventName, resetInactivityTimer, { passive: true }));
    document.addEventListener("visibilitychange", checkInactivity);
    window.addEventListener("pageshow", checkInactivity);
    scheduleLock();

    return () => {
      window.clearTimeout(timeoutId);
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, resetInactivityTimer));
      document.removeEventListener("visibilitychange", checkInactivity);
      window.removeEventListener("pageshow", checkInactivity);
    };
  }, [user, lockSession]);

  const login = (person) => {
    sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(person));
    sessionStorage.setItem(SESSION_ACTIVITY_KEY, String(Date.now()));
    setLockedUser(null);
    setUser(person);
    setShowHubPopup(false);
  };

  const withHubPopup = (view) => <>
    {view}
    {showHubPopup && <HubImageModal onClose={() => setShowHubPopup(false)} />}
  </>;

  if (appLoading) return <LoadingScreen message={lockedUser ? "Loading your locked session..." : "Loading NIA Property HUB..."} />;
  if (!user) return <>
    <Login onLogin={login} lockedUser={lockedUser} showHubPopup={showHubPopup} />
    {showHubPopup && <HubImageModal onClose={() => setShowHubPopup(false)} />}
  </>;
  if (showIar) {
    return withHubPopup(<IarWorkspace currentUser={user} onBack={() => setShowIar(false)} onLogout={logout} onUserUpdated={updateUser} notice={notice} setNotice={setNotice} />);
  }
  if (showPoReport) {
    return withHubPopup(<PoReportWorkspace currentUser={user} onBack={() => setShowPoReport(false)} onLogout={logout} onUserUpdated={updateUser} notice={notice} setNotice={setNotice} />);
  }
  if (showRpcppe) {
    return withHubPopup(<RpcppeWorkspace currentUser={user} onBack={() => setShowRpcppe(false)} onLogout={logout} onUserUpdated={updateUser} notice={notice} setNotice={setNotice} />);
  }
  if (showPurchaseOrderList) {
    return withHubPopup(<PurchaseOrderListWorkspace currentUser={user} onBack={() => setShowPurchaseOrderList(false)} onLogout={logout} onUserUpdated={updateUser} notice={notice} setNotice={setNotice} />);
  }
  if (selectedPerson && mode) {
    return withHubPopup(<Workspace person={selectedPerson} currentUser={user} mode={mode} onModeChange={setMode} onBack={() => setMode(null)} onLogout={logout} onUserUpdated={updateUser} notice={notice} setNotice={setNotice} />);
  }
  if (selectedPerson) {
    return withHubPopup(<PersonChoice person={selectedPerson} currentUser={user} onChoose={setMode} onBack={() => setSelectedPerson(null)} onLogout={logout} onUserUpdated={updateUser} />);
  }
  if (showDirectory) {
    return withHubPopup(<Directory people={people} currentUser={user} onSelect={(person) => setSelectedPerson(person)} onBackToSystems={() => { setSelectedPerson(null); setMode(null); setShowDirectory(false); }} onLogout={logout} onUserUpdated={updateUser} notice={notice} setNotice={setNotice} />);
  }
  return withHubPopup(<SystemMenu currentUser={user} onOpenPcRis={() => setShowDirectory(true)} onOpenIar={() => setShowIar(true)} onOpenPoReport={() => setShowPoReport(true)} onOpenPurchaseOrderList={() => setShowPurchaseOrderList(true)} onOpenRpcppe={() => setShowRpcppe(true)} onLogout={logout} onUserUpdated={updateUser} />);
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

function Login({ onLogin, lockedUser, showHubPopup }) {
  const [username, setUsername] = useState(() => lockedUser?.id || getRememberedUsername());
  const [usernameLocked, setUsernameLocked] = useState(() => Boolean(lockedUser || getRememberedUsername()));
  const [digits, setDigits] = useState(["", "", "", ""]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [invalidAttempt, setInvalidAttempt] = useState(0);
  const [deferredInstallPrompt, setDeferredInstallPrompt] = useState(null);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [installError, setInstallError] = useState("");

  useEffect(() => {
    const handleBeforeInstallPrompt = (event) => {
      event.preventDefault();
      localStorage.removeItem(APP_INSTALLED_KEY);
      if (isRunningAsInstalledApp()) return;
      setDeferredInstallPrompt(event);
    };
    const handleAppInstalled = () => {
      localStorage.setItem(APP_INSTALLED_KEY, "true");
      setDeferredInstallPrompt(null);
      setShowInstallModal(false);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, [showHubPopup, lockedUser]);

  useEffect(() => {
    if (deferredInstallPrompt && !showHubPopup && !lockedUser && !isRunningAsInstalledApp()) {
      setShowInstallModal(true);
    }
  }, [deferredInstallPrompt, showHubPopup, lockedUser]);

  useEffect(() => {
    if (!showInstallModal) return undefined;
    const handleEscape = (event) => {
      if (event.key !== "Escape") return;
      setShowInstallModal(false);
      setDeferredInstallPrompt(null);
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [showInstallModal]);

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
      const snapshot = await get(ref(database, `users/${normalizedUsername}`));
      const person = snapshot.val();
      if (!person && normalizedUsername === "admin" && passcode === "1234") {
        const usersSnapshot = await get(ref(database, "users"));
        if (!usersSnapshot.exists()) {
          const admin = { name: "Administrator", role: "System Administrator", passcode: "1234" };
          await set(ref(database, "users/admin"), admin);
          rememberUsername("admin");
          await waitForMinimumLoading();
          onLogin({ id: "admin", ...admin });
          return;
        }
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

  const installApp = async () => {
    if (!deferredInstallPrompt) return;
    setInstallError("");
    try {
      await deferredInstallPrompt.prompt();
      const { outcome } = await deferredInstallPrompt.userChoice;
      if (outcome === "accepted") {
        localStorage.setItem(APP_INSTALLED_KEY, "true");
      }
      setDeferredInstallPrompt(null);
      setShowInstallModal(false);
    } catch (installPromptError) {
      setInstallError(installPromptError instanceof Error
        ? `Could not open the installation prompt: ${installPromptError.message}`
        : "Could not open the installation prompt.");
    }
  };
  const dismissInstallModal = () => {
    setShowInstallModal(false);
    setDeferredInstallPrompt(null);
  };

  if (busy) return <LoadingScreen message="Signing in to NIA Property HUB..." />;

  return <>
    <main className={lockedUser ? "login-shell session-locked" : "login-shell"}>
      <section className="login-panel">
        <img className="brand-mark" src={`${import.meta.env.BASE_URL}NIA-LOGO.png`} alt="National Irrigation Administration logo" />
        {!lockedUser && <p className="eyebrow">NIA • Property HUB</p>}
        <h1>{lockedUser ? "Session locked." : "Welcome back."}</h1>
        <p className="muted login-intro">{lockedUser ? "Enter your passcode" : "Sign in to continue."}</p>
        <form onSubmit={(event) => { event.preventDefault(); submit(); }} className="login-form">
          {usernameLocked ? <div className={`passcode-session${lockedUser ? " locked-passcode-session" : ""}`}><div>{!lockedUser && <span className="muted small">Signing in as</span>}<strong>{username}</strong></div>{!lockedUser && <button type="button" className="text-button" onClick={() => { setUsernameLocked(false); setUsername(""); setDigits(["", "", "", ""]); }}>Change account</button>}</div> : <><label htmlFor="username">Username / ID</label><input id="username" value={username} onChange={(event) => { setUsername(event.target.value); setDigits(["", "", "", ""]); }} placeholder="Enter your username" autoComplete="username" /> </>}
          {!lockedUser && <div className="label-row"><label>4-digit passcode</label></div>}
          <div key={invalidAttempt} className={`passcode-row${invalidAttempt ? " invalid-attempt" : ""}`}>
            {digits.map((digit, index) => <input key={index} id={`passcode-${index}`} type="password" inputMode="numeric" autoComplete={index === 0 ? "one-time-code" : "off"} maxLength="4" value={digit} onChange={(event) => changeDigit(event.target.value, index)} onKeyDown={(event) => event.key === "Backspace" && !digit && previousPasscodeIndex(index, digit) !== index && document.getElementById(`passcode-${index - 1}`)?.focus()} aria-label={`Passcode digit ${index + 1}`} aria-invalid={Boolean(error)} aria-describedby={error ? "login-error" : undefined} autoFocus={Boolean(lockedUser && index === 0)} />)}
          </div>
          {error && <p className="form-error" id="login-error" role="alert">{error}</p>}
          {!lockedUser && <button className="primary-button wide" disabled={busy || !username || digits.join("").length !== 4}>{busy ? "Signing in..." : "Sign in"} <ArrowRight size={17} /></button>}
        </form>
      </section>
    </main>
    <DeveloperCreditWidget />
    {showInstallModal && <Modal title="Install NIA Property HUB" onClose={dismissInstallModal} className="install-app-modal">
      <p className="muted">Click Install to add the application to your device for quick access.</p>
      {installError && <p className="form-error" role="alert">{installError}</p>}
      <div className="install-app-actions">
        {deferredInstallPrompt && <button className="primary-button" onClick={installApp}><Download size={16} /> Install</button>}
        <button className="secondary-button" onClick={dismissInstallModal}>Not now</button>
      </div>
    </Modal>}
  </>;
}

function Directory({ people, currentUser, onSelect, onBackToSystems, onLogout, onUserUpdated, notice, setNotice }) {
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
    <Header currentUser={currentUser} onLogout={onLogout} onUserUpdated={onUserUpdated} />
    <main className="page-content directory-page">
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

function SystemMenu({ currentUser, onOpenPcRis, onOpenIar, onOpenPoReport, onOpenPurchaseOrderList, onOpenRpcppe, onLogout, onUserUpdated }) {
  const [propertyTagSettings, setPropertyTagSettings] = useState(restorePropertyTagQrSettings);
  const [showPropertyTagQr, setShowPropertyTagQr] = useState(false);
  const [showPropertyTagSettings, setShowPropertyTagSettings] = useState(false);
  const [propertyTagSettingsDraft, setPropertyTagSettingsDraft] = useState(propertyTagSettings);
  const [propertyTagSettingsError, setPropertyTagSettingsError] = useState("");
  const [systemOrder, setSystemOrder] = useState(restoreSystemDirectoryOrder);
  const [showSystemOrderSettings, setShowSystemOrderSettings] = useState(false);
  const [closingSystemOrderSettings, setClosingSystemOrderSettings] = useState(false);
  const [draggedSystemId, setDraggedSystemId] = useState(null);
  const [settingsIconAnimation, setSettingsIconAnimation] = useState(0);
  const systemOrderCloseTimeout = useRef(null);
  const systemOptions = [
    { id: "pc-ris", name: "PC / RIS", description: "Personnel and records", icon: <Users size={22} />, onClick: onOpenPcRis },
    { id: "iar", name: "IAR", description: "PR series tracking", icon: <ClipboardList size={22} />, onClick: onOpenIar },
    { id: "po-report", name: "PO REPORT", description: "Purchase order submissions", icon: <FilePenLine size={22} />, onClick: onOpenPoReport },
    { id: "purchase-order-list", name: "Purchase Order List", description: "Purchase order records", icon: <ShoppingCart size={22} />, onClick: onOpenPurchaseOrderList },
    { id: "property-tag-qr", name: propertyTagSettings.name, description: "Property tag QR website", icon: <QrCode size={22} />, onClick: () => setShowPropertyTagQr(true) },
    { id: "rpcppe", name: "RPCPPE", description: "Physical inventory and summary", icon: <FileSpreadsheet size={22} />, onClick: onOpenRpcppe }
  ];
  const orderedSystemOptions = systemOrder.map((id) => systemOptions.find((option) => option.id === id)).filter(Boolean);
  const directoryColumnCount = Math.max(1, Math.ceil(orderedSystemOptions.length / 5));
  const directoryLayoutStyle = {
    gridTemplateColumns: `repeat(${directoryColumnCount}, minmax(0, 1fr))`
  };

  useEffect(() => () => {
    if (systemOrderCloseTimeout.current !== null) window.clearTimeout(systemOrderCloseTimeout.current);
  }, []);

  const openSystemOrderSettings = () => {
    if (systemOrderCloseTimeout.current !== null) {
      window.clearTimeout(systemOrderCloseTimeout.current);
      systemOrderCloseTimeout.current = null;
    }
    setSettingsIconAnimation((current) => current + 1);
    setClosingSystemOrderSettings(false);
    setShowSystemOrderSettings(true);
  };
  const closeSystemOrderSettings = () => {
    if (systemOrderCloseTimeout.current !== null) return;
    setSettingsIconAnimation((current) => current + 1);
    setClosingSystemOrderSettings(true);
    systemOrderCloseTimeout.current = window.setTimeout(() => {
      setShowSystemOrderSettings(false);
      setClosingSystemOrderSettings(false);
      systemOrderCloseTimeout.current = null;
    }, 180);
  };
  const openPropertyTagSettings = () => {
    setPropertyTagSettingsDraft(propertyTagSettings);
    setPropertyTagSettingsError("");
    setShowPropertyTagSettings(true);
  };
  const reorderSystem = (sourceId, targetId) => {
    if (!sourceId || sourceId === targetId) return;
    const sourceIndex = systemOrder.indexOf(sourceId);
    const targetIndex = systemOrder.indexOf(targetId);
    if (sourceIndex < 0 || targetIndex < 0) return;
    const nextOrder = [...systemOrder];
    nextOrder.splice(targetIndex, 0, nextOrder.splice(sourceIndex, 1)[0]);
    setSystemOrder(nextOrder);
    localStorage.setItem(SYSTEM_DIRECTORY_ORDER_KEY, JSON.stringify(nextOrder));
  };
  const startSystemDrag = (event, id) => {
    setDraggedSystemId(id);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", id);
  };
  const dropSystem = (event, targetId) => {
    event.preventDefault();
    reorderSystem(event.dataTransfer.getData("text/plain") || draggedSystemId, targetId);
    setDraggedSystemId(null);
  };
  const savePropertyTagSettings = (event) => {
    event.preventDefault();
    const name = propertyTagSettingsDraft.name.trim();
    const url = propertyTagSettingsDraft.url.trim();
    if (!name) {
      setPropertyTagSettingsError("Enter a name for the button.");
      return;
    }
    if (!isHttpUrl(url)) {
      setPropertyTagSettingsError("Enter a valid HTTP or HTTPS website link.");
      return;
    }
    const updatedSettings = { name, url };
    localStorage.setItem(PROPERTY_TAG_QR_SETTINGS_KEY, JSON.stringify(updatedSettings));
    setPropertyTagSettings(updatedSettings);
    setShowPropertyTagSettings(false);
  };

  return <div className="app-shell">
    <Header currentUser={currentUser} onLogout={onLogout} onUserUpdated={onUserUpdated} />
    <main className="system-menu-page">
      {!showPropertyTagQr && <div className="system-directory-toolbar">
        <button type="button" className="system-directory-settings" onClick={openSystemOrderSettings} aria-label="Arrange directory buttons" title="Arrange directory buttons">
          <Settings key={settingsIconAnimation} className="system-directory-settings-icon" size={25} aria-hidden="true" />
        </button>
      </div>}
      <div className="system-menu-content">
        <div className="system-menu-heading">
          <img className="system-menu-logo" src={propertyHubMain} alt="NIA Property HUB" />
          <p className="system-menu-brand">NIA PROPERTY HUB</p>
          {showPropertyTagQr && <>
            <h1>Property Tag QR</h1>
            <p className="muted">Open the Property Tag QR website or update its settings.</p>
          </>}
        </div>
        {showPropertyTagQr ? <>
          <div className="system-menu-options property-tag-actions">
            <a className="system-menu-button property-tag-proceed" href={propertyTagSettings.url} target="_blank" rel="noopener noreferrer">
              <span className="system-menu-icon"><QrCode size={22} /></span>
              <span className="system-menu-label"><strong>{propertyTagSettings.name}</strong><small>Open website in a new tab</small></span>
              <ArrowRight size={19} />
            </a>
            <button className="system-menu-button property-tag-settings" onClick={openPropertyTagSettings}>
              <span className="system-menu-icon"><Settings size={22} /></span>
              <span className="system-menu-label"><strong>Settings</strong><small>Edit button name and website link</small></span>
              <ArrowRight size={19} />
            </button>
            <button className="property-tag-back" onClick={() => setShowPropertyTagQr(false)}><ArrowLeft size={16} /> Back to systems</button>
          </div>
        </> : <>
          <nav className="system-menu-options system-directory-options" style={directoryLayoutStyle} aria-label="Property systems">
            {orderedSystemOptions.map((option) => <button key={option.id} className={`system-menu-button ${option.id}`} onClick={option.onClick}>
              <span className="system-menu-icon">{option.icon}</span>
              <span className="system-menu-label"><strong>{option.name}</strong><small>{option.description}</small></span>
              <ArrowRight size={19} />
            </button>)}
          </nav>
        </>}
      </div>
    </main>
    {showPropertyTagSettings && <Modal title="Property Tag QR settings" onClose={() => setShowPropertyTagSettings(false)}>
      <form className="modal-form" onSubmit={savePropertyTagSettings}>
        <Field label="Button name" value={propertyTagSettingsDraft.name} onChange={(name) => setPropertyTagSettingsDraft({ ...propertyTagSettingsDraft, name })} required maxLength={60} />
        <Field label="Website link" type="url" value={propertyTagSettingsDraft.url} onChange={(url) => setPropertyTagSettingsDraft({ ...propertyTagSettingsDraft, url })} required />
        {propertyTagSettingsError && <p className="form-error" role="alert">{propertyTagSettingsError}</p>}
        <button className="primary-button wide" type="submit">Save settings <Check size={17} /></button>
      </form>
    </Modal>}
    {showSystemOrderSettings && <Modal title="Arrange directory buttons" className={`system-order-modal${closingSystemOrderSettings ? " is-closing" : ""}`} onClose={closeSystemOrderSettings}>
      <p className="system-order-help">Drag and drop the systems to choose their order in the directory.</p>
      <ol className="system-order-list" aria-label="Directory button order">
        {orderedSystemOptions.map((option) => <li
          key={option.id}
          className={`system-order-item${draggedSystemId === option.id ? " is-dragging" : ""}`}
          draggable="true"
          tabIndex={0}
          aria-label={`${option.name}. Drag to arrange, or use the up and down arrow keys.`}
          onKeyDown={(event) => {
            if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
            event.preventDefault();
            const index = systemOrder.indexOf(option.id);
            const target = systemOrder[index + (event.key === "ArrowUp" ? -1 : 1)];
            if (target) reorderSystem(option.id, target);
          }}
          onDragStart={(event) => startSystemDrag(event, option.id)}
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => dropSystem(event, option.id)}
          onDragEnd={() => setDraggedSystemId(null)}
        >
          <GripVertical size={18} aria-hidden="true" />
          <span>{option.name}</span>
        </li>)}
      </ol>
      <button type="button" className="secondary-button system-order-close" onClick={closeSystemOrderSettings}>Close</button>
    </Modal>}
  </div>;
}

function PoReportWorkspace({ currentUser, onBack, onLogout, onUserUpdated, notice, setNotice }) {
  const [tab, setTab] = useState(() => restoreTab(PO_REPORT_TAB_KEY));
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
  useEffect(() => sessionStorage.setItem(PO_REPORT_TAB_KEY, tab), [tab]);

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
    <Header currentUser={currentUser} onLogout={onLogout} onUserUpdated={onUserUpdated} />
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

function createRpcppeEntryForm() {
  return {
    article: "",
    articleOther: "",
    accountCode: "",
    newAccountCode: "",
    accountDescription: "",
    printCategoryCustom: false,
    description: "",
    propertyNumber: "",
    unitOfMeasure: "",
    unitOfMeasureOther: "",
    unitValue: "",
    propertyCardQuantity: "",
    physicalCountQuantity: "",
    remarks: ""
  };
}

function getRpcppeCategoryOptionValue(category) {
  return category.newAccountCode || `custom:${category.description.trim().toLowerCase()}`;
}

function RpcppeWorkspace({ currentUser, onBack, onLogout, onUserUpdated, notice, setNotice }) {
  const [activeSection, setActiveSection] = useState(null);
  const [tab, setTab] = useState(() => restoreTab(RPCPPE_TAB_KEY));
  const [reportDate, setReportDate] = useState(() => `${getLocalDateInputValue().slice(0, 7)}-01`);
  const [recordsBySection, setRecordsBySection] = useState({});
  const [loadingRecords, setLoadingRecords] = useState(true);
  const [recordLoadFailed, setRecordLoadFailed] = useState(false);
  const [form, setForm] = useState(createRpcppeEntryForm);
  const [editingId, setEditingId] = useState("");
  const [saving, setSaving] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [filterField, setFilterField] = useState("all");
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [showRemoveConfirmation, setShowRemoveConfirmation] = useState(false);
  const [showWorkbookPreview, setShowWorkbookPreview] = useState(false);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [printSettings, setPrintSettings] = useState(restoreRpcppePrintSettings);
  const [customCategoriesByFund, setCustomCategoriesByFund] = useState(restoreRpcppeCustomCategories);
  const [addingCustomCategory, setAddingCustomCategory] = useState(false);
  const [newCustomCategoryName, setNewCustomCategoryName] = useState("");
  const [printSettingsStatus, setPrintSettingsStatus] = useState("");
  const printFrame = useRef(null);
  const [previewSheet, setPreviewSheet] = useState("summary");
  const [exporting, setExporting] = useState(false);
  const summary = useMemo(() => buildRpcppeSummaryRows(recordsBySection), [recordsBySection]);
  const sectionRecords = activeSection && activeSection !== "summary" ? recordsBySection[activeSection] || [] : [];
  const activeFund = RPCPPE_FUNDS.find((fund) => fund.key === activeSection);
  const isProcess = activeSection === RPCPPE_PROCESS_KEY;
  const sectionLabel = activeFund ? activeFund.label : isProcess ? "PROCESS" : "";
  const printCategoryChoices = activeFund
    ? getRpcppeCategoriesForFund(activeFund.key, customCategoriesByFund, sectionRecords)
    : [];
  const selectedPrintCategory = printCategoryChoices.find((category) =>
    (form.newAccountCode && category.newAccountCode === form.newAccountCode)
    || category.description.trim().toLowerCase() === String(form.accountDescription || "").trim().toLowerCase()
  );
  const filteredRecords = useMemo(() => [...sectionRecords]
    .sort((left, right) => Number(right.createdAt || 0) - Number(left.createdAt || 0))
    .filter((record) => matchesRpcppeRecord(record, appliedSearch, filterField)), [sectionRecords, appliedSearch, filterField]);
  const allVisibleSelected = filteredRecords.length > 0 && filteredRecords.every((record) => selectedIds.has(record.id));
  const previewTabs = [
    { key: "summary", label: getRpcppePeriodLabel(reportDate) },
    ...RPCPPE_FUNDS.map((fund) => ({ key: fund.key, label: fund.label })),
    { key: RPCPPE_PROCESS_KEY, label: "process" }
  ];

  useEffect(() => onValue(ref(database, "rpcppeRecords"), (snapshot) => {
    const data = snapshot.val() || {};
    const sectionKeys = [...RPCPPE_FUNDS.map((fund) => fund.key), RPCPPE_PROCESS_KEY];
    const nextRecords = Object.fromEntries(sectionKeys.map((key) => {
      const sectionData = data[key] && typeof data[key] === "object" ? data[key] : {};
      return [key, Object.entries(sectionData).map(([id, record]) => ({ id, ...record }))];
    }));
    setRecordsBySection(nextRecords);
    setRecordLoadFailed(false);
    setLoadingRecords(false);
  }, () => {
    setRecordLoadFailed(true);
    setLoadingRecords(false);
    setNotice({ type: "error", text: "Unable to load RPCPPE records. Check your Firebase Realtime Database rules." });
  }), [setNotice]);
  useEffect(() => sessionStorage.setItem(RPCPPE_TAB_KEY, tab), [tab]);

  const goToSection = (sectionKey) => {
    setActiveSection(sectionKey);
    setTab("fillup");
    setForm(createRpcppeEntryForm());
    setEditingId("");
    setAddingCustomCategory(false);
    setNewCustomCategoryName("");
    setSearchText("");
    setAppliedSearch("");
    setSelectedIds(new Set());
    setFilterField("all");
  };
  const returnToDirectory = () => {
    setActiveSection(null);
    setSelectedIds(new Set());
    setEditingId("");
  };
  const setFormField = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const setAccountCategory = (category) => setForm((current) => ({
    ...current,
    accountCode: category.accountCode || "",
    newAccountCode: category.newAccountCode || "",
    accountDescription: category.description,
    printCategoryCustom: Boolean(category.custom)
  }));
  const addCustomCategoryChoice = () => {
    const description = newCustomCategoryName.trim();
    if (!activeFund || !description) {
      setNotice({ type: "error", text: "Enter a category name before adding it." });
      return;
    }
    const normalizedName = description.toLowerCase();
    const existing = printCategoryChoices.find((category) =>
      category.description.trim().toLowerCase() === normalizedName
    );
    if (existing) {
      setAccountCategory(existing);
      setAddingCustomCategory(false);
      setNewCustomCategoryName("");
      return;
    }
    const account = RPCPPE_ACCOUNTS.find((item) =>
      item.description.trim().toLowerCase() === normalizedName
    );
    const category = {
      accountCode: account?.accountCode || "",
      newAccountCode: account?.newAccountCode || "",
      description: account?.description || description,
      custom: true
    };
    const nextCategories = {
      ...customCategoriesByFund,
      [activeFund.key]: [...(customCategoriesByFund[activeFund.key] || []), category]
    };
    try {
      localStorage.setItem(RPCPPE_CATEGORIES_STORAGE_KEY, JSON.stringify(nextCategories));
      setCustomCategoriesByFund(nextCategories);
      setAccountCategory(category);
      setAddingCustomCategory(false);
      setNewCustomCategoryName("");
      setNotice({ type: "success", text: `${category.description} was added to ${activeFund.label} category choices.` });
    } catch {
      setNotice({ type: "error", text: "Could not save this category choice in the browser." });
    }
  };
  const formRecord = {
    ...form,
    article: form.article === "Other" ? form.articleOther : form.article,
    unitOfMeasure: form.unitOfMeasure === "Other" ? form.unitOfMeasureOther : form.unitOfMeasure
  };
  const previewRecord = activeSection && activeSection !== "summary"
    ? normalizeRpcppeRecord(formRecord, activeSection)
    : null;

  const saveEntry = async (event) => {
    event.preventDefault();
    const error = validateRpcppeRecord(formRecord, activeSection);
    if (error) {
      setNotice({ type: "error", text: error });
      return;
    }

    setSaving(true);
    const record = normalizeRpcppeRecord(formRecord, activeSection);
    try {
      if (editingId) {
        await update(ref(database, `rpcppeRecords/${activeSection}/${editingId}`), { ...record, updatedAt: Date.now() });
        setNotice({ type: "success", text: `${sectionLabel} entry updated.` });
      } else {
        await push(ref(database, `rpcppeRecords/${activeSection}`), { ...record, createdAt: Date.now() });
        setNotice({ type: "success", text: `${sectionLabel} entry saved.` });
      }
      setForm(createRpcppeEntryForm());
      setEditingId("");
    } catch {
      setNotice({ type: "error", text: `Could not save the ${sectionLabel} entry. Check your Firebase permissions.` });
    } finally {
      setSaving(false);
    }
  };

  const editEntry = (record) => {
    const normalizeAccountDescription = (value) => String(value ?? "").toLowerCase().replace(/[^a-z0-9]/g, "").replace(/s$/, "");
    const selectedAccount = RPCPPE_ACCOUNTS.find((account) =>
      account.newAccountCode === record.newAccountCode
      || normalizeAccountDescription(account.description) === normalizeAccountDescription(record.accountDescription)
    );
    const articleIsListed = RPCPPE_ARTICLES.includes(record.article);
    const unitIsListed = RPCPPE_UNIT_MEASURES.includes(record.unitOfMeasure);
    setForm({
      ...createRpcppeEntryForm(),
      ...record,
      accountCode: selectedAccount?.accountCode ?? record.accountCode,
      newAccountCode: selectedAccount?.newAccountCode ?? record.newAccountCode,
      accountDescription: selectedAccount?.description ?? record.accountDescription,
      article: articleIsListed ? record.article : "Other",
      articleOther: articleIsListed ? "" : record.article,
      unitOfMeasure: unitIsListed ? record.unitOfMeasure : "Other",
      unitOfMeasureOther: unitIsListed ? "" : record.unitOfMeasure,
      unitValue: String(record.unitValue ?? ""),
      propertyCardQuantity: String(record.propertyCardQuantity ?? ""),
      physicalCountQuantity: String(record.physicalCountQuantity ?? "")
    });
    setEditingId(record.id);
    setTab("fillup");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleSelected = (id) => setSelectedIds((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  const toggleAllVisible = () => setSelectedIds((current) => {
    const next = new Set(current);
    if (allVisibleSelected) filteredRecords.forEach((record) => next.delete(record.id));
    else filteredRecords.forEach((record) => next.add(record.id));
    return next;
  });
  const removeSelected = async () => {
    const ids = [...selectedIds];
    if (!activeSection || !ids.length) return;
    try {
      await Promise.all(ids.map((id) => remove(ref(database, `rpcppeRecords/${activeSection}/${id}`))));
      setSelectedIds(new Set());
      setShowRemoveConfirmation(false);
      setNotice({ type: "success", text: `Removed ${ids.length} ${sectionLabel} entr${ids.length === 1 ? "y" : "ies"}.` });
    } catch {
      setNotice({ type: "error", text: `Could not remove the selected ${sectionLabel} entries. Check your Firebase permissions.` });
    }
  };

  const previewWorkbook = () => {
    setPreviewSheet("summary");
    setShowWorkbookPreview(true);
  };
  const exportWorkbook = async () => {
    setExporting(true);
    try {
      const { default: writeXlsxFile } = await import("write-excel-file/browser");
      const sheets = buildRpcppeWorkbookSheets(recordsBySection, reportDate, {
        printSettings,
        customCategoriesByFund
      });
      await writeXlsxFile(sheets, {
        features: [RPCPPE_PAGE_BREAK_PREVIEW_FEATURE],
        fontFamily: "Times New Roman",
        fontSize: 8
      }).toFile(`RPCPPE-${new Date().getFullYear()}.xlsx`);
      setNotice({ type: "success", text: "RPCPPE workbook exported with print-ready summary and fund worksheets." });
    } catch (error) {
      setNotice({
        type: "error",
        text: error instanceof Error ? `Could not export the RPCPPE workbook: ${error.message}` : "Could not export the RPCPPE workbook."
      });
    } finally {
      setExporting(false);
    }
  };
  const updatePrintSignatory = (listName, index, field, value) => {
    setPrintSettingsStatus("");
    setPrintSettings((current) => ({
      ...current,
      [listName]: current[listName].map((signatory, signatoryIndex) =>
        signatoryIndex === index ? { ...signatory, [field]: value } : signatory
      )
    }));
  };
  const savePrintSettings = () => {
    try {
      localStorage.setItem(RPCPPE_PRINT_SETTINGS_KEY, JSON.stringify(printSettings));
      setPrintSettingsStatus("Print names saved as defaults on this device.");
      setNotice({ type: "success", text: "RPCPPE print names saved as defaults." });
    } catch {
      setPrintSettingsStatus("Could not save print names in this browser.");
      setNotice({ type: "error", text: "Could not save the RPCPPE print names in this browser." });
    }
  };
  const updateAccountable = (field, value) => {
    setPrintSettingsStatus("");
    setPrintSettings((current) => ({
      ...current,
      accountable: { ...current.accountable, [field]: value }
    }));
  };
  const printA4Report = () => {
    const printWindow = printFrame.current?.contentWindow;
    if (!printWindow) {
      setNotice({ type: "error", text: "The RPCPPE A4 preview is not ready to print." });
      return;
    }
    printWindow.focus();
    printWindow.print();
  };

  const entryTable = (records, readOnly = false) => <RpcppeRecordTable
    records={records}
    isProcess={isProcess}
    readOnly={readOnly}
    selectedIds={selectedIds}
    allSelected={allVisibleSelected}
    onToggleAll={toggleAllVisible}
    onToggle={toggleSelected}
    onEdit={editEntry}
  />;
  const workspaceActions = <>
    <label className="rpcppe-date-field"><span>Month and year</span><input type="month" required value={reportDate.slice(0, 7)} onChange={(event) => setReportDate(event.target.value ? `${event.target.value}-01` : `${getLocalDateInputValue().slice(0, 7)}-01`)} /></label>
    <button className="secondary-button" disabled={loadingRecords || recordLoadFailed} onClick={previewWorkbook}>Preview workbook</button>
    {activeSection !== RPCPPE_PROCESS_KEY && <button className="secondary-button" disabled={loadingRecords || recordLoadFailed} onClick={() => setShowPrintPreview(true)}><Printer size={16} /> Print A4</button>}
    <button className="primary-button" disabled={loadingRecords || recordLoadFailed || exporting} onClick={exportWorkbook}><Download size={16} /> {loadingRecords ? "Loading..." : exporting ? "Exporting..." : "Export Excel"}</button>
  </>;
  const printFundKey = activeFund?.key || "501-cob";
  const printRecords = activeFund
    ? recordsBySection[activeFund.key] || []
    : activeSection === null ? recordsBySection["501-cob"] || [] : [];
  const printHtml = buildRpcppePrintHtml({
    summary,
    records: printRecords,
    reportDate,
    settings: printSettings,
    fundKey: printFundKey,
    customCategoriesByFund,
    includeSummary: activeSection === null || activeSection === "summary",
    includeFund: activeSection === null || Boolean(activeFund)
  });
  const renderSignatoryFields = (listName, title) => <fieldset className="rpcppe-print-signatory-group">
    <legend>{title}</legend>
    {printSettings[listName].map((signatory, index) => <div className="rpcppe-print-signatory" key={signatory.label}>
      <strong>{signatory.label}</strong>
      <label className="field"><span>Name</span><input value={signatory.name} onChange={(event) => updatePrintSignatory(listName, index, "name", event.target.value)} /></label>
      <label className="field"><span>Position / title</span><input value={signatory.title} onChange={(event) => updatePrintSignatory(listName, index, "title", event.target.value)} /></label>
    </div>)}
  </fieldset>;

  return <div className="app-shell">
    <Header currentUser={currentUser} onLogout={onLogout} onUserUpdated={onUserUpdated} />
    <main className="page-content workspace rpcppe-workspace">
      <div className="workspace-heading rpcppe-workspace-heading">
        <button className="back-button" onClick={activeSection ? returnToDirectory : onBack}><ArrowLeft size={16} /> {activeSection ? "RPCPPE directory" : "Directory"}</button>
        <div className="system-title rpcppe-title"><span className="system-title-icon"><FileSpreadsheet size={28} /></span><span><strong>RPCPPE</strong><em>ANNUAL PROPERTY INVENTORY</em></span></div>
      </div>
      {activeSection !== null && <div className="rpcppe-workspace-actions">{workspaceActions}</div>}
      {notice && <Notice notice={notice} onClose={() => setNotice(null)} />}

      {activeSection === null ? <section className="rpcppe-directory">
        <div className="rpcppe-directory-heading">
          <div className="rpcppe-page-intro"><h1>RPCPPE</h1><p className="muted">Choose a worksheet. Fund entries automatically update the summary totals.</p></div>
          <div className="rpcppe-workspace-actions">{workspaceActions}</div>
        </div>
        <nav className="rpcppe-directory-grid" aria-label="RPCPPE worksheets">
          <button className="rpcppe-directory-card rpcppe-summary-directory-card" onClick={() => goToSection("summary")}>
            <span className="rpcppe-directory-icon"><FileSpreadsheet size={22} /></span><span><strong>Summary</strong><small>{getRpcppePeriodLabel(reportDate)}</small></span><ArrowRight size={19} />
          </button>
          {RPCPPE_FUNDS.map((fund) => <button className="rpcppe-directory-card" key={fund.key} onClick={() => goToSection(fund.key)}>
            <span className="rpcppe-directory-icon"><ClipboardList size={22} /></span><span><strong>{fund.label}</strong><small>{recordsBySection[fund.key]?.length || 0} inventory entries</small></span><ArrowRight size={19} />
          </button>)}
          <button className="rpcppe-directory-card rpcppe-process-directory-card" onClick={() => goToSection(RPCPPE_PROCESS_KEY)}>
            <span className="rpcppe-directory-icon"><FilePenLine size={22} /></span><span><strong>PROCESS</strong><small>{recordsBySection[RPCPPE_PROCESS_KEY]?.length || 0} notes</small></span><ArrowRight size={19} />
          </button>
        </nav>
      </section> : activeSection === "summary" ? <section className="rpcppe-summary-card">
        <div className="rpcppe-section-heading"><div><p className="eyebrow">SUMMARY WORKSHEET</p><h1>{getRpcppePeriodLabel(reportDate)}</h1><p className="muted">Fund totals are calculated from each saved item's unit value. PROCESS notes are excluded.</p></div><strong className="rpcppe-summary-total">{formatRpcppeCurrency(summary.total.grandTotal)}</strong></div>
        <RpcppeSummaryTable summary={summary} />
      </section> : <section className="rpcppe-sheet-workspace">
        <div className="rpcppe-sheet-heading"><div><p className="eyebrow">{isProcess ? "NOTES WORKSHEET" : "FUND WORKSHEET"}</p><h1>{sectionLabel}</h1><p className="muted">{isProcess ? "Save process notes separately; they are not included in the summary totals." : `Inventory entries saved here are totaled in ${getRpcppePeriodLabel(reportDate)}.`}</p></div><span className="rpcppe-record-count">{sectionRecords.length} entries</span></div>
        <nav className="tabs rpcppe-tabs" aria-label={`${sectionLabel} sections`}>
          <button className={tab === "fillup" ? "active" : ""} onClick={() => setTab("fillup")}><FilePenLine size={17} /> Fill up</button>
          <button className={tab === "database" ? "active" : ""} onClick={() => setTab("database")}><Database size={17} /> Database</button>
        </nav>
        {tab === "fillup" ? <section className="form-layout single-column">
          <div className="form-card glass-card rpcppe-entry-card">
            <div className="section-title"><div className="icon-tile rpcppe-icon-tile"><FileSpreadsheet size={20} /></div><div><h2>{editingId ? "Edit entry" : `New ${sectionLabel} entry`}</h2><p className="muted">Enter the asset details for the {sectionLabel} worksheet.</p></div></div>
            <form onSubmit={saveEntry}>
              <div className="rpcppe-form-grid">
                <label className="field"><span>Article</span><select required value={form.article === "Other" ? "Other" : RPCPPE_ARTICLES.includes(form.article) ? form.article : ""} onChange={(event) => setFormField("article", event.target.value)}><option value="">Select an article</option>{RPCPPE_ARTICLES.map((article) => <option key={article} value={article}>{article}</option>)}</select></label>
                {form.article === "Other" && <Field label="Custom article" required value={form.articleOther} onChange={(value) => setFormField("articleOther", value)} />}
                {!isProcess && <label className="field"><span>Print page category</span><select value={addingCustomCategory ? "__add_custom__" : selectedPrintCategory ? getRpcppeCategoryOptionValue(selectedPrintCategory) : ""} onChange={(event) => {
                  if (event.target.value === "__add_custom__") {
                    setAddingCustomCategory(true);
                    setNewCustomCategoryName("");
                    return;
                  }
                  setAddingCustomCategory(false);
                  const category = printCategoryChoices.find((item) => getRpcppeCategoryOptionValue(item) === event.target.value);
                  if (category) setAccountCategory(category);
                  else setForm((current) => ({ ...current, accountCode: "", newAccountCode: "", accountDescription: "", printCategoryCustom: false }));
                }}><option value="">Select a category</option>{printCategoryChoices.map((category) => <option key={getRpcppeCategoryOptionValue(category)} value={getRpcppeCategoryOptionValue(category)}>{category.newAccountCode ? `${category.accountCode || "—"} · ${category.newAccountCode} · ` : ""}{category.description}</option>)}<option value="__add_custom__">Add a new category...</option></select></label>}
                {!isProcess && addingCustomCategory && <div className="rpcppe-add-category">
                  <Field label={`New ${sectionLabel} category name`} value={newCustomCategoryName} onChange={setNewCustomCategoryName} placeholder="Type a category name" />
                  <button className="secondary-button" type="button" disabled={!newCustomCategoryName.trim()} onClick={addCustomCategoryChoice}><Plus size={16} /> Add category</button>
                </div>}
                {!isProcess && <Field label="Account code" value={form.accountCode} onChange={(value) => setFormField("accountCode", value)} placeholder="e.g. 221" />}
                {!isProcess && <Field label="New account code (optional for custom categories)" value={form.newAccountCode} onChange={(value) => setFormField("newAccountCode", value)} placeholder="e.g. 1-06-05-020" />}
                {!isProcess && <Field label="Print title / summary description" required value={form.accountDescription} onChange={(value) => setFormField("accountDescription", value)} placeholder="e.g. Office Equipment" />}
                <Field label="Description" required value={form.description} onChange={(value) => setFormField("description", value)} placeholder="Asset description" />
                <Field label="Property number" required value={form.propertyNumber} onChange={(value) => setFormField("propertyNumber", value)} />
                <label className="field"><span>Unit of measure</span><select required value={form.unitOfMeasure === "Other" ? "Other" : RPCPPE_UNIT_MEASURES.includes(form.unitOfMeasure) ? form.unitOfMeasure : ""} onChange={(event) => setFormField("unitOfMeasure", event.target.value)}><option value="">Select a unit</option>{RPCPPE_UNIT_MEASURES.map((unit) => <option key={unit} value={unit}>{unit}</option>)}</select></label>
                {form.unitOfMeasure === "Other" && <Field label="Custom unit of measure" required value={form.unitOfMeasureOther} onChange={(value) => setFormField("unitOfMeasureOther", value)} />}
                <Field label="Unit value" type="number" min="0" step="0.01" required value={form.unitValue} onChange={(value) => setFormField("unitValue", value)} />
                {!isProcess && <>
                  <Field label="Quantity per property card" type="number" min="0" step="any" value={form.propertyCardQuantity} onChange={(value) => setFormField("propertyCardQuantity", value)} />
                  <Field label="Quantity per physical count" type="number" min="0" step="any" value={form.physicalCountQuantity} onChange={(value) => setFormField("physicalCountQuantity", value)} />
                </>}
                <label className="field rpcppe-remarks-field"><span>Remarks</span><textarea rows="3" value={form.remarks} onChange={(event) => setFormField("remarks", event.target.value)} /></label>
              </div>
              {previewRecord && <div className="rpcppe-entry-preview" aria-live="polite">
                <div><p className="eyebrow">ENTRY PREVIEW</p><strong>{previewRecord.article || "Article"} · {previewRecord.description || "Description"}</strong><span>{previewRecord.propertyNumber || "Property number"} · {previewRecord.unitOfMeasure || "Unit"}</span></div>
                <div><strong>{formatRpcppeCurrency(previewRecord.unitValue)}</strong>{!isProcess && <span>Summary code: {form.newAccountCode || "Not set"}{previewRecord.shortageOverageQuantity === "" ? "" : ` · Variance: ${previewRecord.shortageOverageQuantity}`}</span>}</div>
              </div>}
              <div className="rpcppe-form-actions"><button className={`primary-button ${saving ? "is-saving" : ""}`} disabled={saving}>{saving ? "Saving..." : editingId ? "Save changes" : "Save entry"} <Check size={17} /></button>{editingId && <button className="secondary-button" type="button" onClick={() => { setEditingId(""); setForm(createRpcppeEntryForm()); }}>Cancel edit</button>}</div>
            </form>
          </div>
        </section> : <section className="database-card rpcppe-database-card">
          <div className="database-toolbar rpcppe-database-toolbar">
            <div><h2>{sectionLabel} database</h2><span className="sort-hint">{filteredRecords.length} shown · {sectionRecords.length} total</span></div>
            <form className="database-search rpcppe-database-search" onSubmit={(event) => { event.preventDefault(); setAppliedSearch(searchText); setSelectedIds(new Set()); }}>
              <label className="field rpcppe-filter-field"><span>Filter by</span><select value={filterField} onChange={(event) => setFilterField(event.target.value)}><option value="all">All fields</option><option value="article">Article</option>{!isProcess && <><option value="accountCode">Account code</option><option value="newAccountCode">New account code</option></>}<option value="description">Description</option><option value="propertyNumber">Property number</option><option value="remarks">Remarks</option></select></label>
              <div className="search-box"><Search size={17} /><input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder={`Search ${sectionLabel} entries...`} aria-label={`Search ${sectionLabel} entries`} /></div>
              <button className="secondary-button" type="submit"><Search size={16} /> Search</button>
            </form>
            <div className="toolbar-actions rpcppe-database-actions"><button className="danger-button" disabled={!selectedIds.size} onClick={() => setShowRemoveConfirmation(true)}><Trash2 size={16} /> Remove {selectedIds.size ? `(${selectedIds.size})` : ""}</button></div>
          </div>
          {loadingRecords ? <div className="rpcppe-loading" role="status">Loading RPCPPE records...</div> : entryTable(filteredRecords)}
        </section>}
      </section>}
    </main>
    {showWorkbookPreview && <Modal title="RPCPPE workbook preview" className="rpcppe-preview-modal" onClose={() => setShowWorkbookPreview(false)}>
      <nav className="rpcppe-sheet-tabs" role="tablist" aria-label="Workbook worksheets">{previewTabs.map((sheet) => <button type="button" role="tab" aria-selected={previewSheet === sheet.key} className={previewSheet === sheet.key ? "active" : ""} key={sheet.key} onClick={() => setPreviewSheet(sheet.key)}>{sheet.label}</button>)}</nav>
      <div className="rpcppe-preview-sheet">
        <h3>{previewTabs.find((sheet) => sheet.key === previewSheet)?.label}</h3>
        {previewSheet === "summary" ? <RpcppeSummaryTable summary={summary} /> : <RpcppeRecordTable
          records={[...(recordsBySection[previewSheet] || [])].sort((left, right) => Number(right.createdAt || 0) - Number(left.createdAt || 0))}
          isProcess={previewSheet === RPCPPE_PROCESS_KEY}
          readOnly
        />}
      </div>
      <div className="rpcppe-preview-actions"><button className="secondary-button" onClick={() => setShowWorkbookPreview(false)}>Close preview</button><button className="primary-button" disabled={loadingRecords || recordLoadFailed || exporting} onClick={exportWorkbook}><Download size={16} /> Export Excel</button></div>
    </Modal>}
    {showPrintPreview && <Modal title="RPCPPE A4 print preview" className="rpcppe-print-modal" onClose={() => setShowPrintPreview(false)}>
      <details className="rpcppe-print-settings">
        <summary>Edit default print names</summary>
        <div className="rpcppe-print-settings-grid">
          {renderSignatoryFields("summarySignatories", "Summary signatories")}
          {renderSignatoryFields("cobSignatories", "Fund final-page signatories")}
          <fieldset className="rpcppe-print-signatory-group">
            <legend>Accountability line</legend>
            <label className="field"><span>Accountable person</span><input value={printSettings.accountable.name} onChange={(event) => updateAccountable("name", event.target.value)} /></label>
            <label className="field"><span>Position / title</span><input value={printSettings.accountable.title} onChange={(event) => updateAccountable("title", event.target.value)} /></label>
            <label className="field"><span>Accountability date</span><input value={printSettings.accountable.date} onChange={(event) => updateAccountable("date", event.target.value)} /></label>
          </fieldset>
        </div>
        <button className="secondary-button" type="button" onClick={savePrintSettings}>Save as defaults</button>
        {printSettingsStatus && <p className="rpcppe-print-settings-status" role="status">{printSettingsStatus}</p>}
      </details>
      <iframe ref={printFrame} className="rpcppe-print-frame" srcDoc={printHtml} title="RPCPPE A4 printable pages" />
      <div className="rpcppe-preview-actions"><button className="secondary-button" onClick={() => setShowPrintPreview(false)}>Close preview</button><button className="primary-button" onClick={printA4Report}><Printer size={16} /> Print / Save as PDF</button></div>
    </Modal>}
    {showRemoveConfirmation && <Modal title={`Remove selected ${sectionLabel} entries?`} onClose={() => setShowRemoveConfirmation(false)}>
      <p className="muted">This will permanently remove {selectedIds.size} selected {sectionLabel} entr{selectedIds.size === 1 ? "y" : "ies"}.</p>
      <div className="rpcppe-preview-actions"><button className="secondary-button" onClick={() => setShowRemoveConfirmation(false)}>Cancel</button><button className="danger-button" onClick={removeSelected}><Trash2 size={16} /> Remove selected</button></div>
    </Modal>}
  </div>;
}

function formatRpcppeCurrency(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "0.00";
}

function RpcppeSummaryTable({ summary }) {
  return <div className="table-wrap rpcppe-table-wrap"><table className="rpcppe-summary-table"><thead><tr><th>Account code</th><th>New account code</th><th>Description</th>{RPCPPE_FUNDS.map((fund) => <th key={fund.key}>{fund.label}</th>)}<th>Grand total</th></tr></thead><tbody>
    {summary.rows.map((row) => <tr key={row.newAccountCode || `${row.accountCode}-${row.description}`}><td>{row.accountCode || "—"}</td><td>{row.newAccountCode}</td><td>{row.description}</td>{RPCPPE_FUNDS.map((fund) => <td className="rpcppe-amount-cell" key={fund.key}>{formatRpcppeCurrency(row[fund.key])}</td>)}<td className="rpcppe-amount-cell">{formatRpcppeCurrency(row.grandTotal)}</td></tr>)}
    <tr className="rpcppe-total-row"><td /><td /><th scope="row">TOTAL</th>{RPCPPE_FUNDS.map((fund) => <th className="rpcppe-amount-cell" key={fund.key}>{formatRpcppeCurrency(summary.total[fund.key])}</th>)}<th className="rpcppe-amount-cell">{formatRpcppeCurrency(summary.total.grandTotal)}</th></tr>
  </tbody></table></div>;
}

function RpcppeRecordTable({ records, isProcess, readOnly = false, selectedIds = new Set(), allSelected = false, onToggleAll, onToggle, onEdit }) {
  const headers = isProcess
    ? ["Article", "Description", "Property Number", "Unit of Measure", "Unit Value", "Remarks"]
    : ["Article", "Account Code", "New Account Code", "Account Description", "Description", "Property Number", "Unit of Measure", "Unit Value", "Qty per Property Card", "Qty per Physical Count", "Shortage/Overage Qty", "Shortage/Overage Value", "Remarks"];
  const fields = isProcess
    ? ["article", "description", "propertyNumber", "unitOfMeasure", "unitValue", "remarks"]
    : ["article", "accountCode", "newAccountCode", "accountDescription", "description", "propertyNumber", "unitOfMeasure", "unitValue", "propertyCardQuantity", "physicalCountQuantity", "shortageOverageQuantity", "shortageOverageValue", "remarks"];
  return <div className="table-wrap rpcppe-table-wrap"><table className={`rpcppe-record-table${isProcess ? " is-process" : ""}`}><thead><tr>{!readOnly && <th><input type="checkbox" checked={allSelected} onChange={onToggleAll} aria-label="Select all visible entries" /></th>}{headers.map((header) => <th key={header}>{header}</th>)}{!readOnly && <th>Action</th>}</tr></thead><tbody>
    {records.map((record) => <tr key={record.id}>{!readOnly && <td><input type="checkbox" checked={selectedIds.has(record.id)} onChange={() => onToggle(record.id)} aria-label={`Select ${record.propertyNumber || record.description}`} /></td>}{fields.map((field) => <td className={field.toLowerCase().includes("value") ? "rpcppe-amount-cell" : ""} key={field}>{field.toLowerCase().includes("value") && record[field] !== "" && record[field] != null ? formatRpcppeCurrency(record[field]) : record[field] ?? ""}</td>)}{!readOnly && <td><button className="icon-button" type="button" title={`Edit ${record.propertyNumber || "entry"}`} onClick={() => onEdit(record)}><FilePenLine size={16} /></button></td>}</tr>)}
    {!records.length && <tr><td className="rpcppe-empty-row" colSpan={headers.length + (readOnly ? 0 : 2)}>{readOnly ? "No entries saved." : "No matching entries."}</td></tr>}
  </tbody></table></div>;
}

function PurchaseOrderListWorkspace({ currentUser, onBack, onLogout, onUserUpdated, notice, setNotice }) {
  const [tab, setTab] = useState(() => restoreTab(PO_LIST_TAB_KEY));
  const [form, setForm] = useState({ poNo: "", date: "", dateReceived: "", prNo: "", datePr: "", amount: "", supplier: "", address: "", tin: "" });
  const [records, setRecords] = useState([]);
  const [page, setPage] = useState(1);
  const [pageCursors, setPageCursors] = useState([null]);
  const [hasMore, setHasMore] = useState(false);
  const [lastPage, setLastPage] = useState(null);
  const [loadingPage, setLoadingPage] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedRecordIds, setSelectedRecordIds] = useState(new Set());
  const [editingRecord, setEditingRecord] = useState(null);
  const [editForm, setEditForm] = useState({ poNo: "", date: "", dateReceived: "", prNo: "", datePr: "", amount: "", supplier: "", address: "", tin: "" });
  const [editError, setEditError] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);
  const [showRemoveConfirmation, setShowRemoveConfirmation] = useState(false);
  const [removingSelected, setRemovingSelected] = useState(false);
  const [supplierLookup, setSupplierLookup] = useState(false);
  const [savedSuppliers, setSavedSuppliers] = useState([]);
  const [searchText, setSearchText] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [filterField, setFilterField] = useState("all");
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [importRows, setImportRows] = useState(null);
  const [selectedImportRows, setSelectedImportRows] = useState(new Set());
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const fileInput = useRef(null);
  const pageCursor = pageCursors[page - 1] || null;
  const canGoNext = searchResults !== null
    ? page * 10 < searchResults.length
    : lastPage !== null ? page < lastPage : hasMore;
  const filteredRecords = useMemo(() => {
    if (searchResults !== null) return searchResults.slice((page - 1) * 10, page * 10);
    const needle = appliedSearch.trim().toLowerCase();
    if (!needle) return records;
    if (filterField === "poNo") return records.filter((record) => matchesPurchaseOrderNumberSearch(record, needle));
    return records.filter((record) => {
      const values = filterField === "all" ? Object.values(record) : [record[filterField]];
      return values.some((value) => String(value ?? "").toLowerCase().includes(needle));
    });
  }, [records, appliedSearch, filterField, page, searchResults]);
  const recordCount = searchResults === null ? records.length : searchResults.length;
  const allVisibleSelected = Boolean(filteredRecords.length)
    && filteredRecords.every((record) => selectedRecordIds.has(record.id));
  const invalidSelectedRows = (importRows || []).filter((row, index) => selectedImportRows.has(index) && row.validationError);
  const allImportRowsSelected = Boolean(importRows?.length) && selectedImportRows.size === importRows.length;

  useEffect(() => sessionStorage.setItem(PO_LIST_TAB_KEY, tab), [tab]);

  useEffect(() => {
    let active = true;
    const unsubscribe = onValue(ref(database, "purchaseOrderSuppliers"), (snapshot) => {
      if (!active) return;
      const suppliers = Object.values(snapshot.val() || {})
        .filter((supplier) => supplier && typeof supplier.supplier === "string" && supplier.supplier.trim())
        .map((supplier) => ({
          supplier: supplier.supplier.trim(),
          address: typeof supplier.address === "string" ? supplier.address : "",
          tin: typeof supplier.tin === "string" ? supplier.tin : ""
        }))
        .sort((left, right) => left.supplier.localeCompare(right.supplier, undefined, { sensitivity: "base" }));
      setSavedSuppliers(suppliers);
    }, () => {
      if (active) setNotice({ type: "error", text: "Unable to load saved supplier suggestions. Check your Firebase permissions." });
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [setNotice]);

  useEffect(() => {
    if (tab !== "database") {
      setRecords([]);
      setSearchResults(null);
      setSelectedRecordIds(new Set());
      setLoadError("");
      setLoadingPage(false);
      return undefined;
    }

    if (searchResults !== null) {
      setLoadingPage(false);
      return undefined;
    }

    setLoadingPage(true);
    setLoadError("");
    const ordersRef = ref(database, "purchaseOrders");
    const pageQuery = page === 1 || !pageCursor
      ? query(ordersRef, orderByKey(), limitToLast(10))
      : query(ordersRef, orderByKey(), endBefore(pageCursor), limitToLast(10));
    let active = true;
    const unsubscribe = onValue(pageQuery, (snapshot) => {
      if (!active) return;
      const entries = Object.entries(snapshot.val() || {});
      if (!entries.length && page > 1) {
        setHasMore(false);
        setLastPage(page - 1);
        setPage((current) => current === page ? page - 1 : current);
        setLoadingPage(false);
        return;
      }

      const pageRecords = sortPurchaseOrdersBySeries(entries.map(([id, record]) => ({ id, ...record })).reverse());
      setRecords(pageRecords);
      setHasMore(entries.length === 10);
      if (entries.length < 10) setLastPage(page);
      setPageCursors((current) => {
        const next = current.slice(0, page);
        next[page] = entries.length === 10 ? entries[0][0] : null;
        return next;
      });
      setLoadingPage(false);
    }, () => {
      if (!active) return;
      setLoadError("Unable to load this page of purchase orders. Check your Firebase permissions.");
      setLoadingPage(false);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [tab, page, pageCursor, searchResults]);

  const updateForm = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const updateSupplier = (value) => {
    const matchingSupplier = savedSuppliers.find((supplier) => supplier.supplier.toLowerCase() === value.trim().toLowerCase());
    setForm((current) => ({
      ...current,
      supplier: value,
      address: matchingSupplier?.address || "",
      tin: matchingSupplier?.tin || ""
    }));
  };

  const searchPurchaseOrders = async (event) => {
    event.preventDefault();
    const searchTerm = searchText.trim();
    setAppliedSearch(searchTerm);
    setPage(1);
    setSelectedRecordIds(new Set());

    if (filterField !== "poNo" || !searchTerm) {
      setSearchResults(null);
      setSearching(false);
      setPageCursors([null]);
      setLastPage(null);
      return;
    }

    setSearchResults([]);
    setSearching(true);
    setLoadError("");
    try {
      const snapshot = await get(ref(database, "purchaseOrders"));
      const results = Object.entries(snapshot.val() || {})
        .map(([id, record]) => ({ id, ...record }))
        .filter((record) => matchesPurchaseOrderNumberSearch(record, searchTerm));
      setSearchResults(sortPurchaseOrdersBySeries(results));
    } catch {
      setSearchResults(null);
      setNotice({ type: "error", text: "Unable to search purchase orders. Check your Firebase permissions." });
    } finally {
      setSearching(false);
    }
  };

  const toggleSelectedRecord = (recordId) => setSelectedRecordIds((current) => {
    const next = new Set(current);
    if (next.has(recordId)) next.delete(recordId);
    else next.add(recordId);
    return next;
  });

  const toggleVisibleRecords = () => setSelectedRecordIds((current) => {
    const next = new Set(current);
    if (allVisibleSelected) filteredRecords.forEach((record) => next.delete(record.id));
    else filteredRecords.forEach((record) => next.add(record.id));
    return next;
  });

  const openEditPurchaseOrder = (record) => {
    setEditingRecord(record);
    setEditForm({
      poNo: record.poNo || "",
      date: record.date || "",
      dateReceived: record.dateReceived || "",
      prNo: record.prNo || "",
      datePr: record.datePr || "",
      amount: record.amount === null || record.amount === undefined ? "" : String(record.amount),
      supplier: record.supplier || "",
      address: record.address || "",
      tin: record.tin || ""
    });
    setEditError("");
  };

  const saveEditedPurchaseOrder = async (event) => {
    event.preventDefault();
    if (!editingRecord) return;
    const cleaned = {
      poNo: editForm.poNo.trim(),
      date: editForm.date,
      dateReceived: editForm.dateReceived,
      prNo: editForm.prNo.trim(),
      datePr: editForm.datePr,
      amount: normalizePurchaseOrderAmount(editForm.amount),
      supplier: editForm.supplier.trim(),
      address: editForm.address.trim(),
      tin: editForm.tin.trim()
    };
    const validationError = validatePurchaseOrder(cleaned);
    if (validationError) {
      setEditError(validationError);
      return;
    }

    setSavingEdit(true);
    setEditError("");
    try {
      const { id, ...existingRecord } = editingRecord;
      const updatedRecord = {
        ...existingRecord,
        ...cleaned,
        amount: String(cleaned.amount ?? "").trim() ? Number(cleaned.amount) : ""
      };
      await update(ref(database), {
        [`purchaseOrders/${id}`]: updatedRecord,
        ...supplierUpdate(updatedRecord)
      });
      setEditingRecord(null);
      setSelectedRecordIds(new Set());
      setSearchResults(null);
      setSearchText("");
      setAppliedSearch("");
      setPage(1);
      setPageCursors([null]);
      setLastPage(null);
      setNotice({ type: "success", text: "Purchase order updated successfully." });
    } catch {
      setEditError("Could not update this purchase order. Check your Firebase permissions.");
    } finally {
      setSavingEdit(false);
    }
  };

  const removeSelectedPurchaseOrders = async () => {
    const ids = [...selectedRecordIds];
    if (!ids.length) return;
    setRemovingSelected(true);
    try {
      const updates = Object.fromEntries(ids.map((id) => [`purchaseOrders/${id}`, null]));
      await update(ref(database), updates);
      setShowRemoveConfirmation(false);
      setSelectedRecordIds(new Set());
      setSearchResults(null);
      setSearchText("");
      setAppliedSearch("");
      setPage(1);
      setPageCursors([null]);
      setLastPage(null);
      setNotice({ type: "success", text: `Removed ${ids.length} purchase order${ids.length === 1 ? "" : "s"}.` });
    } catch {
      setShowRemoveConfirmation(false);
      setNotice({ type: "error", text: "Could not remove the selected purchase orders. Check your Firebase permissions." });
    } finally {
      setRemovingSelected(false);
    }
  };

  const lookupSupplier = async () => {
    const supplier = form.supplier.trim();
    if (!supplier) return;
    setSupplierLookup(true);
    try {
      const snapshot = await get(ref(database, `purchaseOrderSuppliers/${makeSupplierDatabaseKey(supplier)}`));
      const savedSupplier = snapshot.val();
      if (savedSupplier) {
        setForm((current) => current.supplier.trim().toLowerCase() === supplier.toLowerCase()
          ? { ...current, address: savedSupplier.address || "", tin: savedSupplier.tin || "" }
          : current);
      }
    } catch {
      setNotice({ type: "error", text: "Could not look up this supplier. Check your Firebase permissions." });
    } finally {
      setSupplierLookup(false);
    }
  };

  const supplierUpdate = (record) => {
    if (!record.supplier || (!record.address && !record.tin)) return {};
    return {
      [`purchaseOrderSuppliers/${makeSupplierDatabaseKey(record.supplier)}`]: {
        supplier: record.supplier,
        address: record.address,
        tin: record.tin
      }
    };
  };

  const savePurchaseOrder = async (event) => {
    event.preventDefault();
    const cleaned = {
      ...form,
      poNo: form.poNo.trim(),
      date: form.date,
      dateReceived: form.dateReceived,
      prNo: form.prNo.trim(),
      datePr: form.datePr,
      amount: normalizePurchaseOrderAmount(form.amount),
      supplier: form.supplier.trim(),
      address: form.address.trim(),
      tin: form.tin.trim()
    };
    const validationError = validatePurchaseOrder(cleaned);
    if (validationError) {
      setNotice({ type: "error", text: validationError });
      return;
    }

    setSaving(true);
    try {
      const recordRef = push(ref(database, "purchaseOrders"));
      if (!recordRef.key) throw new Error("Could not create a purchase order key.");
      const record = {
        ...cleaned,
        amount: String(cleaned.amount ?? "").trim() ? Number(cleaned.amount) : "",
        createdAt: Date.now()
      };
      await update(ref(database), {
        [`purchaseOrders/${recordRef.key}`]: record,
        ...supplierUpdate(record)
      });
      setForm({ poNo: "", date: "", dateReceived: "", prNo: "", datePr: "", amount: "", supplier: "", address: "", tin: "" });
      setPage(1);
      setPageCursors([null]);
      setLastPage(null);
      setSearchResults(null);
      setAppliedSearch("");
      setSearchText("");
      setTab("database");
      setNotice({ type: "success", text: "Purchase order saved successfully." });
    } catch {
      setNotice({ type: "error", text: "Could not save this purchase order. Check your Firebase permissions." });
    } finally {
      setSaving(false);
    }
  };

  const openImport = () => fileInput.current?.click();

  const readImportFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setImportError("");
    try {
      const { default: readXlsxFile } = await import("read-excel-file/browser");
      const workbook = await readXlsxFile(file);
      const rows = selectPurchaseOrderSheetRows(workbook);
      const parsedRows = parsePurchaseOrderSheetRows(rows);
      if (!parsedRows.length) throw new Error("No purchase order rows were found in the worksheet.");
      setImportRows(parsedRows.map((record) => ({ ...record, validationError: validatePurchaseOrder(record) })));
      setSelectedImportRows(new Set(parsedRows.map((_, index) => index)));
    } catch (error) {
      setImportError(error instanceof Error ? error.message : "Could not read the spreadsheet.");
      setImportRows(null);
    } finally {
      event.target.value = "";
    }
  };

  const toggleImportRow = (index) => setSelectedImportRows((current) => {
    const next = new Set(current);
    if (next.has(index)) next.delete(index);
    else next.add(index);
    return next;
  });

  const toggleAllImportRows = () => setSelectedImportRows(allImportRowsSelected
    ? new Set()
    : new Set((importRows || []).map((_, index) => index)));

  const importSelectedRows = async () => {
    const selected = (importRows || []).filter((_, index) => selectedImportRows.has(index));
    if (!selected.length) {
      setImportError("Select at least one row to import.");
      return;
    }
    if (invalidSelectedRows.length) {
      setImportError("Correct or uncheck selected rows with an invalid amount.");
      return;
    }

    setImporting(true);
    setImportError("");
    try {
      const updates = {};
      const importTime = Date.now();
      selected.forEach((source, index) => {
        const recordRef = push(ref(database, "purchaseOrders"));
        if (!recordRef.key) throw new Error("Could not create a purchase order key.");
        const record = {
          ...source,
          amount: String(source.amount ?? "").trim() ? Number(source.amount) : "",
          createdAt: importTime + index
        };
        delete record.validationError;
        updates[`purchaseOrders/${recordRef.key}`] = record;
        Object.assign(updates, supplierUpdate(record));
      });
      await update(ref(database), updates);
      setImportRows(null);
      setSelectedImportRows(new Set());
      setSelectedRecordIds(new Set());
      setPage(1);
      setPageCursors([null]);
      setLastPage(null);
      setSearchResults(null);
      setSearchText("");
      setAppliedSearch("");
      setTab("database");
      setNotice({ type: "success", text: `Imported ${selected.length} purchase orders.` });
    } catch {
      setImportError("Could not import purchase orders. Check your Firebase permissions and try again.");
    } finally {
      setImporting(false);
    }
  };

  const exportVisibleRows = async () => {
    try {
      const { default: writeXlsxFile } = await import("write-excel-file/browser");
      await writeXlsxFile(buildPurchaseOrderSpreadsheetData(filteredRecords), {
        columns: getPurchaseOrderColumnWidths(filteredRecords)
      }).toFile(`purchase-order-list-page-${page}.xlsx`);
    } catch (error) {
      setNotice({
        type: "error",
        text: error instanceof Error ? `Could not export purchase orders: ${error.message}` : "Could not export purchase orders."
      });
    }
  };

  const goToNextPage = () => {
    if (canGoNext) setPage((current) => current + 1);
  };

  const displayDate = (value) => value || "—";

  return <div className="app-shell">
    <Header currentUser={currentUser} onLogout={onLogout} onUserUpdated={onUserUpdated} />
    <main className="page-content workspace">
      <div className="workspace-heading po-list-workspace-heading">
        <button className="back-button" onClick={onBack}><ArrowLeft size={16} /> Systems</button>
        <div className="system-title po-list-title"><span className="system-title-icon"><ShoppingCart size={26} /></span><span><strong>PURCHASE ORDER LIST</strong><em>REGISTER AND TRACK PURCHASE ORDERS</em></span></div>
      </div>
      <nav className="tabs" aria-label="Purchase order list sections">
        <button className={tab === "fillup" ? "active" : ""} onClick={() => setTab("fillup")}><FilePenLine size={17} /> Fill up</button>
        <button className={tab === "database" ? "active" : ""} onClick={() => setTab("database")}><Database size={17} /> Database</button>
      </nav>
      {notice && <Notice notice={notice} onClose={() => setNotice(null)} />}
      {tab === "fillup" ? <section className="form-layout single-column"><div className="form-card glass-card po-list-form-card">
        <div className="section-title"><div className="icon-tile po-list"><ShoppingCart size={20} /></div><div><h2>New purchase order</h2><p className="muted">Enter the purchase order and supplier details.</p></div></div>
        <form className="po-list-form" onSubmit={savePurchaseOrder}>
          <div className="po-list-fields">
            <Field label="PO NO." value={form.poNo} onChange={(value) => updateForm("poNo", value)} />
            <Field label="DATE" type="date" value={form.date} onChange={(value) => updateForm("date", value)} />
            <Field label="DATE RECEIVED" type="date" value={form.dateReceived} onChange={(value) => updateForm("dateReceived", value)} />
            <Field label="PR NO." value={form.prNo} onChange={(value) => updateForm("prNo", value)} />
            <Field label="DATE PR" type="date" value={form.datePr} onChange={(value) => updateForm("datePr", value)} />
            <Field label="Amount" type="number" min="0" step="0.01" value={form.amount} onChange={(value) => updateForm("amount", value)} />
            <Field label="SUPPLIER" value={form.supplier} onChange={updateSupplier} onBlur={lookupSupplier} list="purchase-order-supplier-options" autoComplete="off" />
            <Field label="ADDRESS" value={form.address} onChange={(value) => updateForm("address", value)} />
            <Field label="TIN" value={form.tin} onChange={(value) => updateForm("tin", value)} />
          </div>
          <datalist id="purchase-order-supplier-options">{savedSuppliers.map((supplier) => <option key={makeSupplierDatabaseKey(supplier.supplier)} value={supplier.supplier} />)}</datalist>
          {supplierLookup && <p className="muted small po-supplier-lookup">Looking up saved supplier details...</p>}
          <button className="primary-button wide po-list-save" disabled={saving}>{saving ? "Saving..." : "Save purchase order"} <Check size={17} /></button>
        </form>
      </div></section> : <section className="database-card po-list-database-card">
        <div className="database-toolbar po-list-database-toolbar">
          <div className="po-list-database-title"><div><h2>Purchase orders</h2><span className="sort-hint">10 per page · click a row to edit · select rows to remove</span></div>
            <form className="po-list-search" onSubmit={searchPurchaseOrders}>
              <label className="po-filter-select"><span className="sr-only">Filter field</span><select value={filterField} onChange={(event) => setFilterField(event.target.value)}><option value="all">All fields</option><option value="poNo">PO NO.</option><option value="prNo">PR NO.</option><option value="supplier">SUPPLIER</option><option value="address">ADDRESS</option><option value="tin">TIN</option></select></label>
              <div className="search-box"><Search size={17} /><input value={searchText} onChange={(event) => setSearchText(event.target.value)} placeholder={filterField === "poNo" ? "Search all PO numbers..." : "Filter this page..."} aria-label={filterField === "poNo" ? "Search all purchase order numbers" : "Filter current purchase order page"} /></div>
              <button className="secondary-button" type="submit" disabled={searching}><Search size={16} /> {searching ? "Searching..." : "Search"}</button>
            </form>
          </div>
          <div className="toolbar-actions po-list-actions">
            <input ref={fileInput} className="po-list-file-input" type="file" accept=".xlsx" onChange={readImportFile} />
            <button className="danger-button" onClick={() => setShowRemoveConfirmation(true)} disabled={!selectedRecordIds.size || removingSelected}><Trash2 size={16} /> Remove selected{selectedRecordIds.size ? ` (${selectedRecordIds.size})` : ""}</button>
            <button className="secondary-button" onClick={openImport}><Upload size={16} /> Import Excel</button>
            <button className="secondary-button" onClick={exportVisibleRows} disabled={!filteredRecords.length}><FileSpreadsheet size={16} /> Export visible</button>
          </div>
        </div>
        {loadError && <p className="form-error po-list-load-error" role="alert">{loadError}</p>}
        <div className="table-wrap po-list-table-wrap">
          <table className="po-list-table"><thead><tr><th><input type="checkbox" checked={allVisibleSelected} onChange={toggleVisibleRecords} aria-label="Select all visible purchase orders" /></th>{["PO NO.", "DATE", "DATE RECEIVED", "PR NO.", "DATE PR", "Amount", "SUPPLIER", "ADDRESS", "TIN"].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead>
            <tbody>{filteredRecords.map((record) => <tr key={record.id} className="po-list-clickable-row" tabIndex={0} aria-label={`Edit purchase order ${record.poNo || ""}`} title="Click to edit this purchase order" onClick={() => openEditPurchaseOrder(record)} onKeyDown={(event) => {
              if (event.target !== event.currentTarget) return;
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openEditPurchaseOrder(record);
              }
            }}>
              <td onClick={(event) => event.stopPropagation()}><input type="checkbox" checked={selectedRecordIds.has(record.id)} onChange={() => toggleSelectedRecord(record.id)} aria-label={`Select purchase order ${record.poNo || record.id}`} /></td><td><strong>{record.poNo || "—"}</strong></td><td>{displayDate(record.date)}</td><td>{displayDate(record.dateReceived)}</td><td>{record.prNo || "—"}</td><td>{displayDate(record.datePr)}</td><td className="po-amount-cell">{formatPurchaseOrderAmount(record.amount)}</td><td>{record.supplier || "—"}</td><td>{record.address || "—"}</td><td>{record.tin || "—"}</td>
            </tr>)}</tbody>
          </table>
          {(loadingPage || searching) && <div className="po-list-loading" role="status">{searching ? "Searching purchase orders…" : "Syncing this page…"}</div>}
          {!loadingPage && !searching && !loadError && !filteredRecords.length && <EmptyState icon={<Database />} title={recordCount ? "No matching purchase orders" : "No purchase orders yet"} text={recordCount ? "Try another filter or page." : "Saved and imported purchase orders will appear here."} />}
        </div>
        <div className="po-list-pagination"><span>Page {page} · {filteredRecords.length} visible / {recordCount} {searchResults === null ? "loaded" : "matches"}</span><div><button className="secondary-button" disabled={page === 1 || loadingPage || searching} onClick={() => setPage((current) => Math.max(1, current - 1))}><ChevronLeft size={16} /> Previous</button><button className="secondary-button" disabled={!canGoNext || loadingPage || searching} onClick={goToNextPage}>Next <ChevronRight size={16} /></button></div></div>
      </section>}
    </main>
    {editingRecord && <Modal title="Edit purchase order" className="po-list-edit-modal" onClose={() => {
      if (!savingEdit) {
        setEditingRecord(null);
        setEditError("");
      }
    }}>
      <form className="po-list-edit-form" onSubmit={saveEditedPurchaseOrder}>
        <div className="po-list-edit-fields">
          <Field label="PO NO." value={editForm.poNo} onChange={(value) => setEditForm((current) => ({ ...current, poNo: value }))} />
          <Field label="DATE" type="date" value={editForm.date} onChange={(value) => setEditForm((current) => ({ ...current, date: value }))} />
          <Field label="DATE RECEIVED" type="date" value={editForm.dateReceived} onChange={(value) => setEditForm((current) => ({ ...current, dateReceived: value }))} />
          <Field label="PR NO." value={editForm.prNo} onChange={(value) => setEditForm((current) => ({ ...current, prNo: value }))} />
          <Field label="DATE PR" type="date" value={editForm.datePr} onChange={(value) => setEditForm((current) => ({ ...current, datePr: value }))} />
          <Field label="Amount" type="number" min="0" step="0.01" value={editForm.amount} onChange={(value) => setEditForm((current) => ({ ...current, amount: value }))} />
          <Field label="SUPPLIER" value={editForm.supplier} onChange={(value) => setEditForm((current) => ({ ...current, supplier: value }))} />
          <Field label="ADDRESS" value={editForm.address} onChange={(value) => setEditForm((current) => ({ ...current, address: value }))} />
          <Field label="TIN" value={editForm.tin} onChange={(value) => setEditForm((current) => ({ ...current, tin: value }))} />
        </div>
        {editError && <p className="form-error" role="alert">{editError}</p>}
        <div className="po-list-edit-actions">
          <button className="secondary-button" type="button" disabled={savingEdit} onClick={() => setEditingRecord(null)}>Cancel</button>
          <button className="primary-button" disabled={savingEdit}>{savingEdit ? "Saving..." : "Save changes"} <Check size={16} /></button>
        </div>
      </form>
    </Modal>}
    {showRemoveConfirmation && <Modal title="Remove selected purchase orders?" className="po-list-remove-modal" onClose={() => {
      if (!removingSelected) setShowRemoveConfirmation(false);
    }}>
      <p className="muted">This will permanently remove {selectedRecordIds.size} selected purchase order{selectedRecordIds.size === 1 ? "" : "s"}.</p>
      <div className="po-list-edit-actions">
        <button className="secondary-button" disabled={removingSelected} onClick={() => setShowRemoveConfirmation(false)}>Cancel</button>
        <button className="danger-button" disabled={removingSelected} onClick={removeSelectedPurchaseOrders}>{removingSelected ? "Removing..." : "Remove selected"} <Trash2 size={16} /></button>
      </div>
    </Modal>}
    {importRows && <Modal title="Preview purchase order import" className="po-list-import-modal" onClose={() => { if (!importing) { setImportRows(null); setImportError(""); } }}>
      <div className="po-import-toolbar"><label><input type="checkbox" checked={allImportRowsSelected} onChange={toggleAllImportRows} /> Select all rows</label><span>{selectedImportRows.size} of {importRows.length} selected</span></div>
      {importError && <p className="form-error" role="alert">{importError}</p>}
      <div className="table-wrap po-import-table-wrap"><table className="po-import-table"><thead><tr><th>Select</th>{["PO NO.", "DATE", "DATE RECEIVED", "PR NO.", "DATE PR", "Amount", "SUPPLIER", "ADDRESS", "TIN", "Validation"].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead><tbody>
        {importRows.map((row, index) => <tr key={`${row.poNo}-${index}`} className={row.validationError ? "po-import-invalid" : ""}>
          <td><input type="checkbox" checked={selectedImportRows.has(index)} onChange={() => toggleImportRow(index)} aria-label={`Select imported row ${index + 1}`} /></td><td>{row.poNo || "—"}</td><td>{row.date || "—"}</td><td>{row.dateReceived || "—"}</td><td>{row.prNo || "—"}</td><td>{row.datePr || "—"}</td><td>{formatPurchaseOrderAmount(row.amount)}</td><td>{row.supplier || "—"}</td><td>{row.address || "—"}</td><td>{row.tin || "—"}</td><td>{row.validationError || "Ready"}</td>
        </tr>)}
      </tbody></table></div>
      <div className="po-import-actions"><button className="secondary-button" disabled={importing} onClick={() => { setImportRows(null); setImportError(""); }}>Cancel</button><button className="primary-button" disabled={importing || !selectedImportRows.size} onClick={importSelectedRows}>{importing ? "Importing..." : `Import ${selectedImportRows.size} selected`}</button></div>
    </Modal>}
    {importError && !importRows && <Notice notice={{ type: "error", text: importError }} onClose={() => setImportError("")} />}
  </div>;
}

function IarWorkspace({ currentUser, onBack, onLogout, onUserUpdated, notice, setNotice }) {
  const [tab, setTab] = useState(() => restoreTab(IAR_TAB_KEY));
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
  useEffect(() => sessionStorage.setItem(IAR_TAB_KEY, tab), [tab]);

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
    <Header currentUser={currentUser} onLogout={onLogout} onUserUpdated={onUserUpdated} />
    <main className="page-content workspace">
      <div className="workspace-heading iar-workspace-heading"><button className="back-button" onClick={onBack}><ArrowLeft size={16} /> Directory</button><div className="system-title iar"><span className="system-title-icon"><ClipboardList size={28} /></span><span><strong>IAR</strong><em>PR SERIES TRACKING</em></span></div></div>
      <nav className="tabs" aria-label="IAR sections"><button className={tab === "fillup" ? "active" : ""} onClick={() => { setTab("fillup"); setEditMode(false); setSelected([]); }}><FilePenLine size={17} /> Fill up</button><button className={tab === "database" ? "active" : ""} onClick={() => setTab("database")}><Database size={17} /> Database</button></nav>
      {notice && <Notice notice={notice} onClose={() => setNotice(null)} />}
      {tab === "fillup" ? <section className="form-layout single-column"><div className="form-card glass-card">
        <section className="latest-entry-preview iar-latest-entry-preview" aria-label="Latest IAR entry"><p className="eyebrow">LATEST IAR ENTRY</p>{latestRecord ? <IdentifierPreview mode="IAR" series={latestRecord.series} prNumber={latestRecord.prNumber} /> : <strong>No IAR entries yet</strong>}</section>
        <div className="section-title"><div className="icon-tile iar"><ClipboardList size={20} /></div><div><h2>New IAR entry</h2></div><GuideButton mode="IAR" onClick={() => setShowGuide(true)} /></div>
        <form className="iar-entry-form" onSubmit={save}>
          <label className="iar-pr-field">
            <span>PR number</span>
            <div className="iar-pr-number-row">
              <output className="iar-next-series" aria-label={`Next series number ${nextSeries}`}>{nextSeries}</output>
              <span className="iar-number-separator" aria-hidden="true">-</span>
              <input className="iar-pr-input" type="text" inputMode="numeric" pattern="[0-9]*" minLength="1" required value={prNumber} onChange={(event) => setPrNumber(event.target.value)} placeholder="PR number" autoFocus />
            </div>
          </label>
          <button className={`primary-button wide save-button iar-button ${saving ? "is-saving" : ""}`} disabled={saving}>{saving ? "Saving..." : "Save"} <Check size={17} /></button>
        </form>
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
    return <strong className="identifier-preview"><span className="series-number">{series}</span><span className="identifier-separator">-</span><span className="pr-number">{prNumber}</span></strong>;
  }
  return <strong className="identifier-preview">{mode === "PC" ? "IAR: PC-" : "RIS: "}{month}-{day}-<span className="series-number">{series}</span></strong>;
}

function PersonChoice({ person, currentUser, onChoose, onBack, onLogout, onUserUpdated }) {
  return <div className="app-shell"><Header currentUser={currentUser} onLogout={onLogout} onUserUpdated={onUserUpdated} /><main className="page-content choice-page">
    <button className="back-button" onClick={onBack}><ArrowLeft size={16} /> Directory</button>
    <div className="choice-heading"><div className="avatar large">{(person.name || person.id).slice(0, 1).toUpperCase()}</div><p className="eyebrow">PERSON SELECTED</p><h1>{person.name || person.id}</h1><p className="muted">@{person.id} · {person.role || "Personnel"}</p></div>
    <div className="choice-grid"><button className="choice-card pc" onClick={() => onChoose("PC")}><span className="choice-icon"><ClipboardList size={26} /></span><span><strong>PC</strong><small>Personnel Clearance</small><em>Manage IAR identifiers</em></span><ArrowRight size={20} /></button><button className="choice-card ris" onClick={() => onChoose("RIS")}><span className="choice-icon"><Database size={26} /></span><span><strong>RIS</strong><small>Records Information System</small><em>Manage RIS identifiers</em></span><ArrowRight size={20} /></button></div>
  </main></div>;
}

function Workspace({ person, currentUser, mode, onModeChange, onBack, onLogout, onUserUpdated, notice, setNotice }) {
  const [tab, setTab] = useState(() => restoreTab(PC_RIS_TAB_KEY));
  const activeMode = modeLabel(mode);
  const switchMode = (nextMode) => {
    if (nextMode === mode) return;
    onModeChange(nextMode);
    setNotice({ type: "success", text: `Switched to ${nextMode}.` });
  };
  useEffect(() => sessionStorage.setItem(PC_RIS_TAB_KEY, tab), [tab]);
  return <div className="app-shell"><Header currentUser={currentUser} onLogout={onLogout} onUserUpdated={onUserUpdated} /><main className="page-content workspace">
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

function Header({ currentUser, onLogout, onUserUpdated }) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [showSignOutConfirmation, setShowSignOutConfirmation] = useState(false);
  const [passcodeExpanded, setPasscodeExpanded] = useState(false);
  const [currentPasscode, setCurrentPasscode] = useState("");
  const [newPasscode, setNewPasscode] = useState("");
  const [confirmPasscode, setConfirmPasscode] = useState("");
  const [passcodeError, setPasscodeError] = useState("");
  const [passcodeSaved, setPasscodeSaved] = useState(false);
  const [savingPasscode, setSavingPasscode] = useState(false);
  const [selectedAvatarId, setSelectedAvatarId] = useState(currentUser.avatarId || "");
  const [avatarError, setAvatarError] = useState("");
  const [avatarSaved, setAvatarSaved] = useState(false);
  const [savingAvatar, setSavingAvatar] = useState(false);
  const [showAvatarChoices, setShowAvatarChoices] = useState(false);
  const [editingFullName, setEditingFullName] = useState(false);
  const [fullNameDraft, setFullNameDraft] = useState(currentUser.name || "");
  const [fullNameError, setFullNameError] = useState("");
  const [savingFullName, setSavingFullName] = useState(false);

  const closeProfile = () => {
    setProfileOpen(false);
    setPasscodeExpanded(false);
    setCurrentPasscode("");
    setNewPasscode("");
    setConfirmPasscode("");
    setPasscodeError("");
    setPasscodeSaved(false);
    setSelectedAvatarId(currentUser.avatarId || "");
    setAvatarError("");
    setAvatarSaved(false);
    setShowAvatarChoices(false);
    setEditingFullName(false);
    setFullNameDraft(currentUser.name || "");
    setFullNameError("");
  };
  const requestSignOut = () => {
    if (profileOpen) closeProfile();
    setShowSignOutConfirmation(true);
  };
  const confirmSignOut = () => {
    setShowSignOutConfirmation(false);
    onLogout();
  };

  const savePasscode = async (event) => {
    event.preventDefault();
    setPasscodeError("");
    setPasscodeSaved(false);
    if (!/^\d{4}$/.test(currentPasscode) || !/^\d{4}$/.test(newPasscode) || !/^\d{4}$/.test(confirmPasscode)) {
      setPasscodeError("Passcodes must contain exactly 4 digits.");
      return;
    }
    if (String(currentUser.passcode) !== currentPasscode) {
      setPasscodeError("Current passcode is incorrect.");
      return;
    }
    if (newPasscode !== confirmPasscode) {
      setPasscodeError("New passcodes do not match.");
      return;
    }

    setSavingPasscode(true);
    try {
      await update(ref(database, `users/${currentUser.id}`), { passcode: newPasscode });
      onUserUpdated({ ...currentUser, passcode: newPasscode });
      setCurrentPasscode("");
      setNewPasscode("");
      setConfirmPasscode("");
      setPasscodeSaved(true);
    } catch {
      setPasscodeError("Could not change passcode. Check your Firebase permissions.");
    } finally {
      setSavingPasscode(false);
    }
  };

  const saveAvatar = async () => {
    setAvatarError("");
    setAvatarSaved(false);
    if (!OFFICER_AVATARS.some((avatar) => avatar.id === selectedAvatarId)) {
      setAvatarError("Choose an avatar before saving.");
      return;
    }
    setSavingAvatar(true);
    try {
      await update(ref(database, `users/${currentUser.id}`), { avatarId: selectedAvatarId });
      onUserUpdated({ ...currentUser, avatarId: selectedAvatarId });
      setAvatarSaved(true);
    } catch {
      setAvatarError("Could not save your avatar. Check your Firebase permissions.");
    } finally {
      setSavingAvatar(false);
    }
  };

  const toggleAvatarChoices = () => {
    if (!showAvatarChoices) {
      setSelectedAvatarId(currentUser.avatarId || "");
      setAvatarError("");
      setAvatarSaved(false);
    }
    setShowAvatarChoices((visible) => !visible);
  };

  const saveFullName = async (event) => {
    event.preventDefault();
    const name = fullNameDraft.trim();
    setFullNameError("");
    if (!name) {
      setFullNameError("Enter your full name.");
      return;
    }
    setSavingFullName(true);
    try {
      await update(ref(database, `users/${currentUser.id}`), { name });
      onUserUpdated({ ...currentUser, name });
      setEditingFullName(false);
    } catch {
      setFullNameError("Could not save your full name. Check your Firebase permissions.");
    } finally {
      setSavingFullName(false);
    }
  };

  return <>
    <header className="topbar"><button className="brand" onClick={() => window.location.reload()}><img className="brand-icon" src={`${import.meta.env.BASE_URL}NIA-LOGO.png`} alt="" /><span>NIA <b>Property HUB</b></span></button><div className="user-menu"><span className="topbar-user-name" title={currentUser.name || currentUser.id}>{currentUser.name || currentUser.id}</span><button className="profile-trigger" type="button" onClick={() => setProfileOpen(true)} title="Open profile" aria-label="Open profile" aria-haspopup="dialog" aria-expanded={profileOpen}><span className={`mini-avatar${currentUser.avatarId ? " has-portrait" : ""}`}>{currentUser.avatarId ? <OfficerAvatar avatarId={currentUser.avatarId} /> : (currentUser.name || currentUser.id).slice(0, 1).toUpperCase()}</span></button><button className="icon-button topbar-signout" type="button" onClick={requestSignOut} title="Sign out" aria-label="Sign out"><LogOut size={19} /></button></div></header>
    {profileOpen && <Modal title="User profile" onClose={closeProfile} className="profile-modal">
      <div className="profile-details">
        <div className="profile-heading">
          <button className="profile-avatar-edit" type="button" onClick={toggleAvatarChoices} aria-label="Choose profile avatar" aria-expanded={showAvatarChoices} aria-controls="profile-avatar-choices">
            <span className={`profile-avatar${currentUser.avatarId ? " has-portrait" : ""}`}>{currentUser.avatarId ? <OfficerAvatar avatarId={currentUser.avatarId} /> : (currentUser.name || currentUser.id).slice(0, 1).toUpperCase()}</span>
            <span className="profile-avatar-edit-icon"><Pencil size={15} aria-hidden="true" /></span>
          </button>
          <div className="profile-identity">
            {editingFullName ? <form className="profile-name-editor" onSubmit={saveFullName}>
              <Field label="Full name" value={fullNameDraft} onChange={(value) => { setFullNameDraft(value); setFullNameError(""); }} required maxLength={100} autoFocus />
              <div className="profile-name-actions">
                <button className="primary-button" type="submit" disabled={savingFullName} aria-label="Save full name">{savingFullName ? "Saving..." : <Check size={17} />}</button>
                <button className="secondary-button" type="button" onClick={() => { setEditingFullName(false); setFullNameDraft(currentUser.name || ""); setFullNameError(""); }} aria-label="Cancel name editing"><X size={17} /></button>
              </div>
              {fullNameError && <p className="form-error" role="alert">{fullNameError}</p>}
            </form> : <div className="profile-name-row">
              <strong>{currentUser.name || currentUser.id}</strong>
              <button className="profile-edit-name" type="button" onClick={() => { setFullNameDraft(currentUser.name || ""); setFullNameError(""); setEditingFullName(true); }} aria-label="Edit full name"><Pencil size={15} /></button>
            </div>}
            <span className="profile-username">@{currentUser.id}</span>
          </div>
        </div>
        <dl className="profile-detail-list"><div><dt>Role</dt><dd>{currentUser.role || "Personnel"}</dd></div></dl>
      </div>
      <section className="profile-avatar-settings" id="profile-avatar-choices" hidden={!showAvatarChoices}>
        <div className="profile-avatar-settings-heading"><strong>Choose your avatar</strong></div>
        {["Men", "Women"].map((gender) => <div className="profile-avatar-group" key={gender}>
          <h3>{gender}</h3>
          <div className="profile-avatar-choices" role="group" aria-label={`${gender} property officer avatars`}>
            {OFFICER_AVATARS.filter((avatar) => avatar.gender === gender).map((avatar) => <button
              key={avatar.id}
              className={`profile-avatar-choice${selectedAvatarId === avatar.id ? " is-selected" : ""}`}
              type="button"
              aria-pressed={selectedAvatarId === avatar.id}
              aria-label={`Choose ${gender === "Men" ? "male" : "female"} avatar: ${avatar.label}`}
              onClick={() => { setSelectedAvatarId(avatar.id); setAvatarError(""); setAvatarSaved(false); }}
            >
              <span className="profile-avatar-choice-art"><OfficerAvatar avatarId={avatar.id} /></span>
              <span className="profile-avatar-choice-label">{avatar.label}</span>
              {selectedAvatarId === avatar.id && <Check size={15} aria-hidden="true" />}
            </button>)}
          </div>
        </div>)}
        {avatarError && <p className="form-error" role="alert">{avatarError}</p>}
        {avatarSaved && <p className="profile-passcode-success" role="status">Avatar saved successfully.</p>}
        <button className="primary-button wide profile-avatar-save" type="button" onClick={saveAvatar} disabled={savingAvatar || !selectedAvatarId || selectedAvatarId === currentUser.avatarId}>
          {savingAvatar ? "Saving avatar..." : "Save avatar"}
        </button>
      </section>
      <section className={`profile-passcode${passcodeExpanded ? " is-expanded" : ""}`}>
        <button className="profile-passcode-toggle" type="button" aria-expanded={passcodeExpanded} onClick={() => { setPasscodeExpanded((expanded) => !expanded); setPasscodeError(""); setPasscodeSaved(false); }}><span><KeyRound size={17} /> Change passcode</span><ChevronDown size={18} /></button>
        {passcodeExpanded && <form className="modal-form profile-passcode-form" onSubmit={savePasscode}>
          <Field label="Current passcode" type="password" inputMode="numeric" maxLength="4" autoComplete="current-password" required value={currentPasscode} onChange={(value) => setCurrentPasscode(value.replace(/\D/g, "").slice(0, 4))} />
          <Field label="New passcode" type="password" inputMode="numeric" maxLength="4" autoComplete="new-password" required value={newPasscode} onChange={(value) => setNewPasscode(value.replace(/\D/g, "").slice(0, 4))} />
          <Field label="Confirm new passcode" type="password" inputMode="numeric" maxLength="4" autoComplete="new-password" required value={confirmPasscode} onChange={(value) => setConfirmPasscode(value.replace(/\D/g, "").slice(0, 4))} />
          {passcodeError && <p className="form-error" role="alert">{passcodeError}</p>}
          {passcodeSaved && <p className="profile-passcode-success" role="status">Passcode changed successfully.</p>}
          <button className="primary-button wide" disabled={savingPasscode}>{savingPasscode ? "Saving..." : "Save new passcode"}</button>
        </form>}
      </section>
      <button className="danger-button profile-signout" type="button" onClick={requestSignOut}><LogOut size={17} /> Sign out</button>
    </Modal>}
    {showSignOutConfirmation && <Modal title="Sign out?" onClose={() => setShowSignOutConfirmation(false)} className="signout-confirm-modal">
      <p>Are you sure you want to sign out?</p>
      <div className="signout-confirm-actions"><button className="secondary-button" type="button" onClick={() => setShowSignOutConfirmation(false)}>Cancel</button><button className="danger-button" type="button" onClick={confirmSignOut}><LogOut size={17} /> Sign out</button></div>
    </Modal>}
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

function HubImageModal({ onClose }) {
  const [isClosing, setIsClosing] = useState(false);
  const closeTimeout = useRef(null);
  useEffect(() => () => {
    if (closeTimeout.current !== null) window.clearTimeout(closeTimeout.current);
  }, []);

  const closePopup = () => {
    if (closeTimeout.current !== null) return;
    setIsClosing(true);
    closeTimeout.current = window.setTimeout(onClose, 240);
  };

  return <div className={`hub-image-backdrop${isClosing ? " is-closing" : ""}`} onMouseDown={(event) => event.target === event.currentTarget && closePopup()}>
    <div className="hub-image-dialog" role="dialog" aria-modal="true" aria-label="NIA Property HUB">
      <button className="hub-image-close" type="button" onClick={closePopup} aria-label="Close popup"><X size={22} /></button>
      <img className="hub-image" src={`${import.meta.env.BASE_URL}login-session-modal-bg.jpeg`} alt="NIA Property HUB" />
    </div>
  </div>;
}

export default App;
