import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Box,
  Brain,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock3,
  Crosshair,
  FastForward,
  FileText,
  FolderKanban,
  Gauge,
  HelpCircle,
  Image,
  Inbox,
  Link2,
  Lightbulb,
  ListChecks,
  Map,
  Mic,
  Pause,
  PencilLine,
  Play,
  Plus,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  SkipForward,
  Sparkles,
  Target,
  Timer,
  UserCircle,
  Utensils,
  Waves,
  X,
  Zap
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { formatMinutes, greeting } from "./lib/format";
import { createId } from "./lib/id";
import { buildDailyPlan, findActionFromPlan, getNextAction, isToday, minutesFromChoice, progressForMission, todayKey } from "./lib/planner";
import { useFocusStore } from "./lib/storage";
import { stuckReasons, unstuckPlan, type StuckReason } from "./lib/stuck";
import type { AppState, Energy, InboxItem, Mission, NextAction, Project, Resource, ResourceType, Step } from "./lib/types";

const energyOptions: Array<{ id: Energy; label: string; icon: string }> = [
  { id: "excellent", label: "Excelente", icon: "⚡" },
  { id: "good", label: "Boa", icon: "☀️" },
  { id: "average", label: "Media", icon: "☁️" },
  { id: "exhausted", label: "Exausto", icon: "🔋" }
];

const timeOptions = ["30m", "1h", "2h", "4h", "Livre"];

type StoreActions = ReturnType<typeof useFocusStore>["actions"];
type MissionTab = "overview" | "missions" | "resources";
type SettingsTab = "projects" | "missions" | "settings";

export default function App() {
  const store = useFocusStore();
  const hasTodayCalibration = hasDailyCalibration(store.state);
  const hasWorkToCalibrate = hasActionableWork(store.state);

  return (
    <>
      <ScrollToTop />
      {store.error && <SupabaseErrorBanner message={store.error} />}
      <Routes>
        <Route
          path="/"
          element={store.loading ? <LoadingScreen /> : !hasWorkToCalibrate ? <Navigate to="/settings" replace /> : hasTodayCalibration ? <Navigate to="/today" replace /> : <Navigate to="/calibrate" replace />}
        />
        <Route path="/calibrate" element={store.loading ? <LoadingScreen /> : hasWorkToCalibrate ? <CalibrationPage {...store} /> : <Navigate to="/settings" replace />} />
        <Route
          path="/today"
          element={
            store.loading ? (
              <LoadingScreen />
            ) : !hasWorkToCalibrate ? (
              <Navigate to="/settings" replace />
            ) : hasTodayCalibration ? (
              <Shell state={store.state} actions={store.actions}>
              <TodayPage {...store} />
              </Shell>
            ) : (
              <Navigate to="/calibrate" replace />
            )
          }
        />
        <Route
          path="/focus/:stepId"
          element={
            <Shell state={store.state} actions={store.actions}>
              <FocusPage state={store.state} actions={store.actions} />
            </Shell>
          }
        />
        <Route
          path="/library"
          element={
            <Shell state={store.state} actions={store.actions}>
              <LibraryPage state={store.state} actions={store.actions} />
            </Shell>
          }
        />
        <Route
          path="/inbox"
          element={
            <Shell state={store.state} actions={store.actions}>
              <InboxPage state={store.state} actions={store.actions} />
            </Shell>
          }
        />
        <Route
          path="/schedule"
          element={
            <Shell state={store.state} actions={store.actions}>
              <SchedulePage state={store.state} actions={store.actions} />
            </Shell>
          }
        />
        <Route
          path="/settings"
          element={
            <Shell state={store.state} actions={store.actions}>
              <SettingsPage state={store.state} actions={store.actions} />
            </Shell>
          }
        />
      </Routes>
    </>
  );
}

function LoadingScreen() {
  return (
    <div className="grid min-h-screen place-items-center bg-background text-on-surface">
      <div className="text-center">
        <p className="text-2xl font-semibold text-primary">FocusOS</p>
        <p className="mt-3 font-mono text-sm uppercase tracking-[0.18em] text-outline">Sincronizando contexto</p>
      </div>
    </div>
  );
}

function hasDailyCalibration(state: AppState) {
  return isToday(state.dailyPlan?.date) || state.energyLogs.some((log) => isToday(log.date));
}

function hasActionableWork(state: AppState) {
  const activeProjects = new Set(state.projects.filter((project) => project.status === "active").map((project) => project.id));
  const activeMissions = new Set(
    state.missions
      .filter((mission) => activeProjects.has(mission.projectId) && mission.status !== "done" && mission.status !== "paused")
      .map((mission) => mission.id)
  );

  return state.steps.some((step) => activeMissions.has(step.missionId) && step.status !== "done");
}

function SupabaseErrorBanner({ message }: { message: string }) {
  return (
    <div className="fixed inset-x-0 top-0 z-50 border-b border-error/20 bg-error-container px-5 py-3 text-on-error-container shadow-sm">
      <div className="mx-auto flex max-w-7xl items-center gap-3 text-sm font-medium">
        <AlertTriangle size={18} />
        <span>Supabase: {message}</span>
      </div>
    </div>
  );
}

function ScrollToTop() {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [location.pathname]);

  return null;
}

