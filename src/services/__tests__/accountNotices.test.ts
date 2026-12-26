/**
 * Testy pro src/services/accountNotices.ts
 *
 * accountLabel: username, při stejném username u jiného účtu
 * "username (schoolName)".
 * labelNotices: nové pole s title "label: title", vstup nemění.
 * notifierForAccount: při jednom účtu vrátí přímo notify, jinak obal,
 * který titulky označí jménem účtu.
 */

import type { Notice } from "@/baka/eventText";
import type { AccountMeta } from "@/storage/accountList";
import {
    accountLabel,
    labelNotices,
    notifierForAccount,
} from "../accountNotices";

function acc(id: string, username: string, schoolName = "Škola"): AccountMeta {
    return { id, username, schoolName, baseUrl: "https://skola.bakalari.cz" };
}

const notices: Notice[] = [
    { title: "Hodina zrušena", body: "po 21. 12.: MAT – odpadá" },
    { title: "Změna v rozvrhu", body: "út 22. 12.: ČJ – suplování" },
];

describe("accountLabel", () => {
    it("jediný účet → username", () => {
        const a = acc("a1", "novak");
        expect(accountLabel(a, [a])).toBe("novak");
    });

    it("různá jména → username", () => {
        const a = acc("a1", "novak");
        const b = acc("a2", "svoboda");
        expect(accountLabel(a, [a, b])).toBe("novak");
        expect(accountLabel(b, [a, b])).toBe("svoboda");
    });

    it("stejné jméno u jiného účtu → username (schoolName)", () => {
        const a = acc("a1", "novak", "Gymnázium");
        const b = acc("a2", "novak", "SPŠ");
        expect(accountLabel(a, [a, b])).toBe("novak (Gymnázium)");
        expect(accountLabel(b, [a, b])).toBe("novak (SPŠ)");
    });

    it("stejné jméno má jen jiná dvojice → tento účet jen username", () => {
        const a = acc("a1", "novak");
        const b = acc("a2", "svoboda", "Gymnázium");
        const c = acc("a3", "svoboda", "SPŠ");
        expect(accountLabel(a, [a, b, c])).toBe("novak");
        expect(accountLabel(c, [a, b, c])).toBe("svoboda (SPŠ)");
    });

    it("rozlišuje velká a malá písmena", () => {
        const a = acc("a1", "Novak");
        const b = acc("a2", "novak");
        expect(accountLabel(a, [a, b])).toBe("Novak");
    });

    it("účet se nepočítá sám se sebou (stejné id)", () => {
        const a = acc("a1", "novak", "Gymnázium");
        const b = acc("a2", "svoboda");
        expect(accountLabel(a, [b, a])).toBe("novak");
    });
});

describe("accountLabel s vlastním jménem", () => {
    it("vlastní jméno místo username", () => {
        const a = { ...acc("a1", "novak"), displayName: "Petr" };
        const b = acc("a2", "svoboda");
        expect(accountLabel(a, [a, b])).toBe("Petr");
    });

    it("prázdné vlastní jméno → username", () => {
        const a = { ...acc("a1", "novak"), displayName: "  " };
        expect(accountLabel(a, [a, acc("a2", "svoboda")])).toBe("novak");
    });

    it("stejné username, ale jeden účet přejmenovaný → bez školy", () => {
        const a = { ...acc("a1", "novak", "Gymnázium"), displayName: "Petr" };
        const b = acc("a2", "novak", "SPŠ");
        expect(accountLabel(a, [a, b])).toBe("Petr");
        expect(accountLabel(b, [a, b])).toBe("novak");
    });

    it("vlastní jméno shodné s username jiného účtu → se školou", () => {
        const a = { ...acc("a1", "novak", "Gymnázium"), displayName: "svoboda" };
        const b = acc("a2", "svoboda", "SPŠ");
        expect(accountLabel(a, [a, b])).toBe("svoboda (Gymnázium)");
        expect(accountLabel(b, [a, b])).toBe("svoboda (SPŠ)");
    });

    it("dvě stejná vlastní jména → se školou", () => {
        const a = { ...acc("a1", "novak", "Gymnázium"), displayName: "Já" };
        const b = { ...acc("a2", "svoboda", "SPŠ"), displayName: "Já" };
        expect(accountLabel(a, [a, b])).toBe("Já (Gymnázium)");
    });

    it("notifierForAccount použije vlastní jméno", async () => {
        const notify = jest.fn(async () => {});
        const a = { ...acc("a1", "novak"), displayName: "Petr" };
        await notifierForAccount(a, [a, acc("a2", "svoboda")], notify)([
            notices[0],
        ]);
        expect(notify).toHaveBeenCalledWith([
            { title: "Petr: Hodina zrušena", body: notices[0].body },
        ]);
    });
});

