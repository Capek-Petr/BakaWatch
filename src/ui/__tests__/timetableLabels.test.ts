/**
 * Testy pro src/ui/timetableLabels.ts
 *
 * dayTabLabel(date "YYYY-MM-DD", dayOfWeek 1–7) → "Po 5. 10." (bez úvodních
 * nul, zkratky Po Út St Čt Pá So Ne, mimo rozsah "?"). Bez Date, jen řetězec,
 * aby se datum v jiném pásmu neposunulo.
 *
 * nonSchoolDayText(day): školní den → null; jinak nadpis podle dayType
 * (Holiday Prázdniny, Celebration Státní svátek, DirectorDay Ředitelské volno,
 * Weekend Víkend, jinak Volno). Ořezaný popis se připojí jako
 * "<nadpis>: <popis>", pokud není prázdný ani stejný jako nadpis (bez ohledu
 * na velikost písmen).
 */

import { dayTabLabel, nonSchoolDayText } from "../timetableLabels";

describe("dayTabLabel", () => {
    it.each([
        ["2026-10-05", 1, "Po 5. 10."],
        ["2026-10-06", 2, "Út 6. 10."],
        ["2026-10-07", 3, "St 7. 10."],
        ["2026-10-08", 4, "Čt 8. 10."],
        ["2026-10-09", 5, "Pá 9. 10."],
        ["2026-10-10", 6, "So 10. 10."],
        ["2026-10-11", 7, "Ne 11. 10."],
    ])("%s (den %i) → %s", (date, dow, expected) => {
        expect(dayTabLabel(date, dow)).toBe(expected);
    });

    it("bez úvodních nul v měsíci i dni", () => {
        expect(dayTabLabel("2026-03-02", 1)).toBe("Po 2. 3.");
    });

    it("dvouciferný den i měsíc", () => {
        expect(dayTabLabel("2026-12-31", 4)).toBe("Čt 31. 12.");
    });

    it("1. ledna se neposune na předchozí rok/den", () => {
        expect(dayTabLabel("2027-01-01", 5)).toBe("Pá 1. 1.");
    });

    it("zkratku bere z dayOfWeek, ne z data", () => {
        expect(dayTabLabel("2026-10-05", 3)).toBe("St 5. 10.");
    });

    it.each([0, 8, -1])("dayOfWeek %i mimo rozsah → ?", (dow) => {
        expect(dayTabLabel("2026-10-05", dow)).toBe("? 5. 10.");
    });
});

describe("nonSchoolDayText", () => {
    const day = (isSchoolDay: boolean, dayType: string, description = "") => ({
        isSchoolDay,
        dayType,
        description,
    });

    it("školní den → null", () => {
        expect(nonSchoolDayText(day(true, "WorkDay"))).toBeNull();
    });

    it("školní den → null i s popisem", () => {
        expect(nonSchoolDayText(day(true, "WorkDay", "Exkurze"))).toBeNull();
    });

    it.each([
        ["Holiday", "Prázdniny"],
        ["Celebration", "Státní svátek"],
        ["DirectorDay", "Ředitelské volno"],
        ["Weekend", "Víkend"],
        ["Něco nového", "Volno"],
        ["", "Volno"],
    ])("%s bez popisu → %s", (type, expected) => {
        expect(nonSchoolDayText(day(false, type))).toBe(expected);
    });

    it("popis se připojí za dvojtečku", () => {
        expect(
            nonSchoolDayText(day(false, "Celebration", "Den vzniku ČSR")),
        ).toBe("Státní svátek: Den vzniku ČSR");
    });

    it("popis stejný jako nadpis (jiná velikost písmen) se nezdvojí", () => {
        expect(
            nonSchoolDayText(day(false, "DirectorDay", "ředitelské volno")),
        ).toBe("Ředitelské volno");
    });

    it("okrajové mezery v popisu se ořežou", () => {
        expect(nonSchoolDayText(day(false, "Holiday", "  podzimní  "))).toBe(
            "Prázdniny: podzimní",
        );
        expect(nonSchoolDayText(day(false, "Holiday", "   "))).toBe(
            "Prázdniny",
        );
        expect(
            nonSchoolDayText(day(false, "Weekend", " VÍKEND ")),
        ).toBe("Víkend");
    });

    it("neznámý typ s popisem", () => {
        expect(nonSchoolDayText(day(false, "Other", "sportovní den"))).toBe(
            "Volno: sportovní den",
        );
    });
});
