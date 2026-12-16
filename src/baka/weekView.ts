import { BakaAtom, BakaTimetable } from "./bakalari-types";
import { normalizeTimetable } from "./timetable";

export type LessonStatus = "normal" | "changed" | "canceled" | "added";

export interface LessonView {
    key: string; // stejný klíč jako v normalizeTimetable
    hourId: number;
    caption: string; // Hours[].Caption ("1", "6a"…), "" když hodina v Hours není
    beginTime: string; // Hours[].BeginTime, jinak z atom.Start ve tvaru "H:MM"
    endTime: string; // Hours[].EndTime, jinak z atom.Start + Duration
    subjectAbbrev: string | null;
    subjectName: string | null;
    teacherName: string | null;
    roomAbbrev: string | null;
    theme: string | null;
    status: LessonStatus;
    changeText: string | null; // Change.Description, null bez změny
}

export interface DayView {
    date: string; // "YYYY-MM-DD" (část Day.Date před "T")
    dayOfWeek: number;
    dayType: string;
    description: string; // DayDescription
    isSchoolDay: boolean; // DayType === "WorkDay"
    lessons: LessonView[]; // seřazené podle Start
}

export interface WeekView {
    days: DayView[];
} // dny seřazené podle data

function lessonStatus(atom: BakaAtom): LessonStatus {
    if (atom.Change === null) return "normal";
    switch (atom.Change.ChangeType) {
        case "Canceled":
        case "Removed":
            return "canceled";
        case "Added":
            return "added";
        default:
            return "changed";
    }
}

function minutesToTime(start: number): string {
    return `${Math.floor(start / 60)}:${String(start % 60).padStart(2, "0")}`;
}

export function buildWeekView(raw: BakaTimetable): WeekView {
    const normalizedTimetable = normalizeTimetable(raw);

    const hours = new Map(raw.Hours.map((h) => [h.Id, h]));
    const subjects = new Map(raw.Subjects.map((s) => [s.Id, s]));
    const teachers = new Map(raw.Teachers.map((t) => [t.Id, t]));
    const rooms = new Map(raw.Rooms.map((r) => [r.Id, r]));

    return {
        days: normalizedTimetable.days.map((day): DayView => {
            const lessons = day.lessons.map((lesson): LessonView => {
                const hour = hours.get(lesson.hourId);
                const subjectId = lesson.atom.SubjectId;
                const teacherId = lesson.atom.TeacherId;
                const roomId = lesson.atom.RoomId;

                return {
                    key: lesson.key,
                    caption: hour?.Caption ?? "",
                    hourId: lesson.atom.HourId,
                    beginTime:
                        hour?.BeginTime ?? minutesToTime(lesson.atom.Start),
                    endTime:
                        hour?.EndTime ??
                        minutesToTime(lesson.atom.Start + lesson.atom.Duration),
                    subjectAbbrev:
                        subjectId === null
                            ? null
                            : (subjects.get(subjectId)?.Abbrev ?? subjectId),
                    subjectName:
                        subjectId === null
                            ? null
                            : (subjects.get(subjectId)?.Name ?? null),
                    teacherName:
                        teacherId === null
                            ? null
                            : (teachers.get(teacherId)?.Name ?? teacherId),
                    roomAbbrev:
                        roomId === null
                            ? null
                            : (rooms.get(roomId)?.Abbrev ?? roomId),
                    theme: lesson.atom.Theme ?? null,
                    status: lessonStatus(lesson.atom),
                    changeText: lesson.atom.Change?.Description ?? null,
                };
            });

            return {
                date: day.date,
                dayOfWeek: day.dayOfWeek,
                dayType: day.dayType,
                description: day.dayDescription,
                isSchoolDay: day.dayType === "WorkDay",
                lessons: lessons,
            };
        }),
    };
}
export function pickInitialDayIndex(week: WeekView, today: string): number {
    if (week.days.length === 0) return -1;
    const index = week.days.findIndex((day) => day.date >= today);
    if (index === -1) return week.days.length - 1;
    return index;
}
