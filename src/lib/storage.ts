import { useCallback, useEffect, useMemo, useState } from "react";
import { createId } from "./id";
import { supabase } from "./supabase";
import type { AppState, AppUser, Energy, FocusSession, InboxItem, Mission, Project, Resource, ResourceType, Step } from "./types";

const USER_ID_KEY = "focusos-user-id";
const DAILY_PLAN_KEY = "focusos-daily-plan";
const SKIPPED_STEPS_KEY = "focusos-skipped-steps";

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
}

function errorMessage(caught: unknown) {
  if (caught instanceof Error) return caught.message;
  if (caught && typeof caught === "object" && "message" in caught) {
    return String((caught as { message?: unknown }).message);
  }
  return "Erro ao carregar dados do Supabase.";
}

function getLocalUserId() {
  const current = localStorage.getItem(USER_ID_KEY);
  if (current) return current;
  const id = createId();
  localStorage.setItem(USER_ID_KEY, id);
  return id;
}

function createEmptyState(user: AppUser): AppState {
  return {
    user,
    projects: [],
    missions: [],
    steps: [],
    focusSessions: [],
    energyLogs: [],
    inbox: [],
    resources: [],
    skippedStepIds: readJson<string[]>(SKIPPED_STEPS_KEY, []),
    dailyPlan: readJson<AppState["dailyPlan"]>(DAILY_PLAN_KEY, undefined)
  };
}

function toProject(row: Record<string, unknown>): Project {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    title: String(row.title),
    context: String(row.context ?? ""),
    color: String(row.color),
    icon: String(row.icon),
    status: row.status as Project["status"],
    createdAt: String(row.created_at)
  };
}

function toMission(row: Record<string, unknown>): Mission {
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    title: String(row.title),
    description: String(row.description ?? ""),
    context: String(row.context ?? ""),
    priority: Number(row.priority),
    estimatedMinutes: Number(row.estimated_minutes),
    status: row.status as Mission["status"],
    scheduledDate: row.scheduled_date ? String(row.scheduled_date) : undefined,
    createdAt: String(row.created_at)
  };
}

function toStep(row: Record<string, unknown>): Step {
  return {
    id: String(row.id),
    missionId: String(row.mission_id),
    title: String(row.title),
    estimatedMinutes: Number(row.estimated_minutes),
    order: Number(row.step_order),
    status: row.status as Step["status"],
    createdAt: String(row.created_at)
  };
}

function toFocusSession(row: Record<string, unknown>): FocusSession {
  return {
    id: String(row.id),
    missionId: String(row.mission_id),
    stepId: String(row.step_id),
    startedAt: String(row.started_at),
    finishedAt: row.finished_at ? String(row.finished_at) : undefined,
    duration: Number(row.duration),
    interruptions: Number(row.interruptions),
    notes: String(row.notes ?? "")
  };
}

function toInboxItem(row: Record<string, unknown>): InboxItem {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    text: String(row.text),
    processed: Boolean(row.processed),
    createdAt: String(row.created_at)
  };
}

function toResource(row: Record<string, unknown>): Resource {
  return {
    id: String(row.id),
    userId: String(row.user_id),
    projectId: row.project_id ? String(row.project_id) : undefined,
    missionId: row.mission_id ? String(row.mission_id) : undefined,
    title: String(row.title),
    type: row.resource_type as ResourceType,
    content: String(row.content ?? ""),
    url: row.url ? String(row.url) : undefined,
    createdAt: String(row.created_at)
  };
}

async function loadResources(userId: string): Promise<Resource[]> {
  const { data, error } = await supabase.from("resources").select("*").eq("user_id", userId).order("created_at", { ascending: false });
  if (error) {
    if (error.code === "PGRST205" || error.code === "42703") return [];
    throw error;
  }
  return (data ?? []).map((row) => toResource(row));
}

async function ensureUser(): Promise<AppUser> {
  const auth = await supabase.auth.getUser();
  const authUser = auth.data.user;
  const localUserId = authUser?.id ?? getLocalUserId();
  const user: AppUser = {
    id: localUserId,
    name: authUser?.user_metadata?.name ?? "Marcus",
    email: authUser?.email ?? `focus-${localUserId}@focus.local`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo"
  };

  const { error } = await supabase.from("users").upsert(
    {
      id: user.id,
      name: user.name,
      email: user.email,
      timezone: user.timezone
    },
    { onConflict: "id" }
  );

  if (error) throw error;
  return user;
}

