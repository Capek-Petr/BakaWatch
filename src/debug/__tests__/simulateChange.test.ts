import { BakaAtom, BakaTimetable, isBakaChange, isBakaTimetable } from "@/baka/bakalari-types";
import { diffTimetable } from "@/baka/diff";
import { buildNotices, buildSubjectLookup } from "@/baka/eventText";
import { normalizeTimetable } from "@/baka/timetable";
import { loadWeek, saveWeek } from "@/storage/timetableCache";
import weekHoliday from "../../baka/fixtures/week-holiday.json";
import weekWithChanges from "../../baka/fixtures/week-with-changes.json";
import { simulateChange, simulateChangeInCache } from "../simulateChange";

jest.mock("@/storage/timetableCache", () => ({
    loadWeek: jest.fn(),
    saveWeek: jest.fn(),
}));

const changes = weekWithChanges as unknown as BakaTimetable; // 19.–23. 10. 2026, WorkDay
const holiday = weekHoliday as unknown as BakaTimetable; // 26.–30. 10. 2026, volno

function clone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value));
}

function dateOf(isoDate: string): string {
    return isoDate.slice(0, 10);
}

/** Najde atomy, které se mezi dvěma verzemi liší. */
function changedAtoms(before: BakaTimetable, after: BakaTimetable) {
    const out: { date: string; index: number; before: BakaAtom; after: BakaAtom }[] = [];
    before.Days.forEach((day, d) => {
        day.Atoms.forEach((atom, i) => {
            const other = after.Days[d].Atoms[i];
            if (JSON.stringify(atom) !== JSON.stringify(other)) {
                out.push({ date: dateOf(day.Date), index: i, before: atom, after: other });
            }
        });
    });
    return out;
}

function changedDayTypes(before: BakaTimetable, after: BakaTimetable) {
    return before.Days.flatMap((day, d) =>
        day.DayType !== after.Days[d].DayType
            ? [{ date: dateOf(day.Date), from: day.DayType, to: after.Days[d].DayType }]
            : [],
    );
}

/** Spustí skutečný diff: v cache je upravená verze, ze serveru přijde originál. */
function diffAgainstServer(cached: BakaTimetable, server: BakaTimetable, today: string) {
    return diffTimetable(normalizeTimetable(cached), normalizeTimetable(server), today);
}

describe("simulateChange", () => {
    describe("úprava hodiny", () => {
        it("upraví právě jeden atom, první vhodný v nejdřívějším relevantním dni", () => {
            const result = simulateChange(changes, "2026-10-19");
            expect(result).not.toBeNull();
            const diff = changedAtoms(changes, result!.week);
            expect(diff).toHaveLength(1);
            expect(diff[0].date).toBe("2026-10-19");

            const firstCandidate = changes.Days[0].Atoms.findIndex(
                (a) => a.Change === null && a.SubjectId !== null,
            );
            expect(diff[0].index).toBe(firstCandidate);
            expect(changedDayTypes(changes, result!.week)).toEqual([]);
        });

        it("nastaví platnou falešnou změnu a ostatní pole atomu nechá", () => {
            const result = simulateChange(changes, "2026-10-19")!;
            const [{ before, after }] = changedAtoms(changes, result.week);
            expect(before.Change).toBeNull();
            expect(isBakaChange(after.Change)).toBe(true);
            expect(after.Change).toMatchObject({
                ChangeType: "Canceled",
                Description: "BakaWatch test",
                Start: before.Start,
                Duration: before.Duration,
            });
            expect(after.Change!.Day).toContain("2026-10-19");
            expect({ ...after, Change: null }).toEqual(before);
        });

        it("dny před today přeskočí", () => {
            const result = simulateChange(changes, "2026-10-21")!;
            const diff = changedAtoms(changes, result.week);
            expect(diff).toHaveLength(1);
            expect(diff[0].date).toBe("2026-10-21");
        });

        it("když nejdřívější den nemá vhodný atom, upraví hodinu v dalším dni (ne DayType)", () => {
            const week = clone(changes);
            week.Days[0].Atoms = [];
            const result = simulateChange(week, "2026-10-19")!;
            const diff = changedAtoms(week, result.week);
            expect(diff).toHaveLength(1);
            expect(diff[0].date).toBe("2026-10-20");
            expect(changedDayTypes(week, result.week)).toEqual([]);
        });

        it("diff proti skutečným datům ohlásí lesson-restored a vznikne oznámení", () => {
            const today = "2026-10-19";
            const result = simulateChange(changes, today)!;
            const events = diffAgainstServer(result.week, changes, today);
            expect(events).toHaveLength(1);
            expect(events[0].type).toBe("lesson-restored");
            const notices = buildNotices(events, buildSubjectLookup(changes.Subjects));
            expect(notices.length).toBeGreaterThan(0);
        });
    });

    describe("úprava typu dne", () => {
        it("bez vhodných hodin změní DayType nejdřívějšího relevantního dne (jinak → WorkDay)", () => {
            const result = simulateChange(holiday, "2026-10-26")!;
            expect(changedDayTypes(holiday, result.week)).toEqual([
                { date: "2026-10-26", from: "DirectorDay", to: "WorkDay" },
            ]);
            expect(changedAtoms(holiday, result.week)).toEqual([]);
        });

        it("dny před today přeskočí", () => {
            const result = simulateChange(holiday, "2026-10-29")!;
            expect(changedDayTypes(holiday, result.week)).toEqual([
                { date: "2026-10-29", from: "Holiday", to: "WorkDay" },
            ]);
        });

        it("WorkDay bez vhodných hodin → Holiday", () => {
            const week = clone(changes);
            for (const day of week.Days) day.Atoms = [];
            const result = simulateChange(week, "2026-10-20")!;
            expect(changedDayTypes(week, result.week)).toEqual([
                { date: "2026-10-20", from: "WorkDay", to: "Holiday" },
            ]);
        });

        it("atomy se změnou nebo bez předmětu nejsou vhodné", () => {
            const week = clone(changes);
            for (const day of week.Days) {
                for (const atom of day.Atoms) {
                    if (atom.Change === null) atom.SubjectId = null;
                }
            }
            const result = simulateChange(week, "2026-10-19")!;
            expect(changedAtoms(week, result.week)).toEqual([]);
            expect(changedDayTypes(week, result.week)).toHaveLength(1);
        });

        it("diff proti skutečným datům ohlásí day-changed a vznikne oznámení", () => {
            const today = "2026-10-26";
            const result = simulateChange(holiday, today)!;
            const events = diffAgainstServer(result.week, holiday, today);
            expect(events).toHaveLength(1);
            expect(events[0].type).toBe("day-changed");
            const notices = buildNotices(events, buildSubjectLookup(holiday.Subjects));
            expect(notices.length).toBeGreaterThan(0);
        });
    });

    describe("obecně", () => {
        it.each([
            ["týden se změnami", changes, "2026-10-19"],
            ["týden volna", holiday, "2026-10-26"],
        ])("%s: vstup nezmění", (_name, week, today) => {
            const before = JSON.stringify(week);
            simulateChange(week, today);
            expect(JSON.stringify(week)).toBe(before);
        });

        it.each([
            ["týden se změnami", changes, "2026-10-19"],
            ["týden volna", holiday, "2026-10-26"],
        ])("%s: výsledek projde isBakaTimetable a popis obsahuje datum", (_name, week, today) => {
            const result = simulateChange(week, today)!;
            expect(isBakaTimetable(result.week)).toBe(true);
            expect(result.description).toContain(today);
        });

        it.each([["2026-10-24"], ["2026-11-02"]])(
            "bez relevantního dne (today %p) vrátí null",
            (today) => {
                expect(simulateChange(changes, today)).toBeNull();
            },
        );
    });
});

