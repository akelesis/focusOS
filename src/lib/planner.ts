import type { AppState, DailyPlan, Energy, NextAction, Step } from "./types";

const energyLimit: Record<Energy, number> = {
  excellent: 30,
  good: 30,
  average: 25,
  exhausted: 15
};

export function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

export function isToday(date?: string) {
  return Boolean(date && date === todayKey());
}

export function minutesFromChoice(choice: string) {
  const options: Record<string, number> = {
    "30m": 30,
    "1h": 60,
    "2h": 120,
    "4h": 240,
    livre: 480
  };
  return options[choice] ?? 120;
}

export function planReason(energy: Energy, availableMinutes: number, step: Step) {
  if (energy === "exhausted") {
    return `Energia baixa: escolhi um passo de ${step.estimatedMinutes} min para reduzir atrito.`;
  }
  if (availableMinutes <= 60) {
    return `Janela curta: este passo cabe no tempo disponivel e destrava a missao.`;
  }
  return `Melhor proxima acao: alta prioridade, tempo curto e baixo custo de inicio.`;
}

export function getNextAction(state: AppState, energy: Energy = "good", availableMinutes = 120): NextAction | null {
  const activeProjects = new Set(state.projects.filter((project) => project.status === "active").map((project) => project.id));
  const activeMissions = state.missions
    .filter((mission) => activeProjects.has(mission.projectId) && mission.status !== "done" && mission.status !== "paused")
    .filter((mission) => !mission.scheduledDate || mission.scheduledDate === todayKey());
  const hasScheduledToday = activeMissions.some((mission) => mission.scheduledDate === todayKey());
  const missions = activeMissions
    .filter((mission) => (hasScheduledToday ? mission.scheduledDate === todayKey() : true))
    .sort((a, b) => a.priority - b.priority || a.createdAt.localeCompare(b.createdAt));

  const candidateSteps = missions.flatMap((mission) =>
    state.steps
      .filter((step) => step.missionId === mission.id && step.status !== "done" && !state.skippedStepIds.includes(step.id))
      .sort((a, b) => a.order - b.order)
      .slice(0, 1)
      .map((step) => ({ mission, step }))
  );

  const limit = Math.min(energyLimit[energy], Math.max(15, availableMinutes));
  const selected = candidateSteps.find(({ step }) => step.estimatedMinutes <= limit) ?? candidateSteps[0];
  if (!selected) return null;

  const project = state.projects.find((item) => item.id === selected.mission.projectId);
  if (!project) return null;

  return {
    project,
    mission: selected.mission,
    step: selected.step,
    reason: planReason(energy, availableMinutes, selected.step)
  };
}

export function buildDailyPlan(state: AppState, energy: Energy, availableMinutes: number): DailyPlan | null {
  const action = getNextAction(state, energy, availableMinutes);
  if (!action) return null;

  return {
    date: todayKey(),
    energy,
    availableMinutes,
    projectId: action.project.id,
    missionId: action.mission.id,
    stepId: action.step.id,
    reason: action.reason
  };
}

export function findActionFromPlan(state: AppState, plan?: DailyPlan): NextAction | null {
  if (!plan) return getNextAction(state);
  const project = state.projects.find((item) => item.id === plan.projectId);
  const mission = state.missions.find((item) => item.id === plan.missionId);
  const step = state.steps.find((item) => item.id === plan.stepId && item.status !== "done");

  if (!project || !mission || !step) {
    return getNextAction(state, plan.energy, plan.availableMinutes);
  }

  return { project, mission, step, reason: plan.reason };
}

export function progressForMission(state: AppState, missionId: string) {
  const steps = state.steps.filter((step) => step.missionId === missionId);
  if (!steps.length) return 0;
  return Math.round((steps.filter((step) => step.status === "done").length / steps.length) * 100);
}