function Shell({ children, state, actions }: { children: React.ReactNode; state: AppState; actions: StoreActions }) {
  const [captureOpen, setCaptureOpen] = useState(false);
  const location = useLocation();
  const todayEnergy = state.dailyPlan?.energy ? energyOptions.find((item) => item.id === state.dailyPlan?.energy)?.label : "Boa";
  const todayTime = formatMinutes(state.dailyPlan?.availableMinutes ?? 120);
  const isFocusRoute = location.pathname.startsWith("/focus/");

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.shiftKey && event.code === "Space") {
        event.preventDefault();
        setCaptureOpen(true);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (isFocusRoute) {
    return (
      <div className="min-h-screen bg-background text-on-surface">
        {children}
        <QuickCapture open={captureOpen} onOpenChange={setCaptureOpen} onSave={actions.addInbox} />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-on-surface lg:grid lg:grid-cols-[256px_1fr]">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-outline-variant/20 bg-surface px-6 py-8 shadow-sm lg:flex">
        <Link to="/today" className="mb-12 flex flex-col gap-1">
          <span className="text-3xl font-medium tracking-normal text-primary">FocusOS</span>
          <span className="text-base text-on-surface-variant">Stay centered</span>
        </Link>
        <nav className="flex flex-1 flex-col gap-3">
          <SideNavLink to="/today" active={location.pathname === "/today"} icon={<Target size={24} />} label="Missions" />
          <SideNavLink to="/schedule" active={location.pathname === "/schedule"} icon={<CalendarDays size={24} />} label="Schedule" />
          <SideNavLink to="/library" active={location.pathname === "/library"} icon={<FolderKanban size={24} />} label="Library" />
          <SideNavLink to="/settings" active={location.pathname === "/settings"} icon={<Settings size={24} />} label="Settings" />
        </nav>
        <div className="mt-auto flex flex-col gap-4">
          <button
            onClick={() => setCaptureOpen(true)}
            className="flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-primary px-5 text-lg font-bold text-white shadow-focus transition active:scale-[0.98]"
          >
            <Zap size={22} />
            Quick Capture
          </button>
          <Link to="/inbox" className="flex min-h-12 items-center gap-3 rounded-2xl px-5 text-on-surface-variant transition hover:bg-surface-container">
            <HelpCircle size={22} />
            Support
          </Link>
        </div>
      </aside>

      <div className="lg:col-start-2">
        <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5 md:px-10 lg:py-8">
          <Link to="/today" className="flex items-center gap-3 lg:hidden">
            <span className="text-2xl font-semibold tracking-tight text-primary">FocusOS</span>
            <span className="rounded-full bg-primary-fixed px-3 py-1 font-mono text-sm text-on-primary-fixed">v0.1</span>
          </Link>
          <div className="hidden flex-col gap-2 lg:flex">
            <span className="font-mono text-sm font-semibold uppercase tracking-[0.22em] text-outline">System Status</span>
            <div className="flex flex-wrap gap-3">
              <StatusPill dot label={`Energy: ${todayEnergy}`} />
              <StatusPill icon={<Clock3 size={15} />} label={`Available: ${todayTime}`} />
            </div>
          </div>
          <button className="hidden h-12 w-12 items-center justify-center rounded-full border-2 border-surface-container-highest bg-white shadow-sm lg:flex">
            <UserCircle size={28} className="text-on-surface-variant" />
          </button>
          <button
            onClick={() => setCaptureOpen(true)}
            className="flex min-h-12 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-white shadow-focus transition hover:scale-[1.02] lg:hidden"
          >
            <Plus size={18} />
            Capturar
          </button>
        </header>
        <main className="mx-auto w-full max-w-7xl px-5 pb-28 md:px-10 lg:pb-12">{children}</main>
      </div>
      <QuickCapture open={captureOpen} onOpenChange={setCaptureOpen} onSave={actions.addInbox} />
      <MobileNav pendingInbox={state.inbox.filter((item) => !item.processed).length} />
    </div>
  );
}

function SideNavLink({ to, active, icon, label }: { to: string; active: boolean; icon: React.ReactNode; label: string }) {
  return (
    <Link
      to={to}
      className={`flex min-h-14 items-center gap-4 rounded-2xl px-5 text-lg transition active:scale-[0.98] ${
        active ? "bg-primary text-white shadow-focus" : "text-on-surface-variant hover:bg-surface-container-high"
      }`}
    >
      {icon}
      {label}
    </Link>
  );
}

function StatusPill({ label, dot, icon }: { label: string; dot?: boolean; icon?: React.ReactNode }) {
  return (
    <span className="inline-flex min-h-8 items-center gap-2 rounded-full border border-outline-variant/40 bg-surface-container-low px-4 font-mono text-sm">
      {dot && <span className="h-2.5 w-2.5 rounded-full bg-tertiary" />}
      {icon}
      {label}
    </span>
  );
}

function MobileNav({ pendingInbox }: { pendingInbox: number }) {
  return (
    <nav className="fixed inset-x-3 bottom-3 z-20 grid grid-cols-4 rounded-full border border-outline-variant/60 bg-white/90 p-1 shadow-ambient backdrop-blur md:hidden">
      <MobileNavItem to="/today" icon={<Target size={18} />} label="Missões" />
      <MobileNavItem to="/schedule" icon={<CalendarDays size={18} />} label="Agenda" />
      <MobileNavItem to="/library" icon={<BookOpen size={18} />} label="Biblioteca" />
      <MobileNavItem to="/settings" icon={<Settings size={18} />} label={`Config${pendingInbox ? ` ${pendingInbox}` : ""}`} />
    </nav>
  );
}

function MobileNavItem({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <Link to={to} className="flex min-h-12 flex-col items-center justify-center gap-1 rounded-full text-xs text-on-surface-variant">
      {icon}
      {label}
    </Link>
  );
}

function CalibrationPage({
  state,
  actions
}: {
  state: AppState;
  actions: StoreActions;
  updatePlanForNextAction: ReturnType<typeof useFocusStore>["updatePlanForNextAction"];
}) {
  const navigate = useNavigate();
  const [energy, setEnergy] = useState<Energy | null>(null);
  const [timeChoice, setTimeChoice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const generatePlan = () => {
    if (!energy || !timeChoice) {
      setError("Escolha sua energia e o tempo disponivel para montar o plano.");
      return;
    }

    setError("");
    setLoading(true);
    const availableMinutes = minutesFromChoice(timeChoice.toLowerCase());
    const plan = buildDailyPlan(state, energy, availableMinutes);
    actions.logEnergy(energy, availableMinutes);

    window.setTimeout(() => {
      if (plan) {
        actions.setDailyPlan(plan);
        navigate("/today");
      } else {
        setError("Nao encontrei passos pendentes. Crie uma missao em Configuracoes para comecar.");
      }
      setLoading(false);
    }, 900);
  };

  return (
    <div className="min-h-screen bg-background px-5 py-10 text-on-surface md:px-10 md:py-16">
      <main className="mx-auto flex w-full max-w-5xl flex-col gap-14">
        <motion.header initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-8">
          <div className="flex items-center gap-3">
            <span className="text-2xl font-semibold tracking-tight text-primary">FocusOS</span>
            <span className="rounded-full bg-primary-fixed px-3 py-1 font-mono text-sm text-on-primary-fixed">v0.1</span>
          </div>
          <h1 className="max-w-4xl text-4xl font-semibold leading-tight tracking-normal md:text-6xl">
            {greeting(state.user.name)}
            <br />
            <span className="text-outline">Vamos calibrar seu dia.</span>
          </h1>
        </motion.header>

        <section className="space-y-16">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}>
            <SectionTitle icon={<Zap size={28} className="text-primary" />} title="Como esta sua energia agora?" />
            <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
              {energyOptions.map((option) => (
                <button
                  key={option.id}
                  onClick={() => setEnergy(option.id)}
                  className={`bento-card min-h-40 rounded-bento border-2 p-6 text-center ${
                    energy === option.id
                      ? "border-primary bg-white shadow-focus"
                      : "border-transparent bg-surface-container-low hover:bg-surface-container"
                  }`}
                >
                  <span className="block text-5xl">{option.icon}</span>
                  <span className="mt-5 block text-xs font-bold uppercase tracking-[0.18em] text-on-surface-variant">
                    {option.label}
                  </span>
                </button>
              ))}
            </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }}>
            <SectionTitle icon={<Timer size={28} className="text-primary" />} title="Quanto tempo voce tem para foco profundo?" />
            <div className="flex flex-wrap gap-3">
              {timeOptions.map((option) => (
                <button
                  key={option}
                  onClick={() => setTimeChoice(option)}
                  className={`min-h-12 rounded-full border px-7 text-lg transition active:scale-95 ${
                    timeChoice === option
                      ? "border-primary bg-primary text-white"
                      : "border-outline-variant bg-transparent text-on-surface-variant hover:bg-surface-container-high"
                  }`}
                >
                  {option}
                </button>
              ))}
            </div>
          </motion.div>
        </section>

        <footer className="grid items-end gap-8 xl:grid-cols-[1fr_320px]">
          <div className="flex flex-col items-center gap-5">
            <button
              onClick={generatePlan}
              disabled={loading}
              className="group flex min-h-20 min-w-[320px] items-center justify-center gap-3 rounded-full bg-primary px-12 text-2xl font-semibold text-white shadow-focus transition hover:scale-[1.02] disabled:cursor-wait disabled:opacity-70"
            >
              {loading ? "Calibrando..." : "Gerar Meu Plano"}
              {loading ? <Sparkles className="animate-pulse" /> : <ArrowRight className="transition group-hover:translate-x-1" />}
            </button>
            {error ? (
              <div className="flex flex-col items-center gap-3 text-center">
                <p className="text-base text-outline">{error}</p>
                <Link to="/settings" className="inline-flex min-h-11 items-center rounded-xl bg-primary-fixed px-5 font-semibold text-primary">
                  Criar missão em Configurações
                </Link>
              </div>
            ) : (
              <p className="text-base text-outline">A calibracao leva cerca de 4 segundos.</p>
            )}
          </div>
          <aside className="ambient-card hidden rounded-bento p-6 xl:block">
            <div className="mb-4 flex items-center gap-3">
              <span className="h-2 w-2 rounded-full bg-tertiary" />
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-on-surface-variant">Carga Cognitiva</span>
            </div>
            <p className="text-lg leading-8">
              Seu historico sugere que um <strong className="text-primary">bloco de 2h</strong> gera melhor producao criativa nas
              manhas de terca.
            </p>
          </aside>
        </footer>
      </main>
    </div>
  );
}

function TodayPage({
  state,
  actions,
  updatePlanForNextAction
}: {
  state: AppState;
  actions: StoreActions;
  updatePlanForNextAction: ReturnType<typeof useFocusStore>["updatePlanForNextAction"];
}) {
  const navigate = useNavigate();
  const [stuckOpen, setStuckOpen] = useState(false);
  const [missionTab, setMissionTab] = useState<MissionTab>("overview");
  const planAction = findActionFromPlan(state, state.dailyPlan);
  const action = planAction ?? getNextAction(state, state.dailyPlan?.energy, state.dailyPlan?.availableMinutes);
  const pendingInbox = state.inbox.filter((item) => !item.processed);

  useEffect(() => {
    if (action && (!state.dailyPlan || state.dailyPlan.stepId !== action.step.id)) {
      updatePlanForNextAction(action.step.id, action.mission.id, action.project.id, action.reason);
    }
  }, [action, state.dailyPlan, updatePlanForNextAction]);

  if (!action) {
    return (
      <EmptyState
        title="Nada pendente agora."
        text="Capture uma tarefa solta na Inbox ou crie uma missao para o FocusOS escolher a proxima acao."
        actionLabel="Abrir Inbox"
        to="/inbox"
      />
    );
  }

  const complete = () => actions.completeStep(action.step.id);
  const skip = () => {
    const nextState = { ...state, skippedStepIds: [...state.skippedStepIds, action.step.id] };
    const next = getNextAction(nextState, state.dailyPlan?.energy, state.dailyPlan?.availableMinutes);
    actions.skipStep(action.step.id);
    if (next) updatePlanForNextAction(next.step.id, next.mission.id, next.project.id, next.reason);
  };
  const missionProgress = progressForMission(state, action.mission.id);

  return (
    <div className="relative min-h-[calc(100vh-120px)] overflow-hidden py-2">
      <section className="relative z-10 mx-auto w-full max-w-6xl">
        <div className="mb-10">
          <h1 className="text-3xl font-semibold leading-tight text-primary md:text-4xl">{action.project.title}</h1>
          <MissionTabs active={missionTab} onChange={setMissionTab} />
        </div>

        {missionTab === "overview" && (
          <MissionOverview
            action={action}
            missionProgress={missionProgress}
            pendingInbox={pendingInbox.length}
            state={state}
            onFocus={() => navigate(`/focus/${action.step.id}`)}
            onStuck={() => setStuckOpen(true)}
            onSkip={skip}
          />
        )}

        {missionTab === "missions" && (
          <MissionBoard
            state={state}
            action={action}
            missionProgress={missionProgress}
            pendingInbox={pendingInbox.length}
            onCreate={() => navigate("/settings")}
            onBreakDown={actions.breakdownMission}
          />
        )}

        {missionTab === "resources" && <MissionResources state={state} actions={actions} activeProject={action.project} activeMission={action.mission} />}
      </section>
      <StuckModal open={stuckOpen} onOpenChange={setStuckOpen} stepTitle={action.step.title} />
    </div>
  );
}

