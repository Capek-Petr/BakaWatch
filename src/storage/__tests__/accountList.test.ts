import AsyncStorage from "@react-native-async-storage/async-storage";
import { addAccount, listAccounts, removeAccount } from "../accountList";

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
