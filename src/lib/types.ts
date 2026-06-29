export type Energy = "excellent" | "good" | "average" | "exhausted";
export type ProjectStatus = "active" | "archived" | "done";
export type MissionStatus = "not_started" | "in_progress" | "done" | "paused";
export type StepStatus = "pending" | "running" | "done";
export type ResourceType = "note" | "link" | "image" | "audio" | "document";

export type AppUser = {
  id: string;
  name: string;
  email: string;
  timezone: string;
};

export type Project = {
  id: string;
  userId: string;
  title: string;
  context: string;
  color: string;
  icon: string;
  status: ProjectStatus;
  createdAt: string;
};

export type Mission = {
  id: string;
  projectId: string;
  title: string;
  description: string;
  context: string;
  priority: number;
  estimatedMinutes: number;
  status: MissionStatus;
  scheduledDate?: string;
  createdAt: string;
};

export type Step = {
  id: string;
  missionId: string;
  title: string;
  estimatedMinutes: number;
  order: number;
  status: StepStatus;
  createdAt: string;
};

export type FocusSession = {
  id: string;
  missionId: string;
  stepId: string;
  startedAt: string;
  finishedAt?: string;
  duration: number;
  interruptions: number;
  notes: string;
};

export type EnergyLog = {
  id: string;
  userId: string;
  date: string;
  energy: Energy;
  availableMinutes: number;
};

export type InboxItem = {
  id: string;
  userId: string;
  text: string;
  processed: boolean;
  createdAt: string;
};

export type Resource = {
  id: string;
  userId: string;
  projectId?: string;
  missionId?: string;
  title: string;
  type: ResourceType;
  content: string;
  url?: string;
  createdAt: string;
};

export type DailyPlan = {
  date: string;
  energy: Energy;
  availableMinutes: number;
  projectId: string;
  missionId: string;
  stepId: string;
  reason: string;
};

export type AppState = {
  user: AppUser;
  projects: Project[];
  missions: Mission[];
  steps: Step[];
  focusSessions: FocusSession[];
  energyLogs: EnergyLog[];
  inbox: InboxItem[];
  resources: Resource[];
  skippedStepIds: string[];
  dailyPlan?: DailyPlan;
};

export type NextAction = {
  project: Project;
  mission: Mission;
  step: Step;
  reason: string;
};
