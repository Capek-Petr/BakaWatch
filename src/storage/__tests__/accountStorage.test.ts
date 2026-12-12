import * as SecureStore from "expo-secure-store";
import {
    deleteCredentials,
    loadCredentials,
    saveCredentials,
} from "../accountStorage";

jest.mock("expo-secure-store");

describe("accountStorage", () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("uloží credentials jako JSON pod klíčem credentials:<accountId>", async () => {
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
            "credentials:acc1",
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

        expect(deleteItemAsync).toHaveBeenCalledWith("credentials:acc1");
    });
});
