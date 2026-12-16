import type { BakaTimetable } from "@/baka/bakalari-types";
import { buildWeekView } from "@/baka/weekView";
import { loadWeek } from "@/storage/timetableCache";
import weekHoliday from "../../baka/fixtures/week-holiday.json";
import weekWithChanges from "../../baka/fixtures/week-with-changes.json";
import { loadDisplayWeek } from "../displayWeek";

jest.mock("@/storage/timetableCache", () => ({
    loadWeek: jest.fn(),
}));

const changes = weekWithChanges as unknown as BakaTimetable; // týden 19. 10.
const holiday = weekHoliday as unknown as BakaTimetable; // týden 26. 10.
const THIS_WEEK = "2026-10-19";
const NEXT_WEEK = "2026-10-26";

function stored(weeks: Record<string, BakaTimetable>) {
    (loadWeek as jest.Mock).mockImplementation(async (_id: string, weekDate: string) =>
        weeks[weekDate] ?? null,
    );
}

beforeEach(() => {
    jest.resetAllMocks();
});

describe("loadDisplayWeek", () => {
    it("ve všední den vrátí tento týden", async () => {
        stored({ [THIS_WEEK]: changes, [NEXT_WEEK]: holiday });
        const result = await loadDisplayWeek("acc1", "2026-10-21");
        expect(result).toEqual({ weekDate: THIS_WEEK, week: buildWeekView(changes) });
        expect(loadWeek).toHaveBeenCalledWith("acc1", THIS_WEEK);
    });

    it("v pátek ještě tento týden", async () => {
        stored({ [THIS_WEEK]: changes, [NEXT_WEEK]: holiday });
        expect((await loadDisplayWeek("acc1", "2026-10-23"))?.weekDate).toBe(THIS_WEEK);
    });

    it.each([["2026-10-24"], ["2026-10-25"]])(
        "o víkendu (%p) vrátí příští týden, když je v cache",
        async (today) => {
            stored({ [THIS_WEEK]: changes, [NEXT_WEEK]: holiday });
            const result = await loadDisplayWeek("acc1", today);
            expect(result).toEqual({ weekDate: NEXT_WEEK, week: buildWeekView(holiday) });
        },
    );

    it("o víkendu bez příštího týdne vrátí tento", async () => {
        stored({ [THIS_WEEK]: changes });
        expect((await loadDisplayWeek("acc1", "2026-10-24"))?.weekDate).toBe(THIS_WEEK);
    });

    it("když tento týden v cache není, vrátí příští", async () => {
        stored({ [NEXT_WEEK]: holiday });
        expect((await loadDisplayWeek("acc1", "2026-10-21"))?.weekDate).toBe(NEXT_WEEK);
    });

    it("bez dat vrátí null", async () => {
        stored({});
        await expect(loadDisplayWeek("acc1", "2026-10-21")).resolves.toBeNull();
    });

    it("používá id účtu a jen týdny tento/příští", async () => {
        stored({});
        await loadDisplayWeek("acc7", "2026-10-21");
        for (const [accountId, weekDate] of (loadWeek as jest.Mock).mock.calls) {
            expect(accountId).toBe("acc7");
            expect([THIS_WEEK, NEXT_WEEK]).toContain(weekDate);
        }
    });
});