describe("simulateChangeInCache", () => {
    const THIS_WEEK = "2026-10-19";
    const NEXT_WEEK = "2026-10-26";
    const PREV_WEEK = "2026-10-12";

    function stored(weeks: Record<string, BakaTimetable>) {
        (loadWeek as jest.Mock).mockImplementation(
            async (_accountId: string, weekDate: string) =>
                weeks[weekDate] ? clone(weeks[weekDate]) : null,
        );
    }

    beforeEach(() => {
        jest.resetAllMocks();
        (saveWeek as jest.Mock).mockResolvedValue(undefined);
    });

    it("upraví tento týden, uloží ho a vrátí popis", async () => {
        stored({ [THIS_WEEK]: changes, [NEXT_WEEK]: holiday });
        const description = await simulateChangeInCache("acc1", "2026-10-20");

        expect(description).toEqual(expect.stringContaining("2026-10-20"));
        expect(saveWeek).toHaveBeenCalledTimes(1);
        const [accountId, weekDate, saved] = (saveWeek as jest.Mock).mock.calls[0];
        expect(accountId).toBe("acc1");
        expect(weekDate).toBe(THIS_WEEK);
        expect(saved).toEqual(simulateChange(changes, "2026-10-20")!.week);
        expect(loadWeek).toHaveBeenCalledWith("acc1", THIS_WEEK);
    });

    it("o víkendu (tento týden už nemá relevantní den) upraví příští týden", async () => {
        stored({ [THIS_WEEK]: changes, [NEXT_WEEK]: holiday });
        const description = await simulateChangeInCache("acc1", "2026-10-24");

        expect(description).toEqual(expect.stringContaining("2026-10-26"));
        expect(saveWeek).toHaveBeenCalledTimes(1);
        expect((saveWeek as jest.Mock).mock.calls[0][1]).toBe(NEXT_WEEK);
    });

    it("když tento týden v cache není, upraví příští", async () => {
        stored({ [NEXT_WEEK]: holiday });
        await simulateChangeInCache("acc1", "2026-10-21");
        expect(saveWeek).toHaveBeenCalledTimes(1);
        expect((saveWeek as jest.Mock).mock.calls[0][1]).toBe(NEXT_WEEK);
    });

    it("bez dat v cache vrátí null a nic neuloží", async () => {
        stored({});
        await expect(simulateChangeInCache("acc1", "2026-10-21")).resolves.toBeNull();
        expect(saveWeek).not.toHaveBeenCalled();
    });

    it("minulý týden nečte ani neupravuje", async () => {
        stored({ [PREV_WEEK]: changes });
        await expect(simulateChangeInCache("acc1", "2026-10-21")).resolves.toBeNull();
        expect(loadWeek).not.toHaveBeenCalledWith("acc1", PREV_WEEK);
        expect(saveWeek).not.toHaveBeenCalled();
    });
});
