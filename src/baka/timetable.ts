import type { BakaAtom, BakaDay, BakaTimetable } from "./bakalari-types";

/**
 * Klíč jedné vyučovací hodiny v normalizovaném rozvrhu.
 * Formát: "YYYY-MM-DD#hourId#pořadí", např. "2026-10-19#8#0".
 *
 * Datum bereme z BakaDay.Date (ne z Change.Day, který chybí u nezměněných hodin).
 * Pořadí (0, 1, 2, ...) řeší případ, kdy pro stejný den a stejnou vyučovací
 * hodinu existuje víc atomů zároveň — reálně se to stává u překrývajících se
 * hodin 6a/6b, kde ale HourId je rozdílné (8 vs. 9), takže ke kolizi nedojde;
 * pořadí je tu jako obecná pojistka pro budoucí data, kde by kolize nastat mohla.
 */
export type LessonKey = string;

export interface NormalizedLesson {
    key: LessonKey;
    /** Datum dne ve formátu YYYY-MM-DD, beze změny časové zóny (bereme jen datovou část). */
    date: string;
    hourId: number;
    order: number;
    atom: BakaAtom;
}

export interface NormalizedDay {
    date: string;
    dayOfWeek: number;
    dayType: string;
    dayDescription: string;
    /** Hodiny seřazené podle Start (začátek v minutách od půlnoci). */
    lessons: NormalizedLesson[];
}

export interface NormalizedTimetable {
    /** Dny seřazené podle data vzestupně. */
    days: NormalizedDay[];
    /** Rychlý přístup k jednotlivým hodinám podle klíče. */
    lessonsByKey: Map<LessonKey, NormalizedLesson>;
}

/**
 * Vytáhne datovou část z Bakalářského ISO data s offsetem
 * (např. "2026-10-19T00:00:00+02:00" -> "2026-10-19").
 *
 * Bereme čistě textovou část před "T" — nepoužíváme Date objekt, protože by
 * procházel přes místní časovou zónu zařízení a mohl by datum posunout o den.
 */
function dateOnly(isoDate: string): string {
    const tIndex = isoDate.indexOf("T");
    return tIndex === -1 ? isoDate : isoDate.slice(0, tIndex);
}

function buildLessonKey(
    date: string,
    hourId: number,
    order: number,
): LessonKey {
    return `${date}#${hourId}#${order}`;
}

function normalizeDay(day: BakaDay): NormalizedDay {
    const date = dateOnly(day.Date);

    // Pořadí v rámci (datum, hourId) páru – ve skutečných datech vždy 0,
    // protože Bakaláři nikdy nevrací dva atomy se stejným HourId ve stejném dni.
    const orderByHourId = new Map<number, number>();

    const lessons: NormalizedLesson[] = day.Atoms.map((atom) => {
        const order = orderByHourId.get(atom.HourId) ?? 0;
        orderByHourId.set(atom.HourId, order + 1);

        return {
            key: buildLessonKey(date, atom.HourId, order),
            date,
            hourId: atom.HourId,
            order,
            atom,
        };
    });

    lessons.sort((a, b) => a.atom.Start - b.atom.Start);

    return {
        date,
        dayOfWeek: day.DayOfWeek,
        dayType: day.DayType,
        dayDescription: day.DayDescription,
        lessons,
    };
}

/**
 * Převede syrovou odpověď Bakalářského API na normalizovanou strukturu
 * indexovanou klíčem hodiny, se kterou pak pracuje diffTimetable.
 */
export function normalizeTimetable(raw: BakaTimetable): NormalizedTimetable {
    const days = raw.Days.map(normalizeDay).sort((a, b) =>
        a.date.localeCompare(b.date),
    );

    const lessonsByKey = new Map<LessonKey, NormalizedLesson>();
    for (const day of days) {
        for (const lesson of day.lessons) {
            lessonsByKey.set(lesson.key, lesson);
        }
    }

    return { days, lessonsByKey };
}
