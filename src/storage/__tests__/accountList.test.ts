import AsyncStorage from "@react-native-async-storage/async-storage";
import {
    addAccount,
    listAccounts,
    removeAccount,
    renameAccount,
} from "../accountList";

jest.mock("@react-native-async-storage/async-storage", () => {
    let store: Record<string, string> = {};
    return {
        __esModule: true,
        default: {
            getItem: jest.fn(async (key: string) => store[key] ?? null),
            setItem: jest.fn(async (key: string, value: string) => {
                store[key] = value;
            }),
            clear: jest.fn(async () => {
                store = {};
            }),
        },
    };
});

describe("accountList", () => {
    beforeEach(async () => {
        await AsyncStorage.clear();
    });

    it("přidaný účet se objeví v seznamu", async () => {
        const account = {
            id: "acc1",
            username: "petr",
            schoolName: "Škola",
            baseUrl: "https://skola.bakalari.cz",
        };

        await addAccount(account);
        const result = await listAccounts();

        expect(result).toEqual([account]);
    });

    it("stejné id účet nahradí", async () => {
        const account = {
            id: "acc1",
            username: "petr",
            schoolName: "Škola",
            baseUrl: "https://skola.bakalari.cz",
        };

        const anotherAccount = {
            id: "acc1",
            username: "babl",
            schoolName: "Školav2",
            baseUrl: "https://skolav2.bakalari.cz",
        };

        await addAccount(account);
        await addAccount(anotherAccount);
        const result = await listAccounts();

        expect(result).toEqual([anotherAccount]);
    });

    it("poškozená data", async () => {
        await AsyncStorage.setItem("accounts", "{rozbité");
        const result = await listAccounts();

        expect(result).toEqual([]);
    });

    it("smazání účtu", async () => {
        const account = {
            id: "acc1",
            username: "petr",
            schoolName: "Škola",
            baseUrl: "https://skola.bakalari.cz",
        };

        const anotherAccount = {
            id: "acc2",
            username: "babl",
            schoolName: "Školav2",
            baseUrl: "https://skolav2.bakalari.cz",
        };

        await addAccount(account);
        await addAccount(anotherAccount);
        await removeAccount(account.id);
        const result = await listAccounts();

        expect(result).toEqual([anotherAccount]);
    });
});

describe("vlastní jméno (displayName)", () => {
    const a = {
        id: "acc1",
        username: "petr",
        schoolName: "Škola",
        baseUrl: "https://skola.bakalari.cz",
    };
    const b = {
        id: "acc2",
        username: "babl",
        schoolName: "Školav2",
        baseUrl: "https://skolav2.bakalari.cz",
    };
    const c = {
        id: "acc3",
        username: "novak",
        schoolName: "Škola",
        baseUrl: "https://skola.bakalari.cz",
    };

    beforeEach(async () => {
        await AsyncStorage.clear();
    });

    async function stored(): Promise<unknown> {
        return JSON.parse((await AsyncStorage.getItem("accounts")) ?? "null");
    }

    describe("listAccounts", () => {
        it("účet s displayName jako string je platný", async () => {
            const withName = { ...a, displayName: "Můj účet" };
            await AsyncStorage.setItem("accounts", JSON.stringify([withName]));
            expect(await listAccounts()).toEqual([withName]);
        });

        it("účet bez displayName je pořád platný (stará data)", async () => {
            await AsyncStorage.setItem("accounts", JSON.stringify([a]));
            expect(await listAccounts()).toEqual([a]);
        });

        it("displayName jako číslo → neplatná data", async () => {
            await AsyncStorage.setItem(
                "accounts",
                JSON.stringify([{ ...a, displayName: 5 }]),
            );
            expect(await listAccounts()).toEqual([]);
        });

        it("displayName jako null → neplatná data", async () => {
            await AsyncStorage.setItem(
                "accounts",
                JSON.stringify([{ ...a, displayName: null }]),
            );
            expect(await listAccounts()).toEqual([]);
        });
    });

    describe("renameAccount", () => {
        beforeEach(async () => {
            await AsyncStorage.setItem("accounts", JSON.stringify([a, b, c]));
        });

        it("nastaví vlastní jméno", async () => {
            await renameAccount("acc2", "Sestra");
            expect(await listAccounts()).toEqual([
                a,
                { ...b, displayName: "Sestra" },
                c,
            ]);
        });

        it("uloží jméno přesně tak, jak přišlo", async () => {
            await renameAccount("acc1", "  Jak  je  ");
            expect((await listAccounts())[0]).toEqual({
                ...a,
                displayName: "  Jak  je  ",
            });
        });

        it("přejmenování přepíše dřívější jméno", async () => {
            await renameAccount("acc1", "První");
            await renameAccount("acc1", "Druhé");
            expect((await listAccounts())[0].displayName).toBe("Druhé");
        });

        it("null jméno zruší a pole v uložených datech nezůstane", async () => {
            await renameAccount("acc3", "Dočasné");
            await renameAccount("acc3", null);

            expect(await listAccounts()).toEqual([a, b, c]);
            const raw = (await stored()) as Record<string, unknown>[];
            expect(raw[2]).not.toHaveProperty("displayName");
            expect(raw[2]).toEqual(c);
        });

        it("null u účtu bez jména nic nerozbije", async () => {
            await renameAccount("acc1", null);
            expect(await listAccounts()).toEqual([a, b, c]);
        });

        it("zachová pořadí a ostatní účty", async () => {
            await renameAccount("acc1", "X");
            const ids = (await listAccounts()).map((acc) => acc.id);
            expect(ids).toEqual(["acc1", "acc2", "acc3"]);
            expect((await listAccounts())[1]).toEqual(b);
            expect((await listAccounts())[2]).toEqual(c);
        });

        it("neexistující účet → nic nezapíše a nevyhodí chybu", async () => {
            const setItem = AsyncStorage.setItem as jest.Mock;
            setItem.mockClear();
            await expect(renameAccount("neni", "X")).resolves.toBeUndefined();
            expect(setItem).not.toHaveBeenCalled();
            expect(await listAccounts()).toEqual([a, b, c]);
        });
    });
});
