/**
 * DOČASNÉ: simulace změny rozvrhu pro ruční test oznámení.
 *
 * Upraví uložený týden v cache tak, aby příští kontrola našla rozdíl proti
 * skutečným datům a poslala oznámení.
 *
 * simulateChange (vstup nemění, vrací kopii; jen dny od today dál):
 * - první hodině bez změny v nejdřívějším vhodném dni dá falešnou změnu
 *   "Canceled" s popisem "BakaWatch test" → diff ohlásí "lesson-restored"
 * - když taková hodina není, přepne DayType dne (WorkDay ↔ Holiday)
 *   → diff ohlásí "day-changed"
 * - když není žádný vhodný den, vrátí null
 *
 * simulateChangeInCache zkusí tento a pak příští týden, uloží nejvýš jeden
 * upravený týden a vrátí popis změny (nebo null).
 */

import {
    BakaChange,
    BakaTimetable,
    isBakaTimetable,
} from "@/baka/bakalari-types";
import { addDays, mondayOf } from "@/baka/dates";
import { loadWeek, saveWeek } from "@/storage/timetableCache";

function dateOf(isoDate: string): string {
    return isoDate.slice(0, 10);
}

export function simulateChange(
    week: BakaTimetable,
    today: string, // místní datum "YYYY-MM-DD"
): { week: BakaTimetable; description: string } | null {
    const relevantDays = week.Days.map((day, index) => ({
        day,
        index,
        date: dateOf(day.Date),
    }))
        .filter(({ date }) => date >= today)
        .sort((a, b) => a.date.localeCompare(b.date));

    if (relevantDays.length === 0) return null;

    for (const { day, index: dayIndex, date } of relevantDays) {
        const atomIndex = day.Atoms.findIndex(
            (atom) => atom.Change === null && atom.SubjectId !== null,
        );
        if (atomIndex === -1) continue;

        const atom = day.Atoms[atomIndex];
        const change: BakaChange = {
            ChangeSubject: null,
            Day: day.Date,
            Hours: "",
            ChangeType: "Canceled",
            ChangeDisplayType: null,
            Description: "BakaWatch test",
            Time: "",
            TypeAbbrev: null,
            TypeName: null,
            AtomType: "Hour",
            ChangeLessonInfo: null,
            BeginTime: null,
            EndTime: null,
            Start: atom.Start,
            Duration: atom.Duration,
        };
        const atoms = [...day.Atoms];
        atoms[atomIndex] = { ...atom, Change: change };
        const days = [...week.Days];
        days[dayIndex] = { ...day, Atoms: atoms };
        const output = { ...week, Days: days };

        if (!isBakaTimetable(output)) return null;
        return {
            week: output,
            description: `Simulovaná změna hodiny (${date})`,
        };
    }

    const { day, index: dayIndex, date } = relevantDays[0];
    const days = [...week.Days];
    days[dayIndex] = {
        ...day,
        DayType: day.DayType === "WorkDay" ? "Holiday" : "WorkDay",
    };
    const output = { ...week, Days: days };

    if (!isBakaTimetable(output)) return null;
    return {
        week: output,
        description: `Simulovaná změna dne (${date})`,
    };
}

export async function simulateChangeInCache(
    accountId: string,
    today: string,
): Promise<string | null> {
    const thisWeek = mondayOf(today);
    const weeks = [thisWeek, addDays(thisWeek, 7)];

    for (const weekDate of weeks) {
        const cached = await loadWeek(accountId, weekDate);
        if (cached === null) continue;

        const result = simulateChange(cached, today);
        if (result === null) continue;

        await saveWeek(accountId, weekDate, result.week);
        return result.description;
    }

    return null;
}
