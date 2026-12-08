export interface EstuarySchoolMeta {
  name: string;
}

export interface EstuaryCampus {
  id: string;
  school: string;
  name: string;
  fx: number;
  fy: number;
}

export interface EstuaryEvent {
  id: string;
  slug?: string;
  title: string;
  date: string;
  kind: 'single' | 'joint' | 'all';
  schools: string[];
  venue?: string;
}

export interface EstuaryAnchor {
  kind: 'none' | 'event' | 'school';
  x: number;
  y: number;
  progress: number;
  pinVisible: boolean;
  w: number;
  h: number;
}

export interface EstuaryMeta {
  schools: Record<string, EstuarySchoolMeta>;
}

export interface EstuaryMountOptions {
  base?: string;
  signal?: AbortSignal;
  tilt?: number;
  estFov?: number;
  radius?: number;
  grow?: number;
  lift?: number;
  margin?: number;
  intro?: boolean;
  holdDoll?: number;
  morphDur?: number;
  dollShift?: [number, number] | (() => [number, number]);
  shift?: [number, number] | (() => [number, number]);
  zoom?: number;
  background?: [number, number, number];
  onMorph?: (state: 'doll' | 'morphing' | 'estuary') => void;
  onHover?: (campus: EstuaryCampus | null, pos?: [number, number]) => void;
  onAct?: (event: EstuaryEvent, index: number, total: number) => void;
  onSchool?: (
    schoolId: string,
    campus: EstuaryCampus,
    events: EstuaryEvent[],
    schoolCampuses: EstuaryCampus[],
  ) => void;
  onResume?: () => void;
  onAnchor?: (anchor: EstuaryAnchor) => void;
  onContextLost?: () => void;
  onContextRestored?: () => void;
}

export interface EstuaryHandle {
  meta: EstuaryMeta;
  campuses: EstuaryCampus[];
  events: EstuaryEvent[];
  acts: EstuaryEvent[];
  hasDoll: boolean;
  readonly morph: number;
  readonly morphState: 'doll' | 'morphing' | 'estuary';
  readonly mode: 'story' | 'school' | 'event';
  canvas: HTMLCanvasElement;
  showSchool: (schoolId: string) => void;
  focusEvent: (slug: string) => void;
  resumeStory: () => void;
  goto: (delta: number) => void;
  morphTo: (target: number) => void;
  setMorph: (value: number) => void;
  toggleMorph: () => void;
  pause: (paused: boolean) => void;
  setMotionPaused: (paused: boolean) => void;
  destroy: () => void;
}

export function mountEstuaryField(
  container: HTMLElement,
  opts?: EstuaryMountOptions,
): Promise<EstuaryHandle>;
