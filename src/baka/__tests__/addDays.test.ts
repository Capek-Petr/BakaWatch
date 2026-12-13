import { addDays } from "../dates";

/**
 * Co má addDays(date, days) splnit:
 *
 * - date je přesně "YYYY-MM-DD" (jako u mondayOf), days je celé číslo
 *   (kladné, záporné i nula).
 * - Vrací "YYYY-MM-DD" posunuté o `days` dní.
 * - Počítá v UTC, takže letní čas ani časová zóna výsledek neovlivní.
 * - Neplatný vstup (špatný formát, neexistující datum, neceločíselné days)
 *   vyhodí chybu.
 *
 * Spouštěj i v jiných zónách, například:
 *   TZ=America/Los_Angeles npx jest addDays
 *   TZ=Pacific/Auckland npx jest addDays
 */
describe("addDays", () => {
    it("0 dní vrátí stejné datum", () => {
        expect(addDays("2026-10-19", 0)).toBe("2026-10-19");
    });

    it("týden dopředu a dozadu", () => {
        expect(addDays("2026-10-19", 7)).toBe("2026-10-26");
        expect(addDays("2026-10-19", -7)).toBe("2026-10-12");
    });

    it("přechod měsíce", () => {
        expect(addDays("2026-10-30", 3)).toBe("2026-11-02");
        expect(addDays("2026-11-02", -3)).toBe("2026-10-30");
    });

    it("přechod roku", () => {
        expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
        expect(addDays("2027-01-02", -3)).toBe("2026-12-30");
    });

    it("přestupný rok", () => {
        expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
        expect(addDays("2028-02-28", 2)).toBe("2028-03-01");
        expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
    });

    it("přechody letního času neposunou výsledek o den", () => {
        // 2026-03-29 jaro (začíná letní čas), 2026-10-25 podzim (končí).
        expect(addDays("2026-03-28", 2)).toBe("2026-03-30");
        expect(addDays("2026-03-30", -2)).toBe("2026-03-28");
        expect(addDays("2026-10-24", 2)).toBe("2026-10-26");
        expect(addDays("2026-10-26", -2)).toBe("2026-10-24");
    });

    it("velký posun (rok dopředu)", () => {
        expect(addDays("2026-10-19", 365)).toBe("2027-10-19");
    });

    it("neplatný formát data vyhodí chybu", () => {
        expect(() => addDays("abc", 1)).toThrow();
        expect(() => addDays("2026-1-5", 1)).toThrow();
        expect(() => addDays("2026-10-19T00:00:00+02:00", 1)).toThrow();
    });

    it("neexistující datum vyhodí chybu", () => {
        expect(() => addDays("2026-02-30", 1)).toThrow();
        expect(() => addDays("2026-13-01", 1)).toThrow();
    });

    it("neceločíselný počet dní vyhodí chybu", () => {
        expect(() => addDays("2026-10-19", 1.5)).toThrow();
        expect(() => addDays("2026-10-19", NaN)).toThrow();
    });
});
