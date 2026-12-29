import { onAuthStateChanged, type User } from 'firebase/auth';
import { LogOut, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ComplaintsTab } from './components/ComplaintsTab';
import { DailyWorkTab } from './components/DailyWorkTab';
import { DashboardTab } from './components/DashboardTab';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import {
  addComplaintLog,
  checkAdminMembership,
  deleteComplaintLog,
  isActorInScope,
  loadActors,
  loadComplaintLogs,
  loadUserProfile,
  loadWorkEntries,
  saveWorkEntry,
  upsertActorAndProfile,
  type ActorDoc,
  type ComplaintLogDoc,
  type UserProfileDoc,
  type WorkEntryDoc,
} from './lib/diaryService';
import { auth, testConnection } from './lib/firebase';
import { ORG, type RoleCode } from './lib/org';

type TabKey = 'dashboard' | 'daily' | 'complaints';

const SESSION_KEY = 'nvc-active-actor';

function AppContent() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [profile, setProfile] = useState<UserProfileDoc | null>(null);
  const [activeActor, setActiveActor] = useState<ActorDoc | null>(null);
  const [entering, setEntering] = useState(false);

  const [tab, setTab] = useState<TabKey>('daily');
  const [viewMode, setViewMode] = useState<'self' | 'all'>('self');
  const [viewTargetId, setViewTargetId] = useState<string>('');

  const [actors, setActors] = useState<ActorDoc[]>([]);
  const [workEntries, setWorkEntries] = useState<WorkEntryDoc[]>([]);
  const [complaintLogs, setComplaintLogs] = useState<ComplaintLogDoc[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [syncError, setSyncError] = useState('');

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (!user) {
        setIsAdmin(false);
        setProfile(null);
        setActiveActor(null);
        setActors([]);
        setWorkEntries([]);
        setComplaintLogs([]);
        setAuthReady(true);
        return;
      }

      try {
        const [adminFlag, userProf] = await Promise.all([
          checkAdminMembership(user),
          loadUserProfile(user.uid),
        ]);
        setIsAdmin(adminFlag);
        setProfile(userProf);

        // Restore active session actor if saved in sessionStorage for this UID
        try {
          const raw = sessionStorage.getItem(SESSION_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as ActorDoc;
            if (parsed && parsed.ownerId === user.uid && parsed.id) {
              setActiveActor(parsed);
              setViewMode(parsed.role === 'c' ? 'all' : 'self');
              setViewTargetId(parsed.id);
              setTab(parsed.role === 'c' ? 'dashboard' : 'daily');
            }
          }
        } catch {
          // Ignore invalid sessionStorage
        }
      } catch {
        // Error handler already logged details; allow login flow to continue
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const refreshData = useCallback(async (user: User, adminFlag: boolean) => {
    setLoadingData(true);
    setSyncError('');
    try {
      const [actorList, workList, logList] = await Promise.all([
        loadActors(user, adminFlag),
        loadWorkEntries(user, adminFlag),
        loadComplaintLogs(user, adminFlag),
      ]);
      setActors(actorList);
      setWorkEntries(workList);
      setComplaintLogs(logList);
    } catch {
      setSyncError('Firebase बाट डाटा लोड गर्न समस्या आयो। पुनः प्रयास गर्नुहोस्।');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && authUser && activeActor) {
      void refreshData(authUser, isAdmin);
    }
  }, [authReady, authUser, activeActor, isAdmin, refreshData]);

  const handleEnter = async (
    user: User,
    role: RoleCode,
    divisionIndex: number,
    branchIndex: number,
    officerName: string
  ) => {
    setEntering(true);
    try {
      const adminFlag = await checkAdminMembership(user);
      setIsAdmin(adminFlag);
      const actor = await upsertActorAndProfile(
        user,
        role,
        divisionIndex,
        branchIndex,
        officerName
      );
      setActiveActor(actor);
      setViewMode(role === 'c' ? 'all' : 'self');
      setViewTargetId(actor.id);
      setTab(role === 'c' ? 'dashboard' : 'daily');
      try {
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(actor));
      } catch {
        // Ignore storage errors
      }
    } finally {
      setEntering(false);
    }
  };

  const handleLogoutRole = () => {
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore
    }
    setActiveActor(null);
  };

  // Build dropdown options for chiefs (`b`, `d`, `c`)
  const viewOptions = useMemo(() => {
    if (!activeActor || activeActor.role === 'o') return [];
    const opts: { value: string; label: string }[] = [];
    if (activeActor.role !== 'c') {
      opts.push({ value: `self:${activeActor.id}`, label: 'मेरो व्यक्तिगत' });
    }
    opts.push({
      value: `all:${activeActor.id}`,
      label:
        activeActor.role === 'c'
          ? 'सम्पूर्ण केन्द्रको जम्मा'
          : activeActor.role === 'd'
            ? 'महाशाखाको जम्मा'
            : 'शाखाको जम्मा',
    });

    const seen = new Set<string>([activeActor.id]);
    const subordinates = actors.filter((a) => {
      if (seen.has(a.id)) return false;
      return isActorInScope(a, 'all', activeActor);
    });

    subordinates.sort((a, b) => a.name.localeCompare(b.name, 'ne'));

    for (const sub of subordinates) {
      if (sub.role === 'd' && activeActor.role === 'c') {
        const divName = ORG[sub.divisionIndex]?.name || sub.name;
        opts.push({ value: `all:${sub.id}`, label: `जम्मा: ${divName}` });
      }
      if (sub.role === 'b' && (activeActor.role === 'c' || activeActor.role === 'd')) {
        const brName = ORG[sub.divisionIndex]?.branches[sub.branchIndex] || sub.name;
        opts.push({ value: `all:${sub.id}`, label: `जम्मा: ${brName}` });
      }
      opts.push({ value: `self:${sub.id}`, label: sub.name });
    }

    return opts;
  }, [activeActor, actors]);

  const targetActor = useMemo(() => {
    if (!activeActor) return null;
    if (!viewTargetId || viewTargetId === activeActor.id) return activeActor;
    return actors.find((a) => a.id === viewTargetId) || activeActor;
  }, [activeActor, actors, viewTargetId]);

  const scopedWorkEntries = useMemo(() => {
    if (!targetActor) return [];
    return workEntries.filter((e) =>
      isActorInScope(
        { id: e.actorId, role: e.role, divisionIndex: e.divisionIndex, branchIndex: e.branchIndex },
        viewMode,
        targetActor
      )
    );
  }, [workEntries, viewMode, targetActor]);

  const ownTodayWorkEntries = useMemo(() => {
    if (!activeActor) return [];
    return workEntries.filter((e) => e.actorId === activeActor.id);
  }, [workEntries, activeActor]);

  const scopedComplaintLogs = useMemo(() => {
    if (!targetActor) return [];
    return complaintLogs.filter((l) =>
      isActorInScope(
        { id: l.actorId, divisionIndex: l.divisionIndex, branchIndex: l.branchIndex },
        viewMode,
        targetActor
      )
    );
  }, [complaintLogs, viewMode, targetActor]);

  const handleSaveWork = async (
    taskTitle: string,
    count: number,
    hoursInput: number,
    minutesInput: number,
    items: string[]
  ) => {
    if (!authUser || !activeActor) return;
    const saved = await saveWorkEntry(
      authUser,
      activeActor,
      taskTitle,
      count,
      hoursInput,
      minutesInput,
      items
    );
    setWorkEntries((prev) => {
      const idx = prev.findIndex((x) => x.id === saved.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [...prev, saved];
    });
  };

  const handleAddComplaint = async (type: 'added' | 'resolved', count: number) => {
    if (!authUser || !activeActor) return;
    const saved = await addComplaintLog(authUser, activeActor, type, count);
    setComplaintLogs((prev) => [...prev, saved]);
  };

  const handleDeleteComplaint = async (logId: string) => {
    await deleteComplaintLog(logId);
    setComplaintLogs((prev) => prev.filter((l) => l.id !== logId));
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="nvc-card-surface rounded-2xl px-6 py-4 text-sm font-medium text-slate-700">
          लोड हुँदैछ…
        </div>
      </div>
    );
  }

  if (!authUser || !activeActor) {
    return (
      <LoginView
        authUser={authUser}
        profile={profile}
        submitting={entering}
        onEnter={handleEnter}
      />
    );
  }

  const isChief = activeActor.role !== 'o';
  const showViewSelector = isChief && tab !== 'daily' && viewOptions.length > 0;
  const complaintsReadOnly = isChief && (viewMode !== 'self' || viewTargetId !== activeActor.id);

  return (
    <div className="min-h-screen pb-10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-4 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/assets/aistudio/logo_d9617d3a.jpeg"
              alt="NVC Diary लोगो"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-xl object-contain bg-white shadow-sm shrink-0"
            />
            <span className="text-lg font-bold text-slate-900 whitespace-nowrap shrink-0">
              NVC Diary
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <span className="hidden sm:inline text-sm font-medium text-slate-700 truncate max-w-[280px]">
              {activeActor.name}
            </span>
            <button
              type="button"
              onClick={() => void refreshData(authUser, isAdmin)}
              disabled={loadingData}
              aria-label="ताजा गर्नुहोस्"
              className="nvc-card-interactive w-10 h-10 rounded-full flex items-center justify-center text-slate-700 shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${loadingData ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleLogoutRole}
              className="nvc-card-interactive min-h-[40px] px-3.5 py-2 rounded-full flex items-center gap-1.5 text-sm font-medium text-[#2554c7] whitespace-nowrap shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">बाहिर निस्कनुहोस्</span>
            </button>
          </div>
        </header>

        <p className="sm:hidden text-xs font-medium text-slate-700 mb-3 truncate">
          {activeActor.name}
        </p>

        {/* Segmented Navigation Tabs */}
        <nav
          role="tablist"
          aria-label="मुख्य मेनु"
          className={`grid gap-1 p-1.5 rounded-full bg-[#d3dbe7] border border-[#b9c4d5] shadow-inner mb-5 ${
            activeActor.role === 'c' ? 'grid-cols-2' : 'grid-cols-3'
          }`}
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'dashboard'}
            onClick={() => setTab('dashboard')}
            className={`min-h-[44px] px-3 rounded-full text-sm sm:text-base font-medium whitespace-nowrap transition-all ${
              tab === 'dashboard'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            ड्यासबोर्ड
          </button>

          {activeActor.role !== 'c' && (
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'daily'}
              onClick={() => {
                setViewMode('self');
                setViewTargetId(activeActor.id);
                setTab('daily');
              }}
              className={`min-h-[44px] px-3 rounded-full text-sm sm:text-base font-medium whitespace-nowrap transition-all ${
                tab === 'daily'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-700 hover:text-slate-900'
              }`}
            >
              दैनिक कार्य
            </button>
          )}

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'complaints'}
            onClick={() => setTab('complaints')}
            className={`min-h-[44px] px-3 rounded-full text-sm sm:text-base font-medium whitespace-nowrap transition-all ${
              tab === 'complaints'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            उजुरी स्थिति
          </button>
        </nav>

        {/* Subordinate Scope Selector for Chiefs */}
        {showViewSelector && (
          <div className="nvc-card-surface rounded-2xl p-3.5 sm:p-4 mb-5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
            <label
              htmlFor="scope-select"
              className="text-sm font-medium text-slate-800 whitespace-nowrap shrink-0"
            >
              कसको विवरण हेर्ने?
            </label>
            <select
              id="scope-select"
              value={`${viewMode}:${viewTargetId || activeActor.id}`}
              onChange={(e) => {
                const [mode, target] = e.target.value.split(':');
                setViewMode(mode === 'all' ? 'all' : 'self');
                setViewTargetId(target || activeActor.id);
              }}
              className="flex-1 min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 text-sm sm:text-base"
            >
              {viewOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {syncError && (
          <div
            role="alert"
            className="mb-4 text-sm text-red-800 bg-red-100 border border-red-300 rounded-2xl px-4 py-3"
          >
            {syncError}
          </div>
        )}

        {/* Active Panel */}
        <main>
          {tab === 'dashboard' && (
            <DashboardTab
              workEntries={scopedWorkEntries}
              complaintLogs={scopedComplaintLogs}
            />
          )}
          {tab === 'daily' && (
            <DailyWorkTab
              todayEntries={ownTodayWorkEntries}
              onSaveWork={handleSaveWork}
            />
          )}
          {tab === 'complaints' && (
            <ComplaintsTab
              logs={scopedComplaintLogs}
              readOnly={complaintsReadOnly}
              onAddLog={handleAddComplaint}
              onDeleteLog={handleDeleteComplaint}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
