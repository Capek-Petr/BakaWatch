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

export function isBakaHour(value: unknown): value is BakaHour {
    if (typeof value !== "object" || value === null) return false;
    const obj = value as Record<string, unknown>;
    return (
        typeof obj.Id === "number" &&
        typeof obj.Caption === "string" &&
        typeof obj.BeginTime === "string" &&
        typeof obj.EndTime === "string" &&
        typeof obj.Start === "number" &&
        typeof obj.Duration === "number"
    );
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

export function isBakaChange(value: unknown): value is BakaChange {
    if (typeof value !== "object" || value === null) return false;
    const obj = value as Record<string, unknown>;
    return (
        typeof obj.Day === "string" &&
        typeof obj.Hours === "string" &&
        typeof obj.ChangeType === "string" &&
        typeof obj.Description === "string" &&
        typeof obj.Time === "string" &&
        typeof obj.AtomType === "string" &&
        typeof obj.Start === "number" &&
        typeof obj.Duration === "number"
    );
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

/**
 * Kontroluje jen pole, která kód skutečně čte (diff.ts, timetable.ts, eventText.ts).
 * Ostatní pole (Notice, LessonRelease, Homeworks, ...) záměrně nekontrolujeme, aby
 * jedno neočekávané null u jiné školy nezneplatnilo celý týden. Až je UI začne
 * zobrazovat, přidej jejich kontrolu sem.
 */
export function isBakaAtom(value: unknown): value is BakaAtom {
    if (typeof value !== "object" || value === null) return false;
    const obj = value as Record<string, unknown>;
    return (
        typeof obj.HourId === "number" &&
        typeof obj.Start === "number" &&
        typeof obj.Duration === "number" &&
        Array.isArray(obj.GroupIds) &&
        (obj.SubjectId === null || typeof obj.SubjectId === "string") &&
        (obj.TeacherId === null || typeof obj.TeacherId === "string") &&
        (obj.RoomId === null || typeof obj.RoomId === "string") &&
        (obj.Change === null || isBakaChange(obj.Change))
    );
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

export function isBakaDay(value: unknown): value is BakaDay {
    if (typeof value !== "object" || value === null) return false;
    const obj = value as Record<string, unknown>;
    return (
        Array.isArray(obj.Atoms) &&
        obj.Atoms.every(isBakaAtom) &&
        typeof obj.DayOfWeek === "number" &&
        typeof obj.Date === "string" &&
        typeof obj.DayDescription === "string" &&
        typeof obj.DayType === "string"
    );
}

export interface BakaClass {
    Id: string;
    Abbrev: string;
    Name: string;
}

export function isBakaClass(value: unknown): value is BakaClass {
    if (typeof value !== "object" || value === null) return false;
    const obj = value as Record<string, unknown>;
    return (
        typeof obj.Id === "string" &&
        typeof obj.Abbrev === "string" &&
        typeof obj.Name === "string"
    );
}

export interface BakaGroup {
    ClassId: string;
    Id: string;
    Abbrev: string;
    Name: string;
}

export function isBakaGroup(value: unknown): value is BakaGroup {
    if (typeof value !== "object" || value === null) return false;
    const obj = value as Record<string, unknown>;
    return (
        typeof obj.ClassId === "string" &&
        typeof obj.Id === "string" &&
        typeof obj.Abbrev === "string" &&
        typeof obj.Name === "string"
    );
}

export interface BakaSubject {
    Id: string;
    Abbrev: string;
    Name: string;
}

export function isBakaSubject(value: unknown): value is BakaSubject {
    if (typeof value !== "object" || value === null) return false;
    const obj = value as Record<string, unknown>;
    return (
        typeof obj.Id === "string" &&
        typeof obj.Abbrev === "string" &&
        typeof obj.Name === "string"
    );
}

export interface BakaTeacher {
    Id: string;
    Abbrev: string;
    Name: string;
}

export function isBakaTeacher(value: unknown): value is BakaTeacher {
    if (typeof value !== "object" || value === null) return false;
    const obj = value as Record<string, unknown>;
    return (
        typeof obj.Id === "string" &&
        typeof obj.Abbrev === "string" &&
        typeof obj.Name === "string"
    );
}

export interface BakaRoom {
    Id: string;
    Abbrev: string;
    Name: string;
}

export function isBakaRoom(value: unknown): value is BakaRoom {
    if (typeof value !== "object" || value === null) return false;
    const obj = value as Record<string, unknown>;
    return (
        typeof obj.Id === "string" &&
        typeof obj.Abbrev === "string" &&
        typeof obj.Name === "string"
    );
}

export interface BakaCycle {
    Id: string;
    Abbrev: string;
    Name: string;
}

export function isBakaCycle(value: unknown): value is BakaCycle {
    if (typeof value !== "object" || value === null) return false;
    const obj = value as Record<string, unknown>;
    return (
        typeof obj.Id === "string" &&
        typeof obj.Abbrev === "string" &&
        typeof obj.Name === "string"
    );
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

export function isBakaTimetable(value: unknown): value is BakaTimetable {
    if (typeof value !== "object" || value === null) return false;
    const obj = value as Record<string, unknown>;
    return (
        Array.isArray(obj.Hours) &&
        obj.Hours.every(isBakaHour) &&
        Array.isArray(obj.Days) &&
        obj.Days.every(isBakaDay) &&
        Array.isArray(obj.Classes) &&
        obj.Classes.every(isBakaClass) &&
        Array.isArray(obj.Groups) &&
        obj.Groups.every(isBakaGroup) &&
        Array.isArray(obj.Subjects) &&
        obj.Subjects.every(isBakaSubject) &&
        Array.isArray(obj.Teachers) &&
        obj.Teachers.every(isBakaTeacher) &&
        Array.isArray(obj.Rooms) &&
        obj.Rooms.every(isBakaRoom) &&
        Array.isArray(obj.Cycles) &&
        obj.Cycles.every(isBakaCycle) &&
        Array.isArray(obj.Students)
    );
}