function MissionTabs({ active, onChange }: { active: MissionTab; onChange: (tab: MissionTab) => void }) {
  const tabs: Array<{ id: MissionTab; label: string }> = [
    { id: "overview", label: "Overview" },
    { id: "missions", label: "Missions" },
    { id: "resources", label: "Resources" }
  ];

  return (
    <div className="mt-5 flex flex-wrap gap-8 border-b border-transparent">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`relative min-h-10 text-sm transition ${
            active === tab.id ? "font-semibold text-primary" : "text-on-surface-variant hover:text-on-surface"
          }`}
        >
          {tab.label}
          {active === tab.id && <span className="absolute inset-x-0 -bottom-1 h-0.5 rounded-full bg-primary" />}
        </button>
      ))}
    </div>
  );
}

function MissionOverview({
  action,
  missionProgress,
  pendingInbox,
  state,
  onFocus,
  onStuck,
  onSkip
}: {
  action: NextAction;
  missionProgress: number;
  pendingInbox: number;
  state: AppState;
  onFocus: () => void;
  onStuck: () => void;
  onSkip: () => void;
}) {
  return (
    <div className="lg:grid lg:min-h-[calc(100vh-220px)] lg:place-items-center">
      <section className="mx-auto flex w-full max-w-5xl flex-col items-center gap-12">
        <div className="text-center">
          <p className="font-mono text-sm font-semibold uppercase tracking-[0.22em] text-primary">What Now?</p>
          <div className="mx-auto mt-5 h-1 w-24 rounded-full bg-primary/20">
            <div className="h-full w-1/3 rounded-full bg-primary" />
          </div>
        </div>

        <motion.article
          layout
          className="focus-card relative grid w-full overflow-hidden rounded-bento border-2 border-primary bg-surface-container p-6 shadow-focus md:p-10 lg:grid-cols-[220px_1fr] lg:gap-10"
        >
          <div className="pointer-events-none absolute -bottom-12 -right-10 opacity-[0.035]">
            <Zap size={280} strokeWidth={1.2} />
          </div>
          <ProgressRing value={missionProgress} />
          <div className="relative flex flex-col justify-center gap-6">
            <div>
              <span className="rounded-full bg-primary/10 px-4 py-2 text-sm font-bold uppercase tracking-normal text-primary">
                Current Mission
              </span>
              <h1 className="mt-5 text-4xl font-semibold leading-tight md:text-6xl">{action.mission.title}</h1>
            </div>
            <div className="rounded-2xl border border-outline-variant/25 bg-white p-5 md:p-6">
              <div className="mb-3 flex items-center justify-between gap-4">
                <span className="text-sm font-bold uppercase tracking-[0.18em] text-outline">Next Step</span>
                <span className="inline-flex items-center gap-1 font-mono text-secondary">
                  <Clock3 size={18} />
                  {formatMinutes(action.step.estimatedMinutes)}
                </span>
              </div>
              <p className="text-2xl font-medium md:text-3xl">{action.step.title}</p>
            </div>
          </div>
        </motion.article>

        <div className="grid w-full gap-5 md:grid-cols-[2fr_1fr_1fr]">
          <button
            onClick={onFocus}
            className="flex min-h-20 items-center justify-center gap-4 rounded-2xl bg-primary px-8 text-2xl font-semibold text-white shadow-focus transition hover:bg-primary-container active:scale-[0.98]"
          >
            <Play size={30} />
            Start Focus Session
          </button>
          <button
            onClick={onStuck}
            className="flex min-h-20 items-center justify-center gap-3 rounded-2xl border-2 border-outline-variant/35 bg-white/40 px-6 text-xl text-on-surface transition hover:bg-surface-container-high active:scale-[0.98]"
          >
            <AlertTriangle size={25} className="text-tertiary" />
            I'm Stuck
          </button>
          <button
            onClick={onSkip}
            className="flex min-h-20 items-center justify-center gap-3 rounded-2xl border-2 border-outline-variant/35 bg-white/40 px-6 text-xl text-outline transition hover:bg-surface-container-high hover:text-on-surface active:scale-[0.98]"
          >
            <FastForward size={25} />
            Skip
          </button>
        </div>

        <div className="grid w-full gap-4 md:grid-cols-3">
          <StatusSummary label="Project" value={action.project.title} icon={<FolderKanban size={18} />} />
          <StatusSummary
            label="Plan"
            value={`${formatMinutes(state.dailyPlan?.availableMinutes ?? 120)} / ${
              energyOptions.find((item) => item.id === state.dailyPlan?.energy)?.label ?? "Boa"
            }`}
            icon={<RotateCcw size={18} />}
            to="/calibrate"
          />
          <StatusSummary label="Inbox" value={`${pendingInbox} quiet item${pendingInbox === 1 ? "" : "s"}`} icon={<Inbox size={18} />} />
        </div>
      </section>
    </div>
  );
}

function MissionBoard({
  state,
  action,
  missionProgress,
  pendingInbox,
  onCreate,
  onBreakDown
}: {
  state: AppState;
  action: NextAction;
  missionProgress: number;
  pendingInbox: number;
  onCreate: () => void;
  onBreakDown: (missionId: string) => void;
}) {
  const scheduledToday = state.missions.some((mission) => mission.scheduledDate === todayKey());
  const missions = state.missions
    .filter((mission) => mission.status !== "done" && mission.status !== "paused")
    .filter((mission) => (scheduledToday ? mission.scheduledDate === todayKey() : !mission.scheduledDate || mission.scheduledDate === todayKey()))
    .sort((a, b) => {
      if (a.id === action.mission.id) return -1;
      if (b.id === action.mission.id) return 1;
      return (a.scheduledDate ?? "").localeCompare(b.scheduledDate ?? "") || a.priority - b.priority || a.createdAt.localeCompare(b.createdAt);
    });
  const completed = state.missions.filter((mission) => mission.status === "done").length;

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_312px]">
      <section className="space-y-6">
        <div className="grid gap-4 md:grid-cols-[1fr_auto]">
          <label className="flex min-h-14 items-center gap-3 rounded-2xl bg-surface-container-low px-5 text-on-surface-variant">
            <Search size={20} />
            <input
              className="w-full border-none bg-transparent p-0 text-sm outline-none placeholder:text-outline focus:ring-0"
              placeholder="Search missions..."
            />
          </label>
          <button
            onClick={onCreate}
            className="flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-primary px-7 text-sm font-semibold text-white shadow-focus transition active:scale-[0.98]"
          >
            <Plus size={20} />
            Create New Mission
          </button>
        </div>

        <div className="space-y-4">
          {missions.map((mission, index) => (
            <MissionRow
              key={mission.id}
              mission={mission}
              steps={state.steps.filter((step) => step.missionId === mission.id)}
              progress={mission.id === action.mission.id ? missionProgress : progressForMission(state, mission.id)}
              active={mission.id === action.mission.id}
              priority={index === 0 ? "High Priority" : index === 1 ? "Med Priority" : "Low Priority"}
              onBreakDown={() => onBreakDown(mission.id)}
            />
          ))}
        </div>
      </section>

      <aside className="space-y-6">
        <MissionHealth missionProgress={missionProgress} />
        <section className="ambient-card rounded-none p-7">
          <h2 className="mb-6 text-lg font-semibold">Summary</h2>
          <div className="space-y-7 text-sm">
            <SummaryLine color="bg-primary" label="Critical Path Tasks" value={state.steps.filter((step) => step.status !== "done").length} />
            <SummaryLine color="bg-tertiary" label="Blockers Detected" value={pendingInbox} />
            <SummaryLine color="bg-secondary" label="Recently Completed" value={completed} />
          </div>
          <div className="mt-8 rounded-xl bg-primary p-5 text-white">
            <p className="text-xs font-bold uppercase tracking-[0.18em]">Focus Mode</p>
            <p className="mt-2 text-sm font-semibold">Deep work session: {formatMinutes(action.step.estimatedMinutes)} ready</p>
          </div>
        </section>
      </aside>
    </div>
  );
}

