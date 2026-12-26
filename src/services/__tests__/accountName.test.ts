/**
 * Testy pro src/services/accountName.ts
 *
 * normalizeDisplayName: trim, sloučení mezer, prázdné → null, nejvýš 30
 * znaků (počítáno po znacích, ne UTF-16 jednotkách), bez mezery na konci.
 * accountDisplayName: neprázdné displayName, jinak username.
 */

import type { AccountMeta } from "@/storage/accountList";
import {
    accountDisplayName,
    MAX_DISPLAY_NAME_LENGTH,
    normalizeDisplayName,
} from "../accountName";

const base: AccountMeta = {
    id: "a1",
    username: "Capek76231",
    schoolName: "SPŠ",
    baseUrl: "https://skola.bakalari.cz",
};

describe("MAX_DISPLAY_NAME_LENGTH", () => {
    it("je 30", () => {
        expect(MAX_DISPLAY_NAME_LENGTH).toBe(30);
    });
});

describe("normalizeDisplayName", () => {
    it("běžné jméno nechá", () => {
        expect(normalizeDisplayName("Petr")).toBe("Petr");
    });

    it("zachová diakritiku a velikost písmen", () => {
        expect(normalizeDisplayName("Účet Školy ČŘ")).toBe("Účet Školy ČŘ");
    });

    it("ořízne mezery na okrajích", () => {
        expect(normalizeDisplayName("   Petr  ")).toBe("Petr");
    });

    it("sloučí mezery, tabulátory a nové řádky uvnitř", () => {
        expect(normalizeDisplayName("Petr   \t školní\n\núčet")).toBe(
            "Petr školní účet",
        );
    });

    it("prázdný text → null", () => {
        expect(normalizeDisplayName("")).toBeNull();
    });

    it("jen mezery → null", () => {
        expect(normalizeDisplayName("  \t\n ")).toBeNull();
    });

    it("přesně 30 znaků nechá", () => {
        const name = "a".repeat(30);
        expect(normalizeDisplayName(name)).toBe(name);
    });

    it("delší než 30 znaků zkrátí na 30", () => {
        expect(normalizeDisplayName("b".repeat(45))).toBe("b".repeat(30));
    });

    it("zkracuje až po ořezání okrajů", () => {
        expect(normalizeDisplayName("   " + "c".repeat(30) + "   ")).toBe(
            "c".repeat(30),
        );
    });

    it("zkracuje až po sloučení mezer", () => {
        // po sloučení 29 znaků, před sloučením 75. Kdo zkracuje před
        // sloučením mezer, dostane jen 6 písmen "a".
        const input = "a    ".repeat(15);
        expect(normalizeDisplayName(input)).toBe("a ".repeat(14) + "a");
    });

    it("po zkrácení nekončí mezerou", () => {
        // 29 znaků + mezera + další slovo → zkrácení skončí na mezeře
        const input = "d".repeat(29) + " slovo";
        expect(normalizeDisplayName(input)).toBe("d".repeat(29));
    });

    it("počítá znaky, ne UTF-16 jednotky (emoji se nerozdělí)", () => {
        const input = "😀".repeat(31);
        const result = normalizeDisplayName(input);
        expect(result).toBe("😀".repeat(30));
        expect(Array.from(result!)).toHaveLength(30);
    });

    it("emoji na hranici zůstane celé", () => {
        const input = "e".repeat(29) + "😀" + "f";
        expect(normalizeDisplayName(input)).toBe("e".repeat(29) + "😀");
    });
});

describe("accountDisplayName", () => {
    it("bez vlastního jména → username", () => {
        expect(accountDisplayName(base)).toBe("Capek76231");
    });

    it("s vlastním jménem → vlastní jméno", () => {
        expect(accountDisplayName({ ...base, displayName: "Petr" })).toBe("Petr");
    });

    it("prázdné vlastní jméno → username", () => {
        expect(accountDisplayName({ ...base, displayName: "" })).toBe(
            "Capek76231",
        );
    });

    it("vlastní jméno jen z mezer → username", () => {
        expect(accountDisplayName({ ...base, displayName: "   " })).toBe(
            "Capek76231",
        );
    });
});
