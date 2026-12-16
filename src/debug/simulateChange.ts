/**
 * Zadání: src/debug/simulateChange.ts (DOČASNÉ, jen pro ruční test oznámení)
 *
 * Cíl: upravit uložený týden v cache tak, aby příští kontrola (checkAccount)
 * našla rozdíl proti skutečným datům a poslala oznámení.
 *
 *   export function simulateChange(
 *       week: BakaTimetable,
 *       today: string,              // místní datum "YYYY-MM-DD"
 *   ): { week: BakaTimetable; description: string } | null
 *
 * 1. Vstup NEMĚNÍ, vrací upravenou kopii.
 * 2. Pracuje jen se dny, jejichž datum (část Day.Date před "T") je >= today.
 *    Diff starší dny ignoruje.
 * 3. Přednost má hodina: v nejdřívějším takovém dni, který má atom
 *    s Change === null a SubjectId !== null, vezme PRVNÍ takový atom (pořadí
 *    v Atoms) a nastaví mu falešnou změnu. Ostatní pole atomu se nemění.
 *    Falešná změna: ChangeType "Canceled", Description "BakaWatch test",
 *    Day = datum dne, Start/Duration z atomu, musí projít isBakaChange.
 *    Skutečná data pak změnu nemají, takže diff ohlásí "lesson-restored".
 * 4. Když takový atom v žádném relevantním dni není, změní DayType
 *    nejdřívějšího relevantního dne: "WorkDay" → "Holiday", jinak → "WorkDay".
 *    Diff pak ohlásí "day-changed".
 * 5. Když žádný relevantní den není, vrátí null.
 * 6. Upravený týden musí dál projít isBakaTimetable (jinak by ho loadWeek
 *    zahodil). description je krátký popis pro uživatele a obsahuje datum.
 *
 *   export async function simulateChangeInCache(
 *       accountId: string,
 *       today: string,
 *   ): Promise<string | null>
 *
 * 7. Zkouší týdny mondayOf(today) a pak addDays(mondayOf(today), 7). Minulý
 *    týden ne. Pro každý: loadWeek. Když vrátí null, nebo simulateChange
 *    vrátí null, pokračuje dalším týdnem.
 * 8. První úspěšnou úpravu uloží (saveWeek(accountId, weekDate, upravený))
 *    a vrátí description. Uloží nejvýš jeden týden.
 * 9. Když nic upravit nejde, vrátí null a nic neukládá.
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