async function loadRemoteState(): Promise<AppState> {
  const user = await ensureUser();

  const [{ data: projectRows, error: projectsError }, { data: energyRows, error: energyError }, { data: inboxRows, error: inboxError }] =
    await Promise.all([
      supabase.from("projects").select("*").eq("user_id", user.id).order("created_at"),
      supabase.from("energy_logs").select("*").eq("user_id", user.id).order("log_date", { ascending: false }),
      supabase.from("inbox").select("*").eq("user_id", user.id).order("created_at", { ascending: false })
    ]);

  if (projectsError) throw projectsError;
  if (energyError) throw energyError;
  if (inboxError) throw inboxError;

  const projects = (projectRows ?? []).map((row) => toProject(row));
  const projectIds = projects.map((project) => project.id);

  const { data: missionRows, error: missionsError } = projectIds.length
    ? await supabase.from("missions").select("*").in("project_id", projectIds).order("priority")
    : { data: [], error: null };

  if (missionsError) throw missionsError;

  const missions = (missionRows ?? []).map((row) => toMission(row));
  const missionIds = missions.map((mission) => mission.id);

  const [{ data: stepRows, error: stepsError }, { data: sessionRows, error: sessionsError }, resources] = missionIds.length
    ? await Promise.all([
        supabase.from("steps").select("*").in("mission_id", missionIds).order("step_order"),
        supabase.from("focus_sessions").select("*").in("mission_id", missionIds).order("started_at", { ascending: false }),
        loadResources(user.id)
      ])
    : [
        { data: [], error: null },
        { data: [], error: null },
        await loadResources(user.id)
      ];

  if (stepsError) throw stepsError;
  if (sessionsError) throw sessionsError;

  return {
    ...createEmptyState(user),
    projects,
    missions,
    steps: (stepRows ?? []).map((row) => toStep(row)),
    focusSessions: (sessionRows ?? []).map((row) => toFocusSession(row)),
    energyLogs: (energyRows ?? []).map((row) => ({
      id: String(row.id),
      userId: String(row.user_id),
      date: String(row.log_date),
      energy: row.energy as Energy,
      availableMinutes: Number(row.available_minutes)
    })),
    inbox: (inboxRows ?? []).map((row) => toInboxItem(row)),
    resources
  };
}

