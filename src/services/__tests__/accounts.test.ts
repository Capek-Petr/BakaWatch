/**
 * Testy pro src/services/accounts.ts
 *
 * Vybraný účet: id v AsyncStorage pod klíčem "selectedAccountId".
 * pickSelectedAccount: uložený účet, jinak první, prázdný seznam → null.
 * getSelectedAccount: listAccounts + uložené id, nic neukládá.
 * selectAccount: uloží id.
 * deleteAccountCompletely: nejdřív removeAccount (při chybě konec), pak
 * deleteCredentials, deleteAccountWeeks a smazání vybraného id (jen když je
 * to tento účet). Tyto tři kroky proběhnou všechny i při chybě, na konci se
 * vyhodí první chyba.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

import type { AccountMeta } from "@/storage/accountList";
import { listAccounts, removeAccount } from "@/storage/accountList";
import { deleteCredentials } from "@/storage/accountStorage";
import { deleteAccountWeeks } from "@/storage/timetableCache";
import {
    deleteAccountCompletely,
    getSelectedAccount,
    pickSelectedAccount,
    selectAccount,
    SELECTED_ACCOUNT_KEY,
} from "../accounts";

jest.mock("@/storage/accountList", () => ({
    listAccounts: jest.fn(),
    removeAccount: jest.fn(),
}));
jest.mock("@/storage/accountStorage", () => ({
    deleteCredentials: jest.fn(),
}));
jest.mock("@/storage/timetableCache", () => ({
    deleteAccountWeeks: jest.fn(),
}));

const KEY = "selectedAccountId";

const acc = (id: string): AccountMeta => ({
    id,
    username: `user-${id}`,
    schoolName: "Škola",
    baseUrl: "https://skola.bakalari.cz",
});
const a1 = acc("a1");
const a2 = acc("a2");
const a3 = acc("a3");

beforeEach(async () => {
    // clearAllMocks, ne resetAllMocks: reset by smazal i implementaci
    // mocku AsyncStorage z jestSetupFile.js. Výchozí chování mocků
    // níže přepíše cokoli, co si nastavil předchozí test.
    jest.clearAllMocks();
    await AsyncStorage.clear();
    (listAccounts as jest.Mock).mockResolvedValue([]);
    (removeAccount as jest.Mock).mockResolvedValue(undefined);
    (deleteCredentials as jest.Mock).mockResolvedValue(undefined);
    (deleteAccountWeeks as jest.Mock).mockResolvedValue(undefined);
});

it("klíč je selectedAccountId", () => {
    expect(SELECTED_ACCOUNT_KEY).toBe(KEY);
});

describe("pickSelectedAccount", () => {
    it("vrátí účet s uloženým id", () => {
        expect(pickSelectedAccount([a1, a2, a3], "a2")).toBe(a2);
    });

    it("uložené id poslední v seznamu", () => {
        expect(pickSelectedAccount([a1, a2, a3], "a3")).toBe(a3);
    });

    it("bez uloženého id → první účet", () => {
        expect(pickSelectedAccount([a1, a2], null)).toBe(a1);
    });

    it("uložené id neexistuje (smazaný účet) → první účet", () => {
        expect(pickSelectedAccount([a2, a3], "a1")).toBe(a2);
    });

    it("prázdný seznam → null", () => {
        expect(pickSelectedAccount([], null)).toBeNull();
        expect(pickSelectedAccount([], "a1")).toBeNull();
    });
});

describe("getSelectedAccount a selectAccount", () => {
    it("bez účtů → null", async () => {
        expect(await getSelectedAccount()).toBeNull();
    });

    it("nic neuloženo → první účet", async () => {
        (listAccounts as jest.Mock).mockResolvedValue([a1, a2]);
        expect(await getSelectedAccount()).toEqual(a1);
    });

    it("selectAccount uloží id, getSelectedAccount ho pak vrátí", async () => {
        (listAccounts as jest.Mock).mockResolvedValue([a1, a2, a3]);
        await selectAccount("a3");
        expect(await AsyncStorage.getItem(KEY)).toBe("a3");
        expect(await getSelectedAccount()).toEqual(a3);
    });

    it("selectAccount přepíše dřívější výběr", async () => {
        (listAccounts as jest.Mock).mockResolvedValue([a1, a2]);
        await selectAccount("a1");
        await selectAccount("a2");
        expect(await getSelectedAccount()).toEqual(a2);
    });

    it("uložené id smazaného účtu → první, a uložené id nemění", async () => {
        await AsyncStorage.setItem(KEY, "zmizel");
        (listAccounts as jest.Mock).mockResolvedValue([a2, a3]);
        expect(await getSelectedAccount()).toEqual(a2);
        expect(await AsyncStorage.getItem(KEY)).toBe("zmizel");
    });

    it("getSelectedAccount nic neukládá", async () => {
        (listAccounts as jest.Mock).mockResolvedValue([a1]);
        await getSelectedAccount();
        expect(await AsyncStorage.getItem(KEY)).toBeNull();
    });
});

describe("deleteAccountCompletely", () => {
    it("smaže záznam, údaje i cache, ve správném pořadí", async () => {
        const order: string[] = [];
        (removeAccount as jest.Mock).mockImplementation(async () => {
            order.push("removeAccount");
        });
        (deleteCredentials as jest.Mock).mockImplementation(async () => {
            order.push("deleteCredentials");
        });
        (deleteAccountWeeks as jest.Mock).mockImplementation(async () => {
            order.push("deleteAccountWeeks");
        });

        await deleteAccountCompletely("a1");

        expect(order).toEqual([
            "removeAccount",
            "deleteCredentials",
            "deleteAccountWeeks",
        ]);
        expect(removeAccount).toHaveBeenCalledWith("a1");
        expect(deleteCredentials).toHaveBeenCalledWith("a1");
        expect(deleteAccountWeeks).toHaveBeenCalledWith("a1");
    });

    it("každý krok jen jednou", async () => {
        await deleteAccountCompletely("a1");
        expect(removeAccount).toHaveBeenCalledTimes(1);
        expect(deleteCredentials).toHaveBeenCalledTimes(1);
        expect(deleteAccountWeeks).toHaveBeenCalledTimes(1);
    });

    it("mazaný účet byl vybraný → výběr se smaže", async () => {
        await AsyncStorage.setItem(KEY, "a1");
        await deleteAccountCompletely("a1");
        expect(await AsyncStorage.getItem(KEY)).toBeNull();
    });

    it("vybraný je jiný účet → výběr zůstane", async () => {
        await AsyncStorage.setItem(KEY, "a2");
        await deleteAccountCompletely("a1");
        expect(await AsyncStorage.getItem(KEY)).toBe("a2");
    });

    it("výběr se maže až po smazání údajů a cache", async () => {
        await AsyncStorage.setItem(KEY, "a1");
        let selectedDuringWeeks: string | null = "nezavoláno";
        (deleteAccountWeeks as jest.Mock).mockImplementation(async () => {
            selectedDuringWeeks = await AsyncStorage.getItem(KEY);
        });
        await deleteAccountCompletely("a1");
        expect(selectedDuringWeeks).toBe("a1");
        expect(await AsyncStorage.getItem(KEY)).toBeNull();
    });

    it("selže removeAccount → chyba dál, nic dalšího se nevolá", async () => {
        const err = new Error("seznam");
        (removeAccount as jest.Mock).mockRejectedValue(err);
        await AsyncStorage.setItem(KEY, "a1");

        await expect(deleteAccountCompletely("a1")).rejects.toBe(err);

        expect(deleteCredentials).not.toHaveBeenCalled();
        expect(deleteAccountWeeks).not.toHaveBeenCalled();
        expect(await AsyncStorage.getItem(KEY)).toBe("a1");
    });

    it("selže deleteCredentials → zbytek proběhne a vyhodí se jeho chyba", async () => {
        const err = new Error("securestore");
        (deleteCredentials as jest.Mock).mockRejectedValue(err);
        await AsyncStorage.setItem(KEY, "a1");

        await expect(deleteAccountCompletely("a1")).rejects.toBe(err);

        expect(deleteAccountWeeks).toHaveBeenCalledWith("a1");
        expect(await AsyncStorage.getItem(KEY)).toBeNull();
    });

    it("selže deleteAccountWeeks → výběr se přesto smaže, vyhodí se jeho chyba", async () => {
        const err = new Error("cache");
        (deleteAccountWeeks as jest.Mock).mockRejectedValue(err);
        await AsyncStorage.setItem(KEY, "a1");

        await expect(deleteAccountCompletely("a1")).rejects.toBe(err);

        expect(deleteCredentials).toHaveBeenCalledWith("a1");
        expect(await AsyncStorage.getItem(KEY)).toBeNull();
    });

    it("selže víc kroků → vyhodí se ta první chyba", async () => {
        const first = new Error("první");
        const second = new Error("druhá");
        (deleteCredentials as jest.Mock).mockRejectedValue(first);
        (deleteAccountWeeks as jest.Mock).mockRejectedValue(second);

        await expect(deleteAccountCompletely("a1")).rejects.toBe(first);
    });

    it("bez chyb se nic nevyhodí", async () => {
        await expect(deleteAccountCompletely("a1")).resolves.toBeUndefined();
    });
});