describe("labelNotices", () => {
    it("přidá jméno na začátek titulku, text nechá", () => {
        expect(labelNotices(notices, "novak")).toEqual([
            { title: "novak: Hodina zrušena", body: "po 21. 12.: MAT – odpadá" },
            { title: "novak: Změna v rozvrhu", body: "út 22. 12.: ČJ – suplování" },
        ]);
    });

    it("zachová pořadí a počet", () => {
        const result = labelNotices(notices, "x");
        expect(result).toHaveLength(2);
        expect(result.map((n) => n.body)).toEqual(notices.map((n) => n.body));
    });

    it("prázdné pole → prázdné pole", () => {
        expect(labelNotices([], "novak")).toEqual([]);
    });

    it("vstup nemění", () => {
        const input: Notice[] = [{ title: "T", body: "B" }];
        const copy = JSON.parse(JSON.stringify(input));
        const result = labelNotices(input, "novak");
        expect(input).toEqual(copy);
        expect(result).not.toBe(input);
        expect(result[0]).not.toBe(input[0]);
    });
});

describe("notifierForAccount", () => {
    it("jediný účet → vrátí přímo notify", () => {
        const notify = jest.fn(async () => {});
        const a = acc("a1", "novak");
        expect(notifierForAccount(a, [a], notify)).toBe(notify);
    });

    it("prázdný seznam → vrátí přímo notify", () => {
        const notify = jest.fn(async () => {});
        expect(notifierForAccount(acc("a1", "novak"), [], notify)).toBe(notify);
    });

    it("víc účtů → obal, který označí titulky jménem účtu", async () => {
        const notify = jest.fn(async () => {});
        const a = acc("a1", "novak");
        const b = acc("a2", "svoboda");

        const wrapped = notifierForAccount(b, [a, b], notify);
        expect(wrapped).not.toBe(notify);
        expect(notify).not.toHaveBeenCalled(); // samotné vytvoření nic neposílá

        await wrapped(notices);
        expect(notify).toHaveBeenCalledTimes(1);
        expect(notify).toHaveBeenCalledWith([
            { title: "svoboda: Hodina zrušena", body: notices[0].body },
            { title: "svoboda: Změna v rozvrhu", body: notices[1].body },
        ]);
    });

    it("víc účtů se stejným jménem → jméno i škola", async () => {
        const notify = jest.fn(async () => {});
        const a = acc("a1", "novak", "Gymnázium");
        const b = acc("a2", "novak", "SPŠ");

        await notifierForAccount(a, [a, b], notify)([notices[0]]);
        expect(notify).toHaveBeenCalledWith([
            { title: "novak (Gymnázium): Hodina zrušena", body: notices[0].body },
        ]);
    });

    it("obal čeká na notify a předá jeho chybu dál", async () => {
        const a = acc("a1", "novak");
        const b = acc("a2", "svoboda");
        let finished = false;
        const slow = jest.fn(async () => {
            await new Promise((r) => setTimeout(r, 5));
            finished = true;
        });
        await notifierForAccount(a, [a, b], slow)(notices);
        expect(finished).toBe(true);

        const error = new Error("doručení selhalo");
        const failing = jest.fn(async () => {
            throw error;
        });
        await expect(
            notifierForAccount(a, [a, b], failing)(notices),
        ).rejects.toBe(error);
    });
});
