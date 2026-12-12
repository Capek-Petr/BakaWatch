/**
 * Typy odpovědi Bakaláři API (ověřeno proti verzi 3.52.1, endpoint timetable/actual).
 * Zdroj pravdy: anonymizované fixtures v ./fixtures (week-with-changes.json, week-holiday.json).
 *
 * Poznámky ze skutečných dat (viz handoff):
 * - Odpověď vždy obsahuje celý týden po–pá, včetně minulých dnů.
 * - ID předmětů/místností/skupin mohou začínat mezerou (" 4"); nikdy neořezávat ani neprovádět trim.
 * - Hodiny 6a a 6b se v rozvrhu časově překrývají (různé skupiny).
 * - Dny bez výuky (DirectorDay, Celebration, Holiday) mají prázdné Atoms.
 * - Zrušená hodina (Canceled) má SubjectId/TeacherId/RoomId null a GroupIds [].
 */

export type ChangeType =
    | "RoomChanged"
    | "Substitution"
    | "Canceled"
    | "Added"
    | "Removed"
    | (string & {});

export type DayType =
    | "WorkDay"
    | "Weekend"
    | "Celebration"
    | "Holiday"
    | "DirectorDay"
    | "Undefined"
    | (string & {});

export interface BakaHour {
  Id: number;
  Caption: string;
  BeginTime: string;
  EndTime: string;
  Start: number;
  Duration: number;
}

export interface BakaChange {
  ChangeSubject: string | null;
  Day: string;
  Hours: string;
  ChangeType: ChangeType;
  ChangeDisplayType: string | null;
  Description: string;
  Time: string;
  TypeAbbrev: string | null;
  TypeName: string | null;
  AtomType: string;
  ChangeLessonInfo: string | null;
  BeginTime: string | null;
  EndTime: string | null;
  Start: number;
  Duration: number;
}

export interface BakaHomework {
  Id?: string;
  [key: string]: unknown;
}

export type LessonRelease = "NoChange" | (string & {});

export interface BakaAtom {
  HourId: number;
  Start: number;
  Duration: number;
  /** Může obsahovat víc skupin (spojené hodiny). ID mohou začínat mezerou. */
  GroupIds: string[];
  /** null u zrušené hodiny. */
  SubjectId: string | null;
  TeacherId: string | null;
  RoomId: string | null;
  IsLastRoomLesson: boolean;
  CycleIds: string[];
  Change: BakaChange | null;
  HomeworkIds: string[];
  Homeworks: BakaHomework[];
  Theme: string | null;
  WeekTheme: string | null;
  Assistants: unknown[];
  Notice: string;
  LessonRelease: LessonRelease;
  PlannedClasification: unknown | null;
}

export interface BakaDay {
  /** Normální vyučovací hodiny daného dne. Prázdné pole o dnech bez výuky. */
  Atoms: BakaAtom[];
  AssistanceAtoms: unknown[];
  /** 1 = pondělí ... 5 = pátek. */
  DayOfWeek: number;
  /** ISO datum s offsetem, např. "2026-10-19T00:00:00+02:00". */
  Date: string;
  DayDescription: string;
  DayType: DayType;
}

export interface BakaClass {
  Id: string;
  Abbrev: string;
  Name: string;
}

export interface BakaGroup {
  ClassId: string;
  Id: string;
  Abbrev: string;
  Name: string;
}

export interface BakaSubject {
  Id: string;
  Abbrev: string;
  Name: string;
}

export interface BakaTeacher {
  Id: string;
  Abbrev: string;
  Name: string;
}

export interface BakaRoom {
  Id: string;
  Abbrev: string;
  Name: string;
}

export interface BakaCycle {
  Id: string;
  Abbrev: string;
  Name: string;
}

/** Odpověď endpointu pro rozvrh týdne (aktuální i permanentní). */
export interface BakaTimetable {
  Hours: BakaHour[];
  Days: BakaDay[];
  Classes: BakaClass[];
  Groups: BakaGroup[];
  Subjects: BakaSubject[];
  Teachers: BakaTeacher[];
  Rooms: BakaRoom[];
  Cycles: BakaCycle[];
  Students: unknown[];
}
