import type { BakaAtom } from "./bakalari-types";
import type { LessonKey, NormalizedTimetable } from "./timetable";

/**
 * Porovnává dvě normalizované verze rozvrhu (dříve stažená vs. nově stažená)
 * a generuje seznam událostí, ze kterých eventText.ts skládá oznámení.
 *
 * Diff pracuje jen na dnech "today" a pozdějších — dny v minulosti Bakaláři
 * sice ve svých datech vrací, ale uživatele jejich změny nezajímají a diff by
 * jen zbytečně hlásil historické úpravy, které se mezitím mohly nastřádat.
 *
 * DŮLEŽITÉ pro hlavní tok kontroly (viz handoff, bod 5): pokud previous === null
 * (úplně první stažení pro daný účet), diffTimetable nahlásí jako lesson-changed
 * úplně každou hodinu, která už nějaký Change má — to může být klidně 10+ událostí
 * i když se objektivně "nic nezměnilo", jen jsme to ještě neviděli. Je na volající
 * straně, aby po prvním stažení žádná oznámení neposílala a jen si novou verzi
 * uložila jako výchozí bod pro přští porovnání.
 */

export type DiffEventType =
    | "lesson-changed"
    | "lesson-restored"
    | "day-changed";

export interface LessonChangedEvent {
    type: "lesson-changed";
    key: LessonKey;
    date: string;
    hourId: number;
    /** Atom z nové verze (ten, co se zobrazí). */
    current: BakaAtom;
    /** Atom z předchozí verze, pokud existoval (undefined u nově přidané hodiny mimo rozvrh). */
    previous: BakaAtom | undefined;
}

export interface LessonRestoredEvent {
    type: "lesson-restored";
    key: LessonKey;
    date: string;
    hourId: number;
    /** Atom bez Change, na který se hodina vrátila. */
    current: BakaAtom;
    /** Atom se Change z předchozí verze, který teď zmizel. */
    previous: BakaAtom;
}

export interface DayChangedEvent {
    type: "day-changed";
    date: string;
    /** Např. DayType se změnil z WorkDay na DirectorDay (vyhlášené ředitelské volno) a naopak. */
    previousDayType: string;
    currentDayType: string;
}

export type DiffEvent =
    | LessonChangedEvent
    | LessonRestoredEvent
    | DayChangedEvent;

/**
 * Předmět zrušené hodiny chybí v nových datech (SubjectId/TeacherId/RoomId
 * jsou null) – viz zjištění z reálných dat v handoffu. Pro zobrazení a pro
 * text oznámení proto u zrušené hodiny subjekt bereme z předchozí verze.
 */
export function resolveDisplaySubjectId(
    current: BakaAtom,
    previous: BakaAtom | undefined,
): string | null {
    if (current.SubjectId !== null) return current.SubjectId;
    if (current.Change?.ChangeType === "Canceled" && previous) {
        return previous.SubjectId;
    }
    return current.SubjectId;
}

function hasEqualChange(a: BakaAtom["Change"], b: BakaAtom["Change"]): boolean {
    if (a === null && b === null) return true;
    if (a === null || b === null) return false;
    return (
        a.ChangeType === b.ChangeType &&
        a.Description === b.Description &&
        a.Hours === b.Hours &&
        a.Time === b.Time
    );
}

/**
 * Porovná dvě verze rozvrhu a vrátí seznam diff událostí.
 *
 * @param previous Naposledy uložená normalizovaná verze (může být null, pokud ještě žádná nebyla).
 * @param current Nově stažená normalizovaná verze.
 * @param today Datum "dnes" ve formátu YYYY-MM-DD — dny před tímto datem se ignorují.
 */
export function diffTimetable(
    previous: NormalizedTimetable | null,
    current: NormalizedTimetable,
    today: string,
): DiffEvent[] {
    const events: DiffEvent[] = [];

    const isRelevantDate = (date: string): boolean => date >= today;

    // 1) Změny/zrušení na úrovni jednotlivých hodin.
    for (const day of current.days) {
        if (!isRelevantDate(day.date)) continue;

        for (const lesson of day.lessons) {
            const previousLesson = previous?.lessonsByKey.get(lesson.key);
            const previousAtom = previousLesson?.atom;

            const currentChange = lesson.atom.Change;
            const previousChange = previousAtom?.Change ?? null;

            if (hasEqualChange(currentChange, previousChange)) continue;

            if (currentChange !== null) {
                // Nová nebo odlišná změna (vznikla, nebo se typ/popis změnil).
                events.push({
                    type: "lesson-changed",
                    key: lesson.key,
                    date: lesson.date,
                    hourId: lesson.hourId,
                    current: lesson.atom,
                    previous: previousAtom,
                });
            } else if (previousChange !== null && previousAtom) {
                // Dřív byla hodina změněná/zrušená, teď je zpátky v normálu.
                events.push({
                    type: "lesson-restored",
                    key: lesson.key,
                    date: lesson.date,
                    hourId: lesson.hourId,
                    current: lesson.atom,
                    previous: previousAtom,
                });
            }
        }
    }

    // 2) Změny typu celého dne (např. nově vyhlášené ředitelské volno).
    if (previous) {
        const previousDayByDate = new Map(
            previous.days.map((d) => [d.date, d]),
        );

        for (const day of current.days) {
            if (!isRelevantDate(day.date)) continue;

            const previousDay = previousDayByDate.get(day.date);
            if (previousDay && previousDay.dayType !== day.dayType) {
                events.push({
                    type: "day-changed",
                    date: day.date,
                    previousDayType: previousDay.dayType,
                    currentDayType: day.dayType,
                });
            }
        }
    }

    return events;
}