function MissionRow({
  mission,
  steps,
  progress,
  active,
  priority,
  onBreakDown
}: {
  mission: Mission;
  steps: Step[];
  progress: number;
  active: boolean;
  priority: string;
  onBreakDown?: () => void;
}) {
  const completed = mission.status === "done";
  const nextStep = steps.find((step) => step.status !== "done") ?? steps[0];
  const initials = active ? ["JD", "AS"] : ["JD"];

  return (
    <article className={`mission-row ${active ? "mission-row-active" : ""} ${completed ? "opacity-70" : ""}`}>
      <div className="grid items-start gap-4 sm:grid-cols-[1fr_auto]">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className={`text-lg font-medium ${completed ? "line-through text-outline" : ""}`}>{mission.title}</h2>
            <span className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase ${active ? "bg-primary-fixed text-primary" : "bg-surface-container text-outline"}`}>
              {active ? "Active" : mission.status === "done" ? "Completed" : "Backlog"}
            </span>
          </div>
          <p className="mt-2 text-sm text-on-surface-variant">{mission.description || nextStep?.title || "Ready for planning."}</p>
        </div>
        <span className={`rounded-full px-4 py-1.5 text-xs font-medium ${priority.startsWith("High") ? "bg-error-container text-on-error-container" : "bg-surface-container text-on-surface-variant"}`}>
          {priority}
        </span>
      </div>

      <div className="mt-6 flex items-center gap-4">
        <ProgressBar value={progress} />
        <span className="w-10 text-right font-mono text-xs text-on-surface-variant">{progress}%</span>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex -space-x-2">
          {initials.map((initial) => (
            <span key={initial} className="grid h-7 w-7 place-items-center rounded-full bg-primary-fixed text-[10px] font-bold text-primary ring-2 ring-white">
              {initial}
            </span>
          ))}
        </div>
        <div className="flex items-center gap-5 text-xs text-primary">
          {onBreakDown && (
            <button onClick={onBreakDown} className="font-semibold">
              Break Down
            </button>
          )}
          <button className="text-on-surface-variant">
            <PencilLine size={16} />
          </button>
          <button className="text-on-surface-variant">
            <ListChecks size={16} />
          </button>
        </div>
      </div>
    </article>
  );
}

function MissionHealth({ missionProgress }: { missionProgress: number }) {
  const high = Math.max(20, Math.min(65, missionProgress || 45));
  const med = 35;
  const low = Math.max(10, 100 - high - med);

  return (
    <section className="ambient-card rounded-none p-7">
      <div className="mb-7 flex items-center gap-3">
        <Gauge size={18} className="text-primary" />
        <h2 className="text-lg font-semibold">Mission Health</h2>
      </div>
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-on-surface-variant">Energy Allocation</p>
      <div className="flex h-12 overflow-hidden rounded-xl text-[10px] font-bold text-white">
        <div className="grid place-items-center bg-primary" style={{ width: `${high}%` }}>
          {high}% High
        </div>
        <div className="grid place-items-center bg-secondary" style={{ width: `${med}%` }}>
          {med}% Med
        </div>
        <div className="grid place-items-center bg-outline" style={{ width: `${low}%` }}>
          {low}% Low
        </div>
      </div>
      <div className="mt-6 grid grid-cols-2 gap-4">
        <div className="rounded-xl bg-white p-4 text-center">
          <p className="text-[10px] font-bold uppercase text-outline">Avg Completion</p>
          <p className="mt-1 text-2xl font-semibold text-primary">12.4d</p>
        </div>
        <div className="rounded-xl bg-white p-4 text-center">
          <p className="text-[10px] font-bold uppercase text-outline">Velocity</p>
          <p className="mt-1 text-2xl font-semibold text-secondary">+15%</p>
        </div>
      </div>
    </section>
  );
}

function SummaryLine({ color, label, value }: { color: string; label: string; value: number }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="flex items-center gap-3">
        <span className={`h-2 w-2 rounded-full ${color}`} />
        {label}
      </span>
      <strong className="font-mono">{value.toString().padStart(2, "0")}</strong>
    </div>
  );
}

function MissionResources({
  state,
  actions,
  activeProject,
  activeMission
}: {
  state: AppState;
  actions: StoreActions;
  activeProject: Project;
  activeMission: Mission;
}) {
  const missionResources = state.resources.filter((resource) => resource.missionId === activeMission.id);
  const projectResources = state.resources.filter((resource) => resource.projectId === activeProject.id && !resource.missionId);
  const otherGroups = state.projects
    .map((project) => ({
      project,
      missions: state.missions.filter((mission) => mission.projectId === project.id),
      resources: state.resources.filter((resource) => resource.projectId === project.id || state.missions.some((mission) => mission.projectId === project.id && mission.id === resource.missionId))
    }))
    .filter((group) => group.resources.length && group.project.id !== activeProject.id);

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <section className="space-y-6">
        <ResourceSection title="Missão atual" subtitle={activeMission.title} resources={missionResources} empty="Nenhum recurso vinculado a esta missão." />
        <ResourceSection title="Projeto" subtitle={activeProject.title} resources={projectResources} empty="Nenhum recurso geral do projeto ainda." />
        {otherGroups.map((group) => (
          <ResourceSection
            key={group.project.id}
            title={group.project.title}
            subtitle={`${group.missions.length} missões relacionadas`}
            resources={group.resources}
            empty=""
          />
        ))}
      </section>
      <aside className="ambient-card h-fit rounded-none p-7">
        <h2 className="text-2xl font-semibold">Adicionar recurso</h2>
        <p className="mt-2 leading-7 text-on-surface-variant">Notas, links, imagens e áudios podem ficar no nível do projeto ou de uma missão específica.</p>
        <ResourceForm state={state} actions={actions} defaultProjectId={activeProject.id} defaultMissionId={activeMission.id} />
      </aside>
    </div>
  );
}

function ResourceSection({ title, subtitle, resources, empty }: { title: string; subtitle: string; resources: Resource[]; empty: string }) {
  return (
    <section className="ambient-card rounded-none p-7">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-primary">{title}</p>
          <h2 className="mt-2 text-3xl font-semibold">{subtitle}</h2>
        </div>
        <span className="rounded-full bg-surface-container px-3 py-1 text-sm text-on-surface-variant">{resources.length} itens</span>
      </div>
      {resources.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {resources.map((resource) => (
            <ResourceCard key={resource.id} resource={resource} />
          ))}
        </div>
      ) : (
        <p className="rounded-2xl bg-surface-container-low p-5 text-on-surface-variant">{empty}</p>
      )}
    </section>
  );
}

function ResourceCard({ resource }: { resource: Resource }) {
  const icon = resource.type === "image" ? <Image size={20} /> : resource.type === "audio" ? <Mic size={20} /> : resource.type === "link" ? <Link2 size={20} /> : <FileText size={20} />;

  return (
    <article className="rounded-2xl border border-outline-variant/40 bg-white p-5">
      <div className="mb-4 flex items-center justify-between gap-4">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-surface-container text-primary">{icon}</span>
        <span className="rounded-full bg-primary-fixed px-3 py-1 text-[10px] font-bold uppercase text-primary">{resource.type}</span>
      </div>
      <h3 className="text-xl font-semibold">{resource.title}</h3>
      <p className="mt-3 line-clamp-3 leading-7 text-on-surface-variant">{resource.content || resource.url || "Sem descrição."}</p>
      {resource.url && (
        <a href={resource.url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-primary">
          Abrir recurso
          <ArrowRight size={16} />
        </a>
      )}
    </article>
  );
}

function ResourceForm({
  state,
  actions,
  defaultProjectId,
  defaultMissionId
}: {
  state: AppState;
  actions: StoreActions;
  defaultProjectId?: string;
  defaultMissionId?: string;
}) {
  const [projectId, setProjectId] = useState(defaultProjectId ?? state.projects[0]?.id ?? "");
  const [missionId, setMissionId] = useState(defaultMissionId ?? "");
  const [title, setTitle] = useState("");
  const [type, setType] = useState<ResourceType>("note");
  const [content, setContent] = useState("");
  const [url, setUrl] = useState("");
  const missions = state.missions.filter((mission) => mission.projectId === projectId);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    actions.addResource({
      projectId: projectId || undefined,
      missionId: missionId || undefined,
      title,
      type,
      content,
      url: type === "note" ? undefined : url
    });
    setTitle("");
    setContent("");
    setUrl("");
  };

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <input value={title} onChange={(event) => setTitle(event.target.value)} className="min-h-12 w-full rounded-xl border border-outline-variant bg-white px-4 outline-none focus:border-primary" placeholder="Título do recurso" />
      <div className="grid gap-3 sm:grid-cols-2">
        <select value={projectId} onChange={(event) => { setProjectId(event.target.value); setMissionId(""); }} className="min-h-12 rounded-xl border border-outline-variant bg-white px-3">
          <option value="">Sem projeto</option>
          {state.projects.map((project) => (
            <option key={project.id} value={project.id}>{project.title}</option>
          ))}
        </select>
        <select value={missionId} onChange={(event) => setMissionId(event.target.value)} className="min-h-12 rounded-xl border border-outline-variant bg-white px-3">
          <option value="">Geral do projeto</option>
          {missions.map((mission) => (
            <option key={mission.id} value={mission.id}>{mission.title}</option>
          ))}
        </select>
      </div>
      <select value={type} onChange={(event) => setType(event.target.value as ResourceType)} className="min-h-12 w-full rounded-xl border border-outline-variant bg-white px-3">
        <option value="note">Nota escrita</option>
        <option value="link">Link</option>
        <option value="image">Imagem</option>
        <option value="audio">Áudio</option>
        <option value="document">Documento</option>
      </select>
      {type !== "note" && (
        <input value={url} onChange={(event) => setUrl(event.target.value)} className="min-h-12 w-full rounded-xl border border-outline-variant bg-white px-4 outline-none focus:border-primary" placeholder="URL do arquivo, imagem, áudio ou link" />
      )}
      <textarea value={content} onChange={(event) => setContent(event.target.value)} rows={5} className="w-full resize-none rounded-xl border border-outline-variant bg-white px-4 py-3 outline-none focus:border-primary" placeholder="Contexto, nota ou descrição" />
      <button className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 font-semibold text-white">
        <Plus size={18} />
        Add Resource
      </button>
    </form>
  );
}

function ProgressRing({ value }: { value: number }) {
  const radius = 88;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.max(0, Math.min(value, 100)) / 100) * circumference;

  return (
    <div className="relative mx-auto grid h-48 w-48 place-items-center lg:mx-0">
      <svg className="h-full w-full -rotate-90" viewBox="0 0 200 200" aria-hidden="true">
        <circle cx="100" cy="100" r={radius} fill="transparent" stroke="#e2e2e2" strokeWidth="10" />
        <circle
          cx="100"
          cy="100"
          r={radius}
          fill="transparent"
          stroke="#0041c8"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          strokeWidth="10"
        />
      </svg>
      <div className="absolute text-center">
        <p className="text-5xl font-semibold text-primary">{value}%</p>
        <p className="mt-1 text-sm font-bold uppercase tracking-normal text-outline">Complete</p>
      </div>
    </div>
  );
}

function StatusSummary({
  label,
  value,
  icon,
  to
}: {
  label: string;
  value: string;
  icon: React.ReactNode;
  to?: string;
}) {
  const content = (
    <>
      <div className="flex items-center gap-2 text-outline">
        {icon}
        <span className="text-xs font-bold uppercase tracking-[0.18em]">{label}</span>
      </div>
      <p className="mt-3 text-lg font-semibold text-on-surface">{value}</p>
    </>
  );

  if (to) {
    return (
      <Link to={to} className="ambient-card rounded-2xl p-5 transition hover:border-primary/40">
        {content}
      </Link>
    );
  }

  return <article className="ambient-card rounded-2xl p-5">{content}</article>;
}

function FocusPage({ state, actions }: { state: AppState; actions: StoreActions }) {
  const { stepId } = useParams();
  const navigate = useNavigate();
  const step = state.steps.find((item) => item.id === stepId);
  const mission = step ? state.missions.find((item) => item.id === step.missionId) : undefined;
  const project = mission ? state.projects.find((item) => item.id === mission.projectId) : undefined;
  const [secondsLeft, setSecondsLeft] = useState((step?.estimatedMinutes ?? 15) * 60);
  const [running, setRunning] = useState(true);
  const [interruptions, setInterruptions] = useState(0);
  const [notes, setNotes] = useState("");
  const [stuckOpen, setStuckOpen] = useState(false);
  const startedAt = useMemo(() => new Date().toISOString(), []);

  useEffect(() => {
    if (step) actions.setStepRunning(step.id);
  }, [actions, step]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [running]);

  if (!step || !mission || !project) {
    return <EmptyState title="Sessao nao encontrada." text="Volte para a tela de hoje e escolha o proximo passo." actionLabel="Voltar" to="/today" />;
  }

  const elapsedMinutes = Math.max(1, Math.round(((step.estimatedMinutes * 60 - secondsLeft) / 60) * 10) / 10);
  const finish = () => {
    actions.finishFocusSession({
      id: createId(),
      missionId: mission.id,
      stepId: step.id,
      startedAt,
      finishedAt: new Date().toISOString(),
      duration: elapsedMinutes,
      interruptions,
      notes
    });
    navigate("/today");
  };
  const sessionProgress = Math.min(100, Math.max(0, Math.round(((step.estimatedMinutes * 60 - secondsLeft) / (step.estimatedMinutes * 60)) * 100)));

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-background text-on-surface">
      <div className="pointer-events-none absolute inset-0 opacity-60">
        <div className="absolute inset-0 bg-gradient-to-b from-surface-container-low to-background" />
      </div>
      <header className="relative z-10 flex items-center justify-between px-6 py-7 md:px-10">
        <Link to="/today" className="flex items-center gap-3">
          <Crosshair size={24} className="text-primary" />
          <span className="text-2xl font-medium tracking-normal">FocusOS</span>
        </Link>
        <button
          onClick={() => navigate("/today")}
          aria-label="Fechar sessao de foco"
          className="grid h-14 w-14 place-items-center rounded-full bg-surface-container-high text-on-surface-variant transition hover:bg-surface-variant active:scale-95"
        >
          <X size={26} />
        </button>
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center px-6 pb-8 md:px-10">
        <section className="mb-12 text-center">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-primary">
            <Zap size={18} />
            <span className="text-xs font-bold uppercase tracking-[0.18em]">Deep Work Active</span>
          </div>
          <h1 className="timer-glow font-mono text-7xl font-medium leading-none tracking-normal text-on-surface sm:text-8xl md:text-[150px]">
            {formatClock(secondsLeft)}
          </h1>
        </section>

        <section className="grid w-full gap-6 md:grid-cols-12">
          <article className="focus-session-card md:col-span-8">
            <div>
              <span className="font-mono text-sm uppercase tracking-[0.2em] text-outline">Current Mission</span>
              <h2 className="mt-4 text-4xl font-semibold leading-tight md:text-6xl">{mission.title}</h2>
              <div className="mt-7 flex items-center gap-4 rounded-2xl border border-outline-variant bg-background/50 p-4">
                <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary text-white">
                  <Play size={20} fill="currentColor" />
                </div>
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-outline">Current Step</p>
                  <p className="text-xl font-medium">{step.title}</p>
                </div>
              </div>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-[1fr_56px_auto]">
              <button
                onClick={finish}
                className="flex min-h-14 items-center justify-center gap-3 rounded-2xl bg-primary px-7 text-lg font-semibold text-white shadow-focus transition active:scale-[0.98]"
              >
                <CheckCircle2 size={22} />
                Complete Step
              </button>
              <button
                onClick={() => setRunning((value) => !value)}
                className="grid min-h-14 place-items-center rounded-2xl bg-surface-container-highest text-on-surface-variant transition hover:bg-surface-variant active:scale-[0.98]"
                aria-label={running ? "Pausar" : "Retomar"}
              >
                {running ? <Pause size={22} /> : <Play size={22} />}
              </button>
              <button
                onClick={() => {
                  setInterruptions((value) => value + 1);
                  setStuckOpen(true);
                }}
                className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-error-container px-6 text-on-error-container transition active:scale-[0.98]"
              >
                <AlertTriangle size={20} />
                I'm Stuck {interruptions ? `(${interruptions})` : ""}
              </button>
            </div>
          </article>

          <aside className="notes-card md:col-span-4">
            <div className="mb-5 flex items-center justify-between">
              <span className="text-sm font-bold uppercase tracking-[0.18em] text-outline">Quick Notes</span>
              <PencilLine size={20} className="text-outline" />
            </div>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="min-h-[220px] flex-1 resize-none border-none bg-transparent p-0 text-lg leading-8 text-on-surface outline-none placeholder:text-outline/60 focus:ring-0"
              placeholder="Capture distractions here..."
            />
            <div className="mt-5 border-t border-outline-variant pt-4">
              <p className="text-xs leading-5 text-outline">These notes will be saved with this focus session for review after you finish.</p>
            </div>
          </aside>
        </section>
      </main>

      <footer className="relative z-10 px-6 py-8 md:px-10">
        <div className="mx-auto flex max-w-6xl items-center gap-6">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-container-highest">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${sessionProgress}%` }} />
          </div>
          <span className="font-mono text-sm text-outline">Session Progress: {sessionProgress}%</span>
        </div>
      </footer>
      <StuckModal open={stuckOpen} onOpenChange={setStuckOpen} stepTitle={step.title} />
    </div>
  );
}

