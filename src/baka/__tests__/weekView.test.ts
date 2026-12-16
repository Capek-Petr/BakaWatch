import type { BakaTimetable } from "../bakalari-types";
import weekHoliday from "../fixtures/week-holiday.json";
import weekWithChanges from "../fixtures/week-with-changes.json";
import { normalizeTimetable } from "../timetable";
import { buildWeekView, LessonView, pickInitialDayIndex, WeekView } from "../weekView";

const changes = weekWithChanges as unknown as BakaTimetable; // 19.–23. 10. 2026
const holiday = weekHoliday as unknown as BakaTimetable; // 26.–30. 10. 2026

function clone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value));
}

function lesson(week: WeekView, date: string, hourId: number): LessonView {
    const day = week.days.find((d) => d.date === date);
    const found = day?.lessons.find((l) => l.hourId === hourId);
    if (!found) throw new Error(`hodina ${hourId} dne ${date} nenalezena`);
    return found;
}

describe("buildWeekView", () => {
    describe("dny", () => {
        it("vytvoří všech 5 dní s datem, typem a popisem", () => {
            const view = buildWeekView(changes);
            expect(view.days.map((d) => d.date)).toEqual([
                "2026-10-19",
                "2026-10-20",
                "2026-10-21",
                "2026-10-22",
                "2026-10-23",
            ]);
            expect(view.days[0]).toMatchObject({
                dayOfWeek: 1,
                dayType: "WorkDay",
                description: "",
                isSchoolDay: true,
            });
        });

        it("volno: dny bez hodin a isSchoolDay false", () => {
            const view = buildWeekView(holiday);
            expect(view.days).toHaveLength(5);
            for (const day of view.days) {
                expect(day.lessons).toEqual([]);
                expect(day.isSchoolDay).toBe(false);
            }
            expect(view.days.map((d) => d.dayType)).toEqual([
                "DirectorDay",
                "DirectorDay",
                "Celebration",
                "Holiday",
                "Holiday",
            ]);
        });

        it("seřadí dny podle data, i když přijdou v jiném pořadí", () => {
            const raw = clone(changes);
            raw.Days.reverse();
            expect(buildWeekView(raw).days.map((d) => d.date)).toEqual(
                buildWeekView(changes).days.map((d) => d.date),
            );
        });

        it("počet hodin odpovídá datům", () => {
            const view = buildWeekView(changes);
            expect(view.days.map((d) => d.lessons.length)).toEqual(
                changes.Days.map((d) => d.Atoms.length),
            );
        });
    });

    describe("hodiny", () => {
        it("doplní čas, předmět, učitele a učebnu", () => {
            const view = buildWeekView(changes);
            expect(lesson(view, "2026-10-19", 5)).toEqual({
                key: "2026-10-19#5#0",
                hourId: 5,
                caption: "3",
                beginTime: "10:00",
                endTime: "10:45",
                subjectAbbrev: "MAT",
                subjectName: "Matematika",
                teacherName: "Učitel 1",
                roomAbbrev: "fyz1",
                theme: "Posloupnosti - úvod",
                status: "normal",
                changeText: null,
            });
        });

        it("změna učebny → changed s textem změny", () => {
            const view = buildWeekView(changes);
            expect(lesson(view, "2026-10-19", 3)).toMatchObject({
                caption: "1",
                subjectAbbrev: "VAP",
                roomAbbrev: "u1b",
                status: "changed",
                changeText: "Změna místnosti: u1b",
            });
        });

        it("suplování → changed", () => {
            const view = buildWeekView(changes);
            expect(lesson(view, "2026-10-19", 6).status).toBe("changed");
        });

        it("zrušená hodina → canceled, chybějící id dají null", () => {
            const view = buildWeekView(changes);
            expect(lesson(view, "2026-10-19", 8)).toMatchObject({
                caption: "6a",
                beginTime: "12:45",
                endTime: "13:30",
                subjectAbbrev: null,
                subjectName: null,
                teacherName: null,
                roomAbbrev: null,
                theme: null,
                status: "canceled",
                changeText: "Zrušeno",
            });
        });

        it("počty stavů odpovídají typům změn v datech", () => {
            const statuses = buildWeekView(changes).days.flatMap((d) =>
                d.lessons.map((l) => l.status),
            );
            const count = (s: string) => statuses.filter((x) => x === s).length;
            expect(count("normal")).toBe(27);
            expect(count("changed")).toBe(3); // 2× RoomChanged, 1× Substitution
            expect(count("added")).toBe(2);
            expect(count("canceled")).toBe(1);
        });

        it.each([
            ["Canceled", "canceled"],
            ["Removed", "canceled"],
            ["Added", "added"],
            ["RoomChanged", "changed"],
            ["Substitution", "changed"],
            ["NecoNoveho", "changed"],
        ])("ChangeType %p → %p", (changeType, status) => {
            const raw = clone(changes);
            const atom = raw.Days[0].Atoms.find((a) => a.HourId === 5)!;
            atom.Change = { ...raw.Days[0].Atoms[0].Change!, ChangeType: changeType };
            expect(lesson(buildWeekView(raw), "2026-10-19", 5).status).toBe(status);
        });

        it("klíče hodin odpovídají normalizeTimetable", () => {
            const keys = buildWeekView(changes).days.flatMap((d) => d.lessons.map((l) => l.key));
            const expected = [...normalizeTimetable(changes).lessonsByKey.keys()];
            expect([...keys].sort()).toEqual([...expected].sort());
        });

        it("hodiny ve dni seřadí podle začátku", () => {
            const raw = clone(changes);
            for (const day of raw.Days) day.Atoms.reverse();
            for (const day of buildWeekView(raw).days) {
                const begins = day.lessons.map((l) => {
                    const [h, m] = l.beginTime.split(":").map(Number);
                    return h * 60 + m;
                });
                expect(begins).toEqual([...begins].sort((a, b) => a - b));
            }
        });
    });

    describe("chybějící údaje", () => {
        it("neznámá id ukáže jako id, název předmětu null", () => {
            const raw = clone(changes);
            const atom = raw.Days[0].Atoms.find((a) => a.HourId === 5)!;
            atom.SubjectId = "XX";
            atom.TeacherId = "TX";
            atom.RoomId = "RX";
            expect(lesson(buildWeekView(raw), "2026-10-19", 5)).toMatchObject({
                subjectAbbrev: "XX",
                subjectName: null,
                teacherName: "TX",
                roomAbbrev: "RX",
            });
        });

        it("hodina mimo Hours: prázdný caption, čas spočítaný ze Start a Duration", () => {
            const raw = clone(changes);
            const atom = raw.Days[0].Atoms.find((a) => a.HourId === 5)!;
            atom.HourId = 99;
            atom.Start = 425; // 7:05
            atom.Duration = 60; // do 8:05
            expect(lesson(buildWeekView(raw), "2026-10-19", 99)).toMatchObject({
                caption: "",
                beginTime: "7:05",
                endTime: "8:05",
            });
        });

        it("vstup nemění", () => {
            const before = JSON.stringify(changes);
            buildWeekView(changes);
            expect(JSON.stringify(changes)).toBe(before);
        });
    });
});

describe("pickInitialDayIndex", () => {
    const view = buildWeekView(changes); // 19.–23. 10.

    it.each([
        ["2026-10-19", 0],
        ["2026-10-21", 2],
        ["2026-10-23", 4],
    ])("den v týdnu %p → %p", (today, index) => {
        expect(pickInitialDayIndex(view, today)).toBe(index);
    });

    it("před týdnem → první den", () => {
        expect(pickInitialDayIndex(view, "2026-10-17")).toBe(0);
    });

    it("po týdnu (víkend) → poslední den", () => {
        expect(pickInitialDayIndex(view, "2026-10-24")).toBe(4);
    });

    it("když den today chybí, vezme první následující", () => {
        const raw = clone(changes);
        raw.Days = raw.Days.filter((d) => !d.Date.startsWith("2026-10-21"));
        expect(pickInitialDayIndex(buildWeekView(raw), "2026-10-21")).toBe(2); // 22. 10.
    });

    it("prázdný týden → -1", () => {
        expect(pickInitialDayIndex({ days: [] }, "2026-10-21")).toBe(-1);
    });
});
