import { addDays, mondayOf } from "@/baka/dates";
import { buildWeekView, WeekView } from "@/baka/weekView";
import { loadWeek } from "@/storage/timetableCache";

export interface DisplayWeek {
    weekDate: string; // pondělí "YYYY-MM-DD"
    week: WeekView;
}

export async function loadDisplayWeek(
    accountId: string,
    today: string, // místní datum "YYYY-MM-DD"
): Promise<DisplayWeek | null> {
    const week = await loadWeek(accountId, mondayOf(today));
    const nextWeek = await loadWeek(accountId, addDays(mondayOf(today), 7));

    if (
        week !== null &&
        week.Days.some((day) => day.Date.split("T")[0] >= today)
    )
        return {
            weekDate: mondayOf(today),
            week: buildWeekView(week),
        };
    if (nextWeek !== null)
        return {
            weekDate: mondayOf(addDays(mondayOf(today), 7)),
            week: buildWeekView(nextWeek),
        };
    if (week !== null)
        return { weekDate: mondayOf(today), week: buildWeekView(week) };
    return null;
}