export function useFocusStore() {
  const [state, setState] = useState<AppState>(() =>
    createEmptyState({
      id: getLocalUserId(),
      name: "Marcus",
      email: `focus-${getLocalUserId()}@focus.local`,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo"
    })
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      setState(await loadRemoteState());
    } catch (caught) {
      setError(errorMessage(caught));
      console.error(caught);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    writeJson(DAILY_PLAN_KEY, state.dailyPlan);
  }, [state.dailyPlan]);

  useEffect(() => {
    writeJson(SKIPPED_STEPS_KEY, state.skippedStepIds);
  }, [state.skippedStepIds]);

  const actions = useMemo(
    () => ({
      async resetDemo() {
        await refresh();
      },
      logEnergy(energy: Energy, availableMinutes: number) {
        const date = new Date().toISOString().slice(0, 10);
        const entry = {
          id: createId(),
          userId: state.user.id,
          date,
          energy,
          availableMinutes
        };

        setState((current) => ({
          ...current,
          energyLogs: [...current.energyLogs.filter((log) => log.date !== date), entry]
        }));

        void supabase.from("energy_logs").upsert(
          {
            id: entry.id,
            user_id: entry.userId,
            log_date: entry.date,
            energy: entry.energy,
            available_minutes: entry.availableMinutes
          },
          { onConflict: "user_id,log_date" }
        );
      },
      setDailyPlan(plan: AppState["dailyPlan"]) {
        setState((current) => ({ ...current, dailyPlan: plan }));
      },
      skipStep(stepId: string) {
        setState((current) => ({ ...current, skippedStepIds: [...new Set([...current.skippedStepIds, stepId])] }));
      },
      completeStep(stepId: string) {
        setState((current) => ({
          ...current,
          steps: current.steps.map((step) => (step.id === stepId ? { ...step, status: "done" } : step)),
          skippedStepIds: current.skippedStepIds.filter((id) => id !== stepId)
        }));
        void supabase.from("steps").update({ status: "done" }).eq("id", stepId);
      },
      setStepRunning(stepId: string) {
        setState((current) => ({
          ...current,
          steps: current.steps.map((step) => (step.id === stepId ? { ...step, status: "running" } : step))
        }));
        void supabase.from("steps").update({ status: "running" }).eq("id", stepId);
      },
      finishFocusSession(session: FocusSession) {
        setState((current) => ({
          ...current,
          focusSessions: [...current.focusSessions, session],
          steps: current.steps.map((step) => (step.id === session.stepId ? { ...step, status: "done" } : step))
        }));

        void supabase.from("focus_sessions").insert({
          id: session.id,
          mission_id: session.missionId,
          step_id: session.stepId,
          started_at: session.startedAt,
          finished_at: session.finishedAt,
          duration: session.duration,
          interruptions: session.interruptions,
          notes: session.notes
        });
        void supabase.from("steps").update({ status: "done" }).eq("id", session.stepId);
      },
      addInbox(text: string) {
        const value = text.trim();
        if (!value) return;
        const item: InboxItem = {
          id: createId(),
          userId: state.user.id,
          text: value,
          processed: false,
          createdAt: new Date().toISOString()
        };

        setState((current) => ({ ...current, inbox: [item, ...current.inbox] }));
        void supabase.from("inbox").insert({
          id: item.id,
          user_id: item.userId,
          text: item.text,
          processed: item.processed,
          created_at: item.createdAt
        });
      },
      processInbox(item: InboxItem, projectId: string) {
        const mission: Mission = {
          id: createId(),
          projectId,
          title: item.text.slice(0, 72),
          description: "Criada a partir da Inbox.",
          context: "",
          priority: 2,
          estimatedMinutes: 30,
          status: "not_started",
          createdAt: new Date().toISOString()
        };
        const step: Step = {
          id: createId(),
          missionId: mission.id,
          title: `Definir primeiro passo para: ${item.text.slice(0, 64)}`,
          estimatedMinutes: 15,
          order: 1,
          status: "pending",
          createdAt: new Date().toISOString()
        };

        setState((current) => ({
          ...current,
          inbox: current.inbox.map((entry) => (entry.id === item.id ? { ...entry, processed: true } : entry)),
          missions: [...current.missions, mission],
          steps: [...current.steps, step]
        }));

        void supabase.from("inbox").update({ processed: true }).eq("id", item.id);
        void supabase.from("missions").insert({
          id: mission.id,
          project_id: mission.projectId,
          title: mission.title,
          description: mission.description,
          context: mission.context,
          priority: mission.priority,
          estimated_minutes: mission.estimatedMinutes,
          status: mission.status,
          created_at: mission.createdAt
        });
        void supabase.from("steps").insert({
          id: step.id,
          mission_id: step.missionId,
          title: step.title,
          estimated_minutes: step.estimatedMinutes,
          step_order: step.order,
          status: step.status,
          created_at: step.createdAt
        });
      },
      addProject(title: string, context = "") {
        const value = title.trim();
        if (!value) return;
        const project: Project = {
          id: createId(),
          userId: state.user.id,
          title: value,
          context: context.trim(),
          color: "#0041c8",
          icon: "FolderKanban",
          status: "active",
          createdAt: new Date().toISOString()
        };

        setState((current) => ({ ...current, projects: [...current.projects, project] }));
        void supabase.from("projects").insert({
          id: project.id,
          user_id: project.userId,
          title: project.title,
          context: project.context,
          color: project.color,
          icon: project.icon,
          status: project.status,
          created_at: project.createdAt
        });
      },
      addMission(projectId: string, title: string, description = "", context = "") {
        const value = title.trim();
        if (!value) return;
        const mission: Mission = {
          id: createId(),
          projectId,
          title: value,
          description: description.trim() || "Missao criada manualmente.",
          context: context.trim(),
          priority: 2,
          estimatedMinutes: 30,
          status: "not_started",
          createdAt: new Date().toISOString()
        };

        setState((current) => ({ ...current, missions: [...current.missions, mission] }));
        void supabase.from("missions").insert({
          id: mission.id,
          project_id: mission.projectId,
          title: mission.title,
          description: mission.description,
          context: mission.context,
          priority: mission.priority,
          estimated_minutes: mission.estimatedMinutes,
          status: mission.status,
          created_at: mission.createdAt
        });
      },
      scheduleMission(missionId: string, scheduledDate?: string) {
        setState((current) => ({
          ...current,
          missions: current.missions.map((mission) => (mission.id === missionId ? { ...mission, scheduledDate } : mission))
        }));
        void supabase.from("missions").update({ scheduled_date: scheduledDate || null }).eq("id", missionId);
      },
      addResource(input: {
        projectId?: string;
        missionId?: string;
        title: string;
        type: ResourceType;
        content: string;
        url?: string;
      }) {
        const title = input.title.trim();
        if (!title) return;
        const resource: Resource = {
          id: createId(),
          userId: state.user.id,
          projectId: input.projectId,
          missionId: input.missionId,
          title,
          type: input.type,
          content: input.content.trim(),
          url: input.url?.trim() || undefined,
          createdAt: new Date().toISOString()
        };

        setState((current) => ({ ...current, resources: [resource, ...current.resources] }));
        void supabase.from("resources").insert({
          id: resource.id,
          user_id: resource.userId,
          project_id: resource.projectId ?? null,
          mission_id: resource.missionId ?? null,
          title: resource.title,
          resource_type: resource.type,
          content: resource.content,
          url: resource.url ?? null,
          created_at: resource.createdAt
        });
      },
      breakdownMission(missionId: string) {
        const mission = state.missions.find((item) => item.id === missionId);
        if (!mission) return;
        const existing = state.steps.filter((step) => step.missionId === missionId);
        const ideas = [
          `Definir resultado esperado de ${mission.title}`,
          `Listar dependencias e riscos de ${mission.title}`,
          `Executar primeiro bloco de implementacao`,
          `Validar entrega e registrar aprendizados`
        ];
        const created = ideas
          .filter((title) => !existing.some((step) => step.title === title))
          .map((title, index): Step => ({
            id: createId(),
            missionId,
            title,
            estimatedMinutes: index === 0 ? 15 : 25,
            order: existing.length + index + 1,
            status: "pending",
            createdAt: new Date().toISOString()
          }));
        if (!created.length) return;

        setState((current) => ({ ...current, steps: [...current.steps, ...created] }));
        void supabase.from("steps").insert(
          created.map((step) => ({
            id: step.id,
            mission_id: step.missionId,
            title: step.title,
            estimated_minutes: step.estimatedMinutes,
            step_order: step.order,
            status: step.status,
            created_at: step.createdAt
          }))
        );
      },
      addStep(missionId: string, title: string, estimatedMinutes = 15) {
        const value = title.trim();
        if (!value) return;
        const order = state.steps.filter((step) => step.missionId === missionId).length + 1;
        const step: Step = {
          id: createId(),
          missionId,
          title: value,
          estimatedMinutes,
          order,
          status: "pending",
          createdAt: new Date().toISOString()
        };

        setState((current) => ({ ...current, steps: [...current.steps, step] }));
        void supabase.from("steps").insert({
          id: step.id,
          mission_id: step.missionId,
          title: step.title,
          estimated_minutes: step.estimatedMinutes,
          step_order: step.order,
          status: step.status,
          created_at: step.createdAt
        });
      }
    }),
    [refresh, state.missions, state.steps, state.user.id]
  );

  const updatePlanForNextAction = useCallback((stepId: string, missionId: string, projectId: string, reason: string) => {
    setState((current) => ({
      ...current,
      dailyPlan: current.dailyPlan
        ? { ...current.dailyPlan, stepId, missionId, projectId, reason }
        : {
            date: new Date().toISOString().slice(0, 10),
            energy: "good",
            availableMinutes: 120,
            stepId,
            missionId,
            projectId,
            reason
          }
    }));
  }, []);

  return { state, actions, updatePlanForNextAction, error, loading };
}
