import type { BakaTimetable } from "../bakalari-types";
import { diffTimetable } from "../diff";
import { buildNotices, buildSubjectLookup, describeEvent } from "../eventText";
import weekWithChanges from "../fixtures/week-with-changes.json";
import { normalizeTimetable } from "../timetable";

const withChanges = weekWithChanges as unknown as BakaTimetable;
const lookup = buildSubjectLookup(withChanges.Subjects);

function makeEvents(count: number) {
    const current = normalizeTimetable(withChanges);
    const previousRaw: BakaTimetable = JSON.parse(JSON.stringify(withChanges));

    // Vymaže prvních `count` Change na pondělí, aby jejich objevení v "current"
    // vygenerovalo přesně `count` lesson-changed událostí.
    const mondayPrev = previousRaw.Days.find((d) =>
        d.Date.startsWith("2026-10-19"),
    )!;
    const atomsWithChange = mondayPrev.Atoms.filter(
        (a) => a.Change !== null,
    ).slice(0, count);
    for (const atom of atomsWithChange) {
        atom.Change = null;
    }

    const previous = normalizeTimetable(previousRaw);
    return diffTimetable(previous, current, "2026-10-19");
}

describe("buildSubjectLookup", () => {
    it("vrátí zkratku předmětu podle Id", () => {
        expect(lookup("10")).toBe("MAT");
    });

    it("vrátí undefined pro neznámé Id", () => {
        expect(lookup("neexistuje")).toBeUndefined();
    });

    it("vrátí undefined pro null", () => {
        expect(lookup(null)).toBeUndefined();
    });
});

describe("describeEvent", () => {
    it("zahrne zkratku předmětu a popis změny pro lesson-changed", () => {
        const current = normalizeTimetable(withChanges);
        const monday = current.days.find((d) => d.date === "2026-10-19")!;
        const lesson = monday.lessons.find((l) => l.hourId === 3)!;

        const text = describeEvent(
            {
                type: "lesson-changed",
                key: lesson.key,
                date: lesson.date,
                hourId: lesson.hourId,
                current: lesson.atom,
                previous: undefined,
            },
            lookup,
        );

        expect(text).toContain("VAP");
        expect(text).toContain("Změna místnosti");
    });

    it("u zrušené hodiny použije předmět z previous atomu", () => {
        const current = normalizeTimetable(withChanges);
        const monday = current.days.find((d) => d.date === "2026-10-19")!;
        const canceled = monday.lessons.find((l) => l.hourId === 8)!;

        const previousAtomRaw: BakaTimetable = JSON.parse(
            JSON.stringify(withChanges),
        );
        const mondayPrev = previousAtomRaw.Days.find((d) =>
            d.Date.startsWith("2026-10-19"),
        )!;
        const previousAtom = mondayPrev.Atoms.find((a) => a.HourId === 8)!;
        previousAtom.SubjectId = "17";
        previousAtom.Change = null;

        const text = describeEvent(
            {
                type: "lesson-changed",
                key: canceled.key,
                date: canceled.date,
                hourId: canceled.hourId,
                current: canceled.atom,
                previous: previousAtom,
            },
            lookup,
        );

        expect(text).toContain("TEV");
    });
});

describe("buildNotices", () => {
    it("vrátí prázdné pole, pokud nejsou žádné události", () => {
        expect(buildNotices([], lookup)).toEqual([]);
    });

    it("vytvoří samostatné oznámení pro 1 až 3 události", () => {
        const events = makeEvents(2);
        expect(events.length).toBeGreaterThanOrEqual(1);
        expect(events.length).toBeLessThan(4);

        const notices = buildNotices(events, lookup);
        expect(notices).toHaveLength(events.length);
    });

    it("sloučí 4 a více událostí do jednoho souhrnného oznámení", () => {
        const events = makeEvents(4);
        expect(events.length).toBeGreaterThanOrEqual(4);

        const notices = buildNotices(events, lookup);
        expect(notices).toHaveLength(1);
        expect(notices[0].title).toContain(String(events.length));
        // Souhrnné oznámení obsahuje popis každé jednotlivé události na vlastním řádku.
        expect(notices[0].body.split("\n")).toHaveLength(events.length);
    });
});