function SchedulePage({ state, actions }: { state: AppState; actions: StoreActions }) {
  const today = todayKey();
  const missions = state.missions
    .filter((mission) => mission.status !== "done")
    .sort((a, b) => (a.scheduledDate ?? "9999-12-31").localeCompare(b.scheduledDate ?? "9999-12-31") || a.priority - b.priority);

  return (
    <div className="space-y-8 pt-6">
      <PageTitle kicker="Agenda" title="Alocar missões quando houver um dia certo." />
      <section className="grid gap-4">
        {missions.length ? (
          missions.map((mission) => {
            const project = state.projects.find((item) => item.id === mission.projectId);
            return (
              <article key={mission.id} className="ambient-card grid gap-4 rounded-none p-6 md:grid-cols-[1fr_220px_auto] md:items-center">
                <div>
                  <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-primary">{project?.title ?? "Projeto"}</p>
                  <h2 className="mt-2 text-2xl font-semibold">{mission.title}</h2>
                  <p className="mt-2 text-on-surface-variant">{mission.description}</p>
                </div>
                <label className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-[0.16em] text-outline">Dia planejado</span>
                  <input
                    type="date"
                    value={mission.scheduledDate ?? ""}
                    min={today}
                    onChange={(event) => actions.scheduleMission(mission.id, event.target.value || undefined)}
                    className="min-h-12 w-full rounded-xl border border-outline-variant bg-white px-3 outline-none focus:border-primary"
                  />
                </label>
                <button
                  onClick={() => actions.scheduleMission(mission.id, undefined)}
                  className="min-h-12 rounded-xl border border-outline-variant px-5 text-on-surface-variant"
                >
                  Auto
                </button>
              </article>
            );
          })
        ) : (
          <EmptyState title="Sem missões para agendar." text="Crie missões em Configurações para montar sua agenda." actionLabel="Abrir Configurações" to="/settings" />
        )}
      </section>
    </div>
  );
}

