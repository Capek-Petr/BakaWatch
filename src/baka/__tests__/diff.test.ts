import type { BakaTimetable } from "../bakalari-types";
import { diffTimetable, resolveDisplaySubjectId } from "../diff";
import weekWithChanges from "../fixtures/week-with-changes.json";
import { normalizeTimetable } from "../timetable";

const withChanges = weekWithChanges as unknown as BakaTimetable;

describe("diffTimetable", () => {
    it("nevrátí žádné události při porovnání verze se sebou samou", () => {
        const current = normalizeTimetable(withChanges);
        const events = diffTimetable(current, current, "2026-10-19");
        expect(events).toHaveLength(0);
    });

    it("při první stažení (previous === null) nahlásí všechny existující Change jako lesson-changed", () => {
        // Bez předchozí verze nemá diff co porovnávat, takže každá hodina, která
        // už má Change (RoomChanged/Substitution/Canceled/Added), se objeví jako
        // nová událost. To je záměrné chování, ne chyba – volající strana (hlavní
        // tok kontroly) má na starosti, aby se oznámení neposílala po úplně prvním
        // stažení rozvrhu, pouze se tato verze uloží jako základ pro příští diff.
        const current = normalizeTimetable(withChanges);
        const events = diffTimetable(null, current, "2026-10-19");
        const changedCount = withChanges.Days.flatMap((d) => d.Atoms).filter(
            (a) => a.Change !== null,
        ).length;
        expect(events).toHaveLength(changedCount);
        expect(events.every((e) => e.type === "lesson-changed")).toBe(true);
    });

    it('ignoruje dny před "today"', () => {
        const current = normalizeTimetable(withChanges);
        // Vytvoříme "předchozí" verzi bez Change na pondělní hodině 3 (RoomChanged zmizí).
        const previousRaw: BakaTimetable = JSON.parse(
            JSON.stringify(withChanges),
        );
        const mondayPrev = previousRaw.Days.find((d) =>
            d.Date.startsWith("2026-10-19"),
        )!;
        mondayPrev.Atoms.find((a) => a.HourId === 3)!.Change = null;
        const previous = normalizeTimetable(previousRaw);

        // "today" je až úterý 2026-10-20, takže pondělní změna se nemá objevit.
        const events = diffTimetable(previous, current, "2026-10-20");
        expect(
            events.find(
                (e) => e.type === "lesson-changed" && e.date === "2026-10-19",
            ),
        ).toBeUndefined();
    });

    it("detekuje novou změnu (lesson-changed) na hodině, která dřív žádnou neměla", () => {
        const previousRaw: BakaTimetable = JSON.parse(
            JSON.stringify(withChanges),
        );
        const mondayPrev = previousRaw.Days.find((d) =>
            d.Date.startsWith("2026-10-19"),
        )!;
        mondayPrev.Atoms.find((a) => a.HourId === 3)!.Change = null;
        const previous = normalizeTimetable(previousRaw);
        const current = normalizeTimetable(withChanges);

        const events = diffTimetable(previous, current, "2026-10-19");
        const changed = events.find(
            (e) => e.type === "lesson-changed" && e.hourId === 3,
        );
        expect(changed).toBeDefined();
        expect(changed?.type).toBe("lesson-changed");
    });

    it("detekuje lesson-restored, když změna zmizí", () => {
        const current = normalizeTimetable(withChanges);
        // "Nová" verze bez Change na hodině, co ho v previous měla.
        const currentRaw: BakaTimetable = JSON.parse(
            JSON.stringify(withChanges),
        );
        const mondayCurrent = currentRaw.Days.find((d) =>
            d.Date.startsWith("2026-10-19"),
        )!;
        mondayCurrent.Atoms.find((a) => a.HourId === 3)!.Change = null;
        const restoredCurrent = normalizeTimetable(currentRaw);

        const events = diffTimetable(current, restoredCurrent, "2026-10-19");
        const restored = events.find(
            (e) => e.type === "lesson-restored" && e.hourId === 3,
        );
        expect(restored).toBeDefined();
    });

    it("detekuje day-changed, když se změní DayType celého dne", () => {
        const current = normalizeTimetable(withChanges);
        const currentRaw: BakaTimetable = JSON.parse(
            JSON.stringify(withChanges),
        );
        const friday = currentRaw.Days.find((d) =>
            d.Date.startsWith("2026-10-23"),
        )!;
        friday.DayType = "DirectorDay";
        friday.Atoms = [];
        const newCurrent = normalizeTimetable(currentRaw);

        const events = diffTimetable(current, newCurrent, "2026-10-19");
        const dayChanged = events.find(
            (e) => e.type === "day-changed" && e.date === "2026-10-23",
        );
        expect(dayChanged).toBeDefined();
        if (dayChanged?.type === "day-changed") {
            expect(dayChanged.previousDayType).toBe("WorkDay");
            expect(dayChanged.currentDayType).toBe("DirectorDay");
        }
    });

    it("neduplikuje událost, pokud se Change nezměnil mezi verzemi", () => {
        const current = normalizeTimetable(withChanges);
        const events = diffTimetable(current, current, "2026-10-19");
        expect(events.filter((e) => e.type === "lesson-changed")).toHaveLength(
            0,
        );
    });
});

describe("resolveDisplaySubjectId", () => {
    it("vrátí SubjectId beze změny, pokud není null", () => {
        const current = normalizeTimetable(withChanges);
        const monday = current.days.find((d) => d.date === "2026-10-19")!;
        const lesson = monday.lessons.find((l) => l.hourId === 3)!;
        expect(resolveDisplaySubjectId(lesson.atom, undefined)).toBe("21");
    });

    it("u zrušené hodiny vezme SubjectId z previous", () => {
        const current = normalizeTimetable(withChanges);
        const monday = current.days.find((d) => d.date === "2026-10-19")!;
        const canceled = monday.lessons.find((l) => l.hourId === 8)!;
        expect(canceled.atom.SubjectId).toBeNull();

        const previousAtomRaw: BakaTimetable = JSON.parse(
            JSON.stringify(withChanges),
        );
        const mondayPrev = previousAtomRaw.Days.find((d) =>
            d.Date.startsWith("2026-10-19"),
        )!;
        const previousAtom = mondayPrev.Atoms.find((a) => a.HourId === 8)!;
        previousAtom.SubjectId = "17";
        previousAtom.Change = null;

        expect(resolveDisplaySubjectId(canceled.atom, previousAtom)).toBe("17");
    });

    it("vrátí null, pokud je hodina zrušená a previous neexistuje", () => {
        const current = normalizeTimetable(withChanges);
        const monday = current.days.find((d) => d.date === "2026-10-19")!;
        const canceled = monday.lessons.find((l) => l.hourId === 8)!;
        expect(resolveDisplaySubjectId(canceled.atom, undefined)).toBeNull();
    });
});
