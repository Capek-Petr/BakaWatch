import * as SecureStore from "expo-secure-store";
import {
    deleteCredentials,
    loadCredentials,
    saveCredentials,
} from "../accountStorage";

jest.mock("expo-secure-store");

/**
 * Klíče SecureStore smí obsahovat jen písmena, číslice, ".", "-" a "_"
 * (jinak "Invalid key provided to SecureStore"). Mock to nekontroluje,
 * proto to ověřují testy níže. Klíč je "credentials.<accountId>".
 */
const SECURE_STORE_KEY = /^[A-Za-z0-9._-]+$/;

describe("accountStorage", () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("uloží credentials jako JSON pod klíčem credentials.<accountId>", async () => {
        const setItemAsync = jest
            .spyOn(SecureStore, "setItemAsync")
            .mockResolvedValue();

        await saveCredentials("acc1", {
            password: "heslo",
            accessToken: "abc",
            refreshToken: "def",
            expiresAt: 123456,
        });

        expect(setItemAsync).toHaveBeenCalledWith(
            "credentials.acc1",
            JSON.stringify({
                password: "heslo",
                accessToken: "abc",
                refreshToken: "def",
                expiresAt: 123456,
            }),
        );
    });

    it("vrátí uložená data správně", async () => {
        jest.spyOn(SecureStore, "getItemAsync").mockResolvedValue(
            JSON.stringify({
                password: "heslo",
                accessToken: "abc",
                refreshToken: "def",
                expiresAt: 123456,
            }),
        );

        const result = await loadCredentials("acc1");

        expect(result?.password).toBe("heslo");
        expect(result?.accessToken).toBe("abc");
        expect(result?.refreshToken).toBe("def");
        expect(result?.expiresAt).toBe(123456);
    });

    it("vrátí null, pokud klíč neexistuje", async () => {
        jest.spyOn(SecureStore, "getItemAsync").mockResolvedValue(null);

        const result = await loadCredentials("acc1");

        expect(result).toBeNull();
    });

    it("vrátí null při poškozeném JSON", async () => {
        jest.spyOn(SecureStore, "getItemAsync").mockResolvedValue(
            '{"password": "abc", "acce',
        );

        const result = await loadCredentials("acc1");

        expect(result).toBeNull();
    });

    it("vrátí null při JSON, co nemá správný tvar", async () => {
        jest.spyOn(SecureStore, "getItemAsync").mockResolvedValue(
            JSON.stringify({
                heslo: "heslo",
                random_token: "abc",
                ne: "def",
            }),
        );

        const result = await loadCredentials("acc1");

        expect(result).toBeNull();
    });

    it("zavolá deleteItemAsync se správným klíčem", async () => {
        const deleteItemAsync = jest
            .spyOn(SecureStore, "deleteItemAsync")
            .mockResolvedValue();

        await deleteCredentials("acc1");

        expect(deleteItemAsync).toHaveBeenCalledWith("credentials.acc1");
    });

    describe("platné klíče pro SecureStore", () => {
        // Automock expo-secure-store si pamatuje volání i po restoreAllMocks.
        beforeEach(() => {
            jest.clearAllMocks();
        });

        // Tvar id z uuid.v4 i ze zkušebního generátoru.
        const ids = ["acc1", "0f8fad5b-d9cb-469f-a165-70867728950e", "mabc12-x9y8z7w6"];

        it.each(ids)("saveCredentials(%p) použije platný klíč", async (id) => {
            const setItemAsync = jest.spyOn(SecureStore, "setItemAsync").mockResolvedValue();
            await saveCredentials(id, {
                password: "heslo",
                accessToken: "abc",
                refreshToken: "def",
                expiresAt: 1,
            });
            const key = setItemAsync.mock.calls[0][0];
            expect(key).toMatch(SECURE_STORE_KEY);
            expect(key).toBe(`credentials.${id}`);
        });

        it.each(ids)("loadCredentials(%p) použije platný klíč", async (id) => {
            const getItemAsync = jest.spyOn(SecureStore, "getItemAsync").mockResolvedValue(null);
            await loadCredentials(id);
            const key = getItemAsync.mock.calls[0][0];
            expect(key).toMatch(SECURE_STORE_KEY);
            expect(key).toBe(`credentials.${id}`);
        });

        it.each(ids)("deleteCredentials(%p) použije platný klíč", async (id) => {
            const deleteItemAsync = jest.spyOn(SecureStore, "deleteItemAsync").mockResolvedValue();
            await deleteCredentials(id);
            const key = deleteItemAsync.mock.calls[0][0];
            expect(key).toMatch(SECURE_STORE_KEY);
            expect(key).toBe(`credentials.${id}`);
        });
    });
});