function LibraryPage({ state, actions }: { state: AppState; actions: StoreActions }) {
  const baseDocs: Resource[] = [
    {
      id: "base-focusos-core",
      userId: state.user.id,
      title: "FocusOS v2 Core Architecture",
      type: "document",
      content: "Como calibrar o dia, escolher próxima ação e manter recursos ligados às missões.",
      createdAt: new Date().toISOString()
    },
    {
      id: "base-executive-clarity",
      userId: state.user.id,
      title: "Executive Clarity Guidelines",
      type: "document",
      content: "Guia para transformar tickets grandes em passos pequenos e executáveis.",
      createdAt: new Date().toISOString()
    },
    {
      id: "base-cognitive-load",
      userId: state.user.id,
      title: "Cognitive Load Research Beta",
      type: "document",
      content: "Notas base sobre energia, foco profundo e redução de troca de contexto.",
      createdAt: new Date().toISOString()
    }
  ];
  const allResources = [...baseDocs, ...state.resources];
  const projectDocs = state.projects.map((project) => ({
    project,
    count: state.resources.filter((resource) => resource.projectId === project.id || state.missions.some((mission) => mission.projectId === project.id && mission.id === resource.missionId)).length
  }));

  return (
    <div className="space-y-10 pt-2">
      <header className="flex flex-wrap items-center justify-between gap-5">
        <div className="flex flex-wrap items-baseline gap-4">
          <h1 className="text-2xl font-semibold text-primary">Library</h1>
          <span className="hidden h-5 w-px bg-outline-variant md:block" />
          <p className="italic text-on-surface-variant">Your cognitive external brain.</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex min-h-12 w-72 items-center gap-3 rounded-full bg-surface-container-low px-5 text-on-surface-variant">
            <Search size={18} />
            <input className="w-full bg-transparent text-sm outline-none" placeholder="Find resources..." />
          </label>
          <Link to="/today" className="grid h-11 w-11 place-items-center rounded-full text-on-surface-variant">
            <UserCircle size={22} />
          </Link>
        </div>
      </header>

      <section>
        <div className="mb-5 flex items-center justify-between">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-outline">Quick Access</p>
            <h2 className="mt-1 text-2xl font-semibold">Frequently Consulted</h2>
          </div>
          <Link to="/today" className="flex min-h-12 items-center gap-2 rounded-2xl bg-primary px-6 font-semibold text-white shadow-focus">
            <Plus size={18} />
            Add Resource
          </Link>
        </div>
        <div className="grid gap-5 md:grid-cols-3">
          {allResources.slice(0, 3).map((resource) => (
            <ResourceCard key={resource.id} resource={resource} />
          ))}
        </div>
      </section>

      <section className="grid gap-7 lg:grid-cols-[220px_1fr]">
        <aside className="space-y-3">
          <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-outline">Categories</p>
          <LibraryCategory active label="Project Docs" count={projectDocs.reduce((sum, item) => sum + item.count, 0)} />
          <LibraryCategory label="Reference Material" count={state.resources.filter((resource) => resource.type === "link" || resource.type === "document").length} />
          <LibraryCategory label="Inspiration" count={state.resources.filter((resource) => resource.type === "image" || resource.type === "audio").length} />
          <button className="mt-5 flex items-center gap-2 text-xs font-semibold uppercase text-primary">
            <Plus size={14} />
            New Folder
          </button>
        </aside>
        <div className="grid gap-5 md:grid-cols-2">
          {projectDocs.map(({ project, count }) => (
            <article key={project.id} className="ambient-card rounded-none p-7">
              <div className="mb-5 flex items-center gap-4">
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-surface-container text-primary">
                  <FolderKanban size={26} />
                </span>
                <div>
                  <h2 className="text-2xl font-semibold">{project.title} Resources</h2>
                  <p className="text-on-surface-variant">{count} documentos vinculados</p>
                </div>
              </div>
              <p className="line-clamp-3 leading-7 text-on-surface-variant">{project.context || "Sem contexto geral cadastrado ainda."}</p>
            </article>
          ))}
          <article className="ambient-card rounded-none p-7">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-primary">Last Upload</p>
            <h2 className="mt-4 text-2xl font-semibold">{state.resources[0]?.title ?? "Nenhum recurso enviado"}</h2>
            <p className="mt-3 leading-7 text-on-surface-variant">{state.resources[0]?.content ?? "Adicione recursos pela aba Resources de Missions."}</p>
          </article>
        </div>
      </section>
    </div>
  );
}

function LibraryCategory({ label, count, active = false }: { label: string; count: number; active?: boolean }) {
  return (
    <button className={`flex min-h-12 w-full items-center justify-between rounded-xl px-4 text-left text-sm ${active ? "border-l-4 border-primary bg-white text-on-surface" : "text-on-surface-variant"}`}>
      <span>{label}</span>
      <span className="text-xs text-outline">{count}</span>
    </button>
  );
}

function SettingsPage({ state, actions }: { state: AppState; actions: StoreActions }) {
  const [tab, setTab] = useState<SettingsTab>("projects");

  return (
    <div className="space-y-8 pt-6">
      <div>
        <PageTitle kicker="Configurações" title="Projetos, missões e preferências do FocusOS." compact />
        <SettingsTabs active={tab} onChange={setTab} />
      </div>
      {tab === "projects" && <ProjectSettings state={state} actions={actions} />}
      {tab === "missions" && <MissionSettings state={state} actions={actions} />}
      {tab === "settings" && <PreferenceSettings state={state} />}
    </div>
  );
}

