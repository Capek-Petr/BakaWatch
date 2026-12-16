/**
 * Texty pro obrazovku rozvrhu.
 *
 * Pracuje jen s řetězcem data, ne s Date, aby se datum v jiném časovém
 * pásmu neposunulo o den.
 *
 * dayTabLabel: popisek záložky dne, např. "Po 5. 10." (den v týdnu bere
 * z dayOfWeek od Bakalářů).
 * nonSchoolDayText: text pro den bez výuky (prázdniny, svátek, ředitelské
 * volno, víkend), případně s popisem dne; pro školní den null.
 */

import { DayType } from "@/baka/bakalari-types";
import type { DayView } from "@/baka/weekView";

export function dayTabLabel(date: string, dayOfWeek: number): string {
    let names = ["Po", "Út", "St", "Čt", "Pá", "So", "Ne"];
    let namedDay: string =
        dayOfWeek > 0 && dayOfWeek <= names.length ? names[dayOfWeek-1] : "?";
    let [_, month, day] = date.split("-");
    if (day.startsWith("0")) day = day[1];
    if (month.startsWith("0")) month = month[1];

    return `${namedDay} ${day}. ${month}.`;
}

export function nonSchoolDayText(
    day: Pick<DayView, "isSchoolDay" | "dayType" | "description">,
): string | null {
    function convertTypeToText(dayType: DayType): string {
        switch (dayType) {
            case "Holiday":
                return "Prázdniny";
            case "Celebration":
                return "Státní svátek";
            case "DirectorDay":
                return "Ředitelské volno";
            case "Weekend":
                return "Víkend";
            default:
                return "Volno";
        }
    }

    if (day.isSchoolDay) return null;

    const dayDescriptionExists =
        day.description.trim() !== "" &&
        day.description.toLowerCase().trim() !==
            convertTypeToText(day.dayType).toLowerCase();

    if (dayDescriptionExists)
        return `${convertTypeToText(day.dayType)}: ${day.description.trim()}`;
    return convertTypeToText(day.dayType);
}
