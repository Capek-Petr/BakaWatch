import type { BakaTimetable } from "../bakalari-types";
import weekHoliday from "../fixtures/week-holiday.json";
import weekWithChanges from "../fixtures/week-with-changes.json";
import { normalizeTimetable } from "../timetable";

const holiday = weekHoliday as unknown as BakaTimetable;
const withChanges = weekWithChanges as unknown as BakaTimetable;

describe("normalizeTimetable", () => {
    it("seřadí dny podle data vzestupně", () => {
        const result = normalizeTimetable(withChanges);
        const dates = result.days.map((d) => d.date);
        expect(dates).toEqual([...dates].sort());
    });

    it("vytáhne jen datovou část z ISO data (bez posunu časovou zónou)", () => {
        const result = normalizeTimetable(withChanges);
        expect(result.days[0].date).toBe("2026-10-19");
    });

    it("zachová dny bez výuky s prázdnými lessons (DirectorDay/Celebration/Holiday)", () => {
        const result = normalizeTimetable(holiday);
        expect(result.days).toHaveLength(5);
        for (const day of result.days) {
            expect(day.lessons).toHaveLength(0);
            expect(["DirectorDay", "Celebration", "Holiday"]).toContain(
                day.dayType,
            );
        }
    });

    it("seřadí hodiny v rámci dne podle Start", () => {
        const result = normalizeTimetable(withChanges);
        const monday = result.days.find((d) => d.date === "2026-10-19")!;
        const starts = monday.lessons.map((l) => l.atom.Start);
        expect(starts).toEqual([...starts].sort((a, b) => a - b));
    });

    it("vytvoří unikátní klíč pro každou hodinu ve formátu datum#hourId#pořadí", () => {
        const result = normalizeTimetable(withChanges);
        const monday = result.days.find((d) => d.date === "2026-10-19")!;
        const firstLesson = monday.lessons.find((l) => l.hourId === 3)!;
        expect(firstLesson.key).toBe("2026-10-19#3#0");
    });

    it("indexuje všechny hodiny v lessonsByKey", () => {
        const result = normalizeTimetable(withChanges);
        const totalLessons = result.days.reduce(
            (sum, d) => sum + d.lessons.length,
            0,
        );
        expect(result.lessonsByKey.size).toBe(totalLessons);
    });

    it("nezkrátí SubjectId začínající mezerou", () => {
        const result = normalizeTimetable(withChanges);
        const tuesday = result.days.find((d) => d.date === "2026-10-20")!;
        const englishLesson = tuesday.lessons.find((l) => l.hourId === 4)!;
        expect(englishLesson.atom.SubjectId).toBe(" 4");
    });

    it("zachová null SubjectId u zrušené hodiny", () => {
        const result = normalizeTimetable(withChanges);
        const monday = result.days.find((d) => d.date === "2026-10-19")!;
        const canceledLesson = monday.lessons.find((l) => l.hourId === 8)!;
        expect(canceledLesson.atom.SubjectId).toBeNull();
        expect(canceledLesson.atom.Change?.ChangeType).toBe("Canceled");
    });
});