function SettingsTabs({ active, onChange }: { active: SettingsTab; onChange: (tab: SettingsTab) => void }) {
  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ReactNode }> = [
    { id: "projects", label: "Projetos", icon: <FolderKanban size={18} /> },
    { id: "missions", label: "Missões", icon: <ClipboardList size={18} /> },
    { id: "settings", label: "Configurações", icon: <SlidersHorizontal size={18} /> }
  ];

  return (
    <div className="mt-6 flex flex-wrap gap-3">
      {tabs.map((item) => (
        <button
          key={item.id}
          onClick={() => onChange(item.id)}
          className={`flex min-h-12 items-center gap-2 rounded-2xl px-5 font-semibold ${active === item.id ? "bg-primary text-white shadow-focus" : "bg-surface-container-low text-on-surface-variant"}`}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
    </div>
  );
}

function ProjectSettings({ state, actions }: { state: AppState; actions: StoreActions }) {
  const [title, setTitle] = useState("");
  const [context, setContext] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    actions.addProject(title, context);
    setTitle("");
    setContext("");
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
      <form onSubmit={submit} className="ambient-card h-fit rounded-none p-7">
        <h2 className="text-2xl font-semibold">Novo projeto</h2>
        <div className="mt-5 space-y-4">
          <FloatingInput label="Nome do projeto" value={title} onChange={setTitle} placeholder="Ex: AgendaClin" />
          <textarea value={context} onChange={(event) => setContext(event.target.value)} rows={7} className="w-full resize-none rounded-2xl border border-outline-variant bg-white px-4 py-3 outline-none focus:border-primary" placeholder="Contexto geral, objetivos, restrições e padrão de trabalho do projeto." />
          <button className="min-h-14 w-full rounded-2xl bg-primary px-6 font-semibold text-white">Cadastrar Projeto</button>
        </div>
      </form>
      <div className="grid gap-5 md:grid-cols-2">
        {state.projects.map((project) => (
          <article key={project.id} className="ambient-card rounded-none p-6">
            <ProjectIcon icon={project.icon} />
            <h3 className="mt-5 text-2xl font-semibold">{project.title}</h3>
            <p className="mt-3 leading-7 text-on-surface-variant">{project.context || "Sem contexto cadastrado."}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

function MissionSettings({ state, actions }: { state: AppState; actions: StoreActions }) {
  const [projectId, setProjectId] = useState(state.projects[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [context, setContext] = useState("");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    actions.addMission(projectId, title, description, context);
    setTitle("");
    setDescription("");
    setContext("");
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[420px_1fr]">
      <form onSubmit={submit} className="ambient-card h-fit rounded-none p-7">
        <h2 className="text-2xl font-semibold">Novo ticket de missão</h2>
        <div className="mt-5 space-y-4">
          <select value={projectId} onChange={(event) => setProjectId(event.target.value)} className="min-h-14 w-full rounded-2xl border border-outline-variant bg-white px-4">
            {state.projects.map((project) => (
              <option key={project.id} value={project.id}>{project.title}</option>
            ))}
          </select>
          <FloatingInput label="Enunciado" value={title} onChange={setTitle} placeholder="Ex: Implementar login" />
          <textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={4} className="w-full resize-none rounded-2xl border border-outline-variant bg-white px-4 py-3 outline-none focus:border-primary" placeholder="Descrição do ticket/tarefa." />
          <textarea value={context} onChange={(event) => setContext(event.target.value)} rows={5} className="w-full resize-none rounded-2xl border border-outline-variant bg-white px-4 py-3 outline-none focus:border-primary" placeholder="Contexto extra, critérios de aceite, links ou observações." />
          <button disabled={!projectId} className="min-h-14 w-full rounded-2xl bg-primary px-6 font-semibold text-white disabled:opacity-40">Criar Missão</button>
        </div>
      </form>
      <div className="space-y-4">
        {state.missions.map((mission) => {
          const project = state.projects.find((item) => item.id === mission.projectId);
          return (
            <article key={mission.id} className="mission-row">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-primary">{project?.title ?? "Projeto"}</p>
                  <h3 className="mt-2 text-2xl font-semibold">{mission.title}</h3>
                  <p className="mt-2 leading-7 text-on-surface-variant">{mission.description}</p>
                </div>
                <button onClick={() => actions.breakdownMission(mission.id)} className="flex min-h-11 items-center gap-2 rounded-xl bg-primary-fixed px-4 text-sm font-semibold text-primary">
                  <Sparkles size={16} />
                  Breakdown IA
                </button>
              </div>
              {mission.context && <p className="mt-4 rounded-2xl bg-surface-container-low p-4 text-sm leading-6 text-on-surface-variant">{mission.context}</p>}
            </article>
          );
        })}
      </div>
    </div>
  );
}

function PreferenceSettings({ state }: { state: AppState }) {
  return (
    <div className="grid gap-5 md:grid-cols-3">
      <InfoCard title="Calibração diária" icon={<Gauge size={20} />}>
        <p className="leading-7 text-on-surface-variant">A tela de calibração aparece quando não há registro de energia para o dia atual.</p>
        <Link to="/calibrate" className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-primary px-4 font-semibold text-white">Recalibrar hoje</Link>
      </InfoCard>
      <InfoCard title="Usuário" icon={<UserCircle size={20} />}>
        <p className="text-2xl font-semibold">{state.user.name}</p>
        <p className="mt-2 text-sm text-on-surface-variant">{state.user.email}</p>
      </InfoCard>
      <InfoCard title="Base" icon={<BookOpen size={20} />}>
        <p className="leading-7 text-on-surface-variant">{state.projects.length} projetos, {state.missions.length} missões e {state.resources.length} recursos registrados.</p>
      </InfoCard>
    </div>
  );
}

function ProjectsPage({ state, actions }: { state: AppState; actions: StoreActions }) {
  const [projectTitle, setProjectTitle] = useState("");
  const [missionTitles, setMissionTitles] = useState<Record<string, string>>({});
  const [stepTitles, setStepTitles] = useState<Record<string, string>>({});

  const submitProject = (event: FormEvent) => {
    event.preventDefault();
    actions.addProject(projectTitle);
    setProjectTitle("");
  };

  return (
    <div className="space-y-8 pt-6">
      <PageTitle kicker="Estrutura" title="Projetos, missoes e passos pequenos." />
      <form onSubmit={submitProject} className="ambient-card flex flex-col gap-3 rounded-bento p-4 sm:flex-row">
        <FloatingInput label="Novo projeto" value={projectTitle} onChange={setProjectTitle} placeholder="Ex: Consultoria" />
        <button className="min-h-14 rounded-2xl bg-primary px-6 font-semibold text-white">Adicionar</button>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
        {state.projects.map((project) => (
          <ProjectCard
            key={project.id}
            project={project}
            missions={state.missions.filter((mission) => mission.projectId === project.id)}
            steps={state.steps}
            missionTitle={missionTitles[project.id] ?? ""}
            setMissionTitle={(value) => setMissionTitles((current) => ({ ...current, [project.id]: value }))}
            onAddMission={() => {
              actions.addMission(project.id, missionTitles[project.id] ?? "");
              setMissionTitles((current) => ({ ...current, [project.id]: "" }));
            }}
            stepTitles={stepTitles}
            setStepTitle={(missionId, value) => setStepTitles((current) => ({ ...current, [missionId]: value }))}
            onAddStep={(missionId) => {
              actions.addStep(missionId, stepTitles[missionId] ?? "");
              setStepTitles((current) => ({ ...current, [missionId]: "" }));
            }}
          />
        ))}
      </div>
    </div>
  );
}

function ProjectCard({
  project,
  missions,
  steps,
  missionTitle,
  setMissionTitle,
  onAddMission,
  stepTitles,
  setStepTitle,
  onAddStep
}: {
  project: Project;
  missions: Mission[];
  steps: Step[];
  missionTitle: string;
  setMissionTitle: (value: string) => void;
  onAddMission: () => void;
  stepTitles: Record<string, string>;
  setStepTitle: (missionId: string, value: string) => void;
  onAddStep: (missionId: string) => void;
}) {
  return (
    <article className="ambient-card rounded-bento p-6">
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <ProjectIcon icon={project.icon} />
          <h2 className="text-2xl font-semibold">{project.title}</h2>
        </div>
        <span className="rounded-full bg-surface-container px-3 py-1 text-sm text-on-surface-variant">{project.status}</span>
      </div>

      <div className="space-y-5">
        {missions.map((mission) => (
          <div key={mission.id} className="rounded-2xl bg-surface-container-low p-4">
            <div className="mb-3 flex items-center justify-between gap-4">
              <h3 className="font-semibold">{mission.title}</h3>
              <span className="font-mono text-sm text-primary">{progressForMission({ steps } as AppState, mission.id)}%</span>
            </div>
            <div className="space-y-2">
              {steps
                .filter((step) => step.missionId === mission.id)
                .sort((a, b) => a.order - b.order)
                .map((step) => (
                  <div key={step.id} className={`flex items-center gap-3 text-sm ${step.status === "done" ? "opacity-35" : ""}`}>
                    <span className="grid h-6 w-6 place-items-center rounded-md border border-outline-variant bg-white">
                      {step.status === "done" && <Check size={14} />}
                    </span>
                    <span className="flex-1">{step.title}</span>
                    <span className="font-mono text-on-surface-variant">{step.estimatedMinutes}m</span>
                  </div>
                ))}
            </div>
            <div className="mt-4 flex gap-2">
              <input
                value={stepTitles[mission.id] ?? ""}
                onChange={(event) => setStepTitle(mission.id, event.target.value)}
                className="min-h-11 flex-1 rounded-xl border border-outline-variant bg-white px-3 outline-none focus:border-primary"
                placeholder="Novo passo de ate 30 min"
              />
              <button onClick={() => onAddStep(mission.id)} className="rounded-xl bg-primary px-4 text-sm font-semibold text-white">
                <Plus size={18} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-5 flex gap-2">
        <input
          value={missionTitle}
          onChange={(event) => setMissionTitle(event.target.value)}
          className="min-h-12 flex-1 rounded-xl border border-outline-variant bg-white px-3 outline-none focus:border-primary"
          placeholder="Nova missao"
        />
        <button onClick={onAddMission} className="rounded-xl bg-primary px-4 font-semibold text-white">
          <Plus size={18} />
        </button>
      </div>
    </article>
  );
}

function InboxPage({ state, actions }: { state: AppState; actions: StoreActions }) {
  const [text, setText] = useState("");
  const activeProjects = state.projects.filter((project) => project.status === "active");

  const submit = (event: FormEvent) => {
    event.preventDefault();
    actions.addInbox(text);
    setText("");
  };

  return (
    <div className="space-y-8 pt-6">
      <PageTitle kicker="Captura rapida" title="Jogue aqui. Organize depois." />
      <form onSubmit={submit} className="ambient-card flex flex-col gap-3 rounded-bento p-4 sm:flex-row">
        <FloatingInput label="Nova captura" value={text} onChange={setText} placeholder="Digite qualquer coisa" />
        <button className="min-h-14 rounded-2xl bg-primary px-6 font-semibold text-white">Salvar</button>
      </form>
      <div className="grid gap-4">
        {state.inbox.map((item) => (
          <InboxRow key={item.id} item={item} projects={activeProjects} onProcess={actions.processInbox} />
        ))}
      </div>
    </div>
  );
}

function InboxRow({
  item,
  projects,
  onProcess
}: {
  item: InboxItem;
  projects: Project[];
  onProcess: (item: InboxItem, projectId: string) => void;
}) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");

  return (
    <article className={`ambient-card flex flex-col gap-4 rounded-bento p-5 md:flex-row md:items-center ${item.processed ? "opacity-40" : ""}`}>
      <p className="flex-1 text-lg">{item.text}</p>
      <select
        value={projectId}
        onChange={(event) => setProjectId(event.target.value)}
        className="min-h-12 rounded-xl border border-outline-variant bg-white px-3"
      >
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.title}
          </option>
        ))}
      </select>
      <button
        disabled={item.processed || !projectId}
        onClick={() => onProcess(item, projectId)}
        className="min-h-12 rounded-xl bg-primary px-5 font-semibold text-white disabled:opacity-40"
      >
        Virar missao
      </button>
    </article>
  );
}

function ReportsPage({ state }: { state: AppState }) {
  const totalFocused = state.focusSessions.reduce((sum, session) => sum + session.duration, 0);
  const completedSteps = state.steps.filter((step) => step.status === "done").length;
  const interruptions = state.focusSessions.reduce((sum, session) => sum + session.interruptions, 0);
  const avg = state.focusSessions.length ? Math.round(totalFocused / state.focusSessions.length) : 0;

  return (
    <div className="space-y-8 pt-6">
      <PageTitle kicker="Relatorios" title="Sinais leves, sem excesso de graficos." />
      <div className="grid gap-5 md:grid-cols-4">
        <Metric label="Tempo focado" value={formatMinutes(Math.round(totalFocused))} />
        <Metric label="Passos concluidos" value={completedSteps.toString()} />
        <Metric label="Media por sessao" value={avg ? formatMinutes(avg) : "0 min"} />
        <Metric label="Interrupcoes" value={interruptions.toString()} />
      </div>
      <section className="ambient-card rounded-bento p-6">
        <h2 className="mb-5 text-2xl font-semibold">Historico de energia</h2>
        <div className="space-y-3">
          {state.energyLogs.length ? (
            state.energyLogs.map((log) => (
              <div key={log.id} className="flex items-center justify-between rounded-2xl bg-surface-container-low p-4">
                <span>{log.date}</span>
                <span className="font-semibold">{energyOptions.find((item) => item.id === log.energy)?.label}</span>
                <span className="font-mono text-primary">{formatMinutes(log.availableMinutes)}</span>
              </div>
            ))
          ) : (
            <p className="text-on-surface-variant">Calibre seu dia para gerar o primeiro registro.</p>
          )}
        </div>
      </section>
    </div>
  );
}

function QuickCapture({
  open,
  onOpenChange,
  onSave
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (text: string) => void;
}) {
  const [text, setText] = useState("");

  const save = () => {
    onSave(text);
    setText("");
    onOpenChange(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-40 grid place-items-center bg-on-surface/20 p-5 backdrop-blur-sm"
          onMouseDown={() => onOpenChange(false)}
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            onMouseDown={(event) => event.stopPropagation()}
            className="ambient-card w-full max-w-2xl rounded-bento p-6"
          >
            <p className="mb-2 font-mono text-sm uppercase tracking-[0.18em] text-primary">Ctrl + Shift + Space</p>
            <textarea
              autoFocus
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  save();
                }
              }}
              rows={4}
              className="w-full resize-none rounded-2xl border border-outline-variant bg-white px-4 py-3 text-xl outline-none focus:border-primary"
              placeholder="Digite qualquer coisa. A categoria pode esperar."
            />
            <div className="mt-4 flex justify-end gap-3">
              <button onClick={() => onOpenChange(false)} className="min-h-12 rounded-xl px-5 text-on-surface-variant">
                Cancelar
              </button>
              <button onClick={save} className="min-h-12 rounded-xl bg-primary px-5 font-semibold text-white">
                Salvar na Inbox
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function StuckModal({ open, onOpenChange, stepTitle }: { open: boolean; onOpenChange: (open: boolean) => void; stepTitle: string }) {
  const [reason, setReason] = useState<StuckReason>("start");
  const plan = unstuckPlan(reason, stepTitle);
  const cards: Array<{ id: StuckReason; title: string; text: string; icon: React.ReactNode }> = [
    { id: "start", title: "I don't know where to start", text: "The first step feels invisible or hidden behind too many options.", icon: <Map size={34} /> },
    { id: "large", title: "It's too big", text: "The task feels like a mountain. Let's break it into pebbles.", icon: <Box size={34} /> },
    { id: "tired", title: "I'm feeling overwhelmed", text: "Too much noise, too many thoughts. You need a quiet space to breathe.", icon: <Waves size={34} /> },
    { id: "distracted", title: "I'm distracted", text: "Your mind is wandering. Let's anchor back to the now.", icon: <Timer size={34} /> },
    { id: "fear", title: "I'm afraid of a mistake", text: "Perfectionism is stalling you. Let's make it safe to just try something.", icon: <ShieldCheck size={34} /> }
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-40 overflow-y-auto bg-surface-container-low p-5" onMouseDown={() => onOpenChange(false)}>
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 18 }}
            onMouseDown={(event) => event.stopPropagation()}
            className="mx-auto flex min-h-[calc(100vh-40px)] w-full max-w-6xl flex-col"
          >
            <header className="flex items-center justify-between py-6">
              <Link to="/today" className="text-2xl font-medium text-primary">
                FocusOS
              </Link>
              <button
                onClick={() => onOpenChange(false)}
                className="grid h-12 w-12 place-items-center rounded-full bg-surface-container-high text-on-surface-variant transition hover:bg-surface-variant"
                aria-label="Fechar modo travado"
              >
                <X size={24} />
              </button>
            </header>
            <main className="flex flex-1 flex-col justify-center py-8">
              <div className="mx-auto max-w-3xl text-center">
                <h1 className="text-4xl font-semibold leading-tight md:text-6xl">What's happening?</h1>
                <p className="mt-5 text-xl leading-8 text-on-surface-variant">
                  It's okay to feel stuck. Let's find a way through this together by identifying the hurdle.
                </p>
              </div>

              <div className="mt-12 grid gap-6 md:grid-cols-3">
                {cards.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => setReason(item.id)}
                    className={`stuck-card min-h-64 p-8 text-left ${
                      reason === item.id ? "border-primary bg-white shadow-focus" : "border-transparent bg-white hover:border-outline-variant"
                    }`}
                  >
                    <span className="text-primary">{item.icon}</span>
                    <span className="mt-7 block text-3xl font-medium leading-tight">{item.title}</span>
                    <span className="mt-4 block text-lg leading-8 text-on-surface-variant">{item.text}</span>
                  </button>
                ))}
                <article className="stuck-card flex min-h-64 flex-col justify-center border-transparent bg-transparent p-8">
                  <button
                    onClick={() => onOpenChange(false)}
                    className="flex min-h-20 items-center justify-center gap-5 rounded-full border-2 border-outline-variant px-8 text-xl text-on-surface-variant transition hover:border-primary hover:text-primary"
                  >
                    Nevermind, I've got this
                    <ArrowRight size={26} />
                  </button>
                </article>
              </div>

              <section className="mt-8 rounded-bento border border-primary/20 bg-white p-6 shadow-ambient">
                <p className="mb-4 font-mono text-sm font-semibold uppercase tracking-[0.2em] text-primary">Plano de destravamento</p>
                <ol className="grid gap-4 md:grid-cols-3">
                  {plan.map((item, index) => (
                    <li key={item} className="flex gap-3 rounded-2xl bg-surface-container-low p-4">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-white">
                        {index + 1}
                      </span>
                      <span className="leading-7">{item}</span>
                    </li>
                  ))}
                </ol>
              </section>
            </main>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SectionTitle({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="mb-6 flex items-center gap-3">
      {icon}
      <h2 className="text-2xl font-medium">{title}</h2>
    </div>
  );
}

function PageTitle({ kicker, title, compact = false }: { kicker: string; title: string; compact?: boolean }) {
  return (
    <div className={compact ? "" : "space-y-3"}>
      <p className="font-mono text-sm uppercase tracking-[0.2em] text-primary">{kicker}</p>
      <h1 className={`${compact ? "mt-2 text-3xl" : "text-4xl md:text-6xl"} max-w-4xl font-semibold leading-tight`}>{title}</h1>
    </div>
  );
}

function InfoCard({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <article className="ambient-card rounded-bento p-6">
      <div className="mb-4 flex items-center gap-3 text-on-surface-variant">
        {icon}
        <h3 className="text-sm font-bold uppercase tracking-[0.18em]">{title}</h3>
      </div>
      {children}
    </article>
  );
}

function StatusChip({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <span className="inline-flex min-h-9 items-center gap-2 rounded-full bg-surface-container px-4 text-sm font-semibold text-on-surface-variant">
      {icon}
      {label}
    </span>
  );
}

function ProgressBar({ value }: { value: number }) {
  return (
    <div className="h-3 flex-1 overflow-hidden rounded-full bg-surface-container-high">
      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${value}%` }} />
    </div>
  );
}

function FloatingInput({
  label,
  value,
  onChange,
  placeholder
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className="flex flex-1 flex-col gap-2">
      <span className="px-1 text-xs font-semibold uppercase tracking-[0.16em] text-on-surface-variant">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="min-h-14 w-full rounded-2xl border border-outline-variant bg-white px-4 outline-none transition placeholder:text-outline focus:border-primary"
      />
    </label>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <article className="ambient-card rounded-bento p-6">
      <p className="text-sm font-bold uppercase tracking-[0.18em] text-on-surface-variant">{label}</p>
      <p className="mt-5 text-4xl font-semibold">{value}</p>
    </article>
  );
}

function EmptyState({ title, text, actionLabel, to }: { title: string; text: string; actionLabel: string; to: string }) {
  return (
    <section className="grid min-h-[70vh] place-items-center">
      <div className="ambient-card max-w-xl rounded-bento p-8 text-center">
        <h1 className="text-4xl font-semibold">{title}</h1>
        <p className="mt-4 text-lg leading-8 text-on-surface-variant">{text}</p>
        <Link to={to} className="mt-6 inline-flex min-h-12 items-center rounded-xl bg-primary px-5 font-semibold text-white">
          {actionLabel}
        </Link>
      </div>
    </section>
  );
}

function ProjectIcon({ icon }: { icon: string }) {
  const props = { size: 22, className: "text-primary" };
  if (icon === "CalendarDays") return <CalendarDays {...props} />;
  if (icon === "Utensils") return <Utensils {...props} />;
  if (icon === "Brain") return <Brain {...props} />;
  return <FolderKanban {...props} />;
}

function formatClock(seconds: number) {
  const minutes = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const rest = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${rest}`;
}
