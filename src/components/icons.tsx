import {
  Activity,
  CalendarCheck,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  ExternalLink,
  Flag,
  Footprints,
  Gauge,
  HeartPulse,
  House,
  Leaf,
  LogOut,
  type LucideIcon,
  Medal,
  MessageSquareText,
  Minus,
  Moon,
  Mountain,
  PencilLine,
  Plus,
  RefreshCw,
  Route,
  Ruler,
  ServerCog,
  SkipForward,
  SlidersHorizontal,
  Target,
  Timer,
  TrendingUp,
  TriangleAlert,
  Undo2,
  UserRound,
  Wind,
  X,
  Zap,
} from "lucide-react";

const ICONS = {
  // navegação
  home: House,
  plan: CalendarDays,
  runs: Activity,
  settings: SlidersHorizontal,
  chevron: ChevronRight,
  back: ChevronLeft,
  external: ExternalLink,
  // ações
  sync: RefreshCw,
  edit: PencilLine,
  skip: SkipForward,
  undo: Undo2,
  plus: Plus,
  minus: Minus,
  logout: LogOut,
  // estados
  check: Check,
  missed: X,
  rest: Moon,
  alert: TriangleAlert,
  // métricas e seções
  distance: Ruler,
  time: Clock,
  pace: Timer,
  heart: HeartPulse,
  climb: Mountain,
  load: TrendingUp,
  goal: Target,
  week: CalendarCheck,
  splits: Flag,
  structure: ClipboardList,
  coach: MessageSquareText,
  user: UserRound,
  status: ServerCog,
  // tipos de treino
  easy: Footprints,
  recovery: Leaf,
  strides: Wind,
  interval: Zap,
  tempo: Gauge,
  long: Route,
  race: Medal,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const C = ICONS[name];
  return <C size={size} strokeWidth={2} aria-hidden="true" focusable="false" />;
}

export type WorkoutKind = "easy" | "recovery" | "strides" | "interval" | "tempo" | "long" | "race";

/** Ícone/cor pelo nome do tipo de treino. Nomes desconhecidos caem em "easy". */
export function workoutKind(type: string): WorkoutKind {
  const t = type.toLowerCase();
  if (/intervalad|tiros|vo2/.test(t)) return "interval";
  if (/strides/.test(t)) return "strides";
  if (/long/.test(t)) return "long";
  if (/prova|teste|meia maratona|simulado/.test(t)) return "race";
  if (/ritmo|limiar|tempo|progressiv/.test(t)) return "tempo";
  if (/regenerativ|recupera/.test(t)) return "recovery";
  return "easy";
}

export function WorkoutIcon({ type, size = 22 }: { type: string; size?: number }) {
  const kind = workoutKind(type);
  return (
    <span className={`tile ${kind}`}>
      <Icon name={kind} size={size} />
    </span>
  );
}
