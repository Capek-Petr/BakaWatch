import { BakaError, login, refresh } from "@/baka/bakalariClient";
import { loadCredentials, saveCredentials } from "@/storage/accountStorage";
import { getValidAccessToken } from "../auth";

jest.mock("@/baka/bakalariClient", () => ({
    ...jest.requireActual("@/baka/bakalariClient"),
    login: jest.fn(),
    refresh: jest.fn(),
}));
jest.mock("@/storage/accountStorage");

describe("auth", () => {
    afterEach(() => {
        jest.resetAllMocks();
    });

    const account = {
        id: "acc1",
        username: "Petr",
        schoolName: "nevim",
        baseUrl: "https://skola.bakalari.cz",
    };

    it("chybí credentials -> chyba no-credentials", async () => {
        (loadCredentials as jest.Mock).mockResolvedValue(null);

        await expect(getValidAccessToken(account)).rejects.toMatchObject({
            code: "no-credentials",
        });
    });

    it("platný token se vrátí bez refreshe a loginu", async () => {
        (loadCredentials as jest.Mock).mockResolvedValue({
            password: "123",
            accessToken: "456",
            refreshToken: "789",
            expiresAt: Date.now() + 3_600_000,
        });

        const token = await getValidAccessToken(account);

        expect(token).toBe("456");
        expect(refresh).not.toHaveBeenCalled();
        expect(login).not.toHaveBeenCalled();
    });

    it("platný token se vrátí z forceRefreshe", async () => {
        (loadCredentials as jest.Mock).mockResolvedValue({
            password: "123",
            accessToken: "456",
            refreshToken: "789",
            expiresAt: Date.now() + 3_600_000,
        });

        (refresh as jest.Mock).mockResolvedValue({
            accessToken: "nain",
            refreshToken: "ble",
            expiresAt: Date.now() + 3_600_000,
        });

        const token = await getValidAccessToken(account, {
            forceRefresh: true,
        });

        expect(token).toBe("nain");
        expect(refresh).toHaveBeenCalled();
        expect(login).not.toHaveBeenCalled();
    });

    it("token vyprší za méně než 60 s -> bere se jako expirovaný", async () => {
        (loadCredentials as jest.Mock).mockResolvedValue({
            password: "123",
            accessToken: "456",
            refreshToken: "789",
            expiresAt: Date.now() + 30_000,
        });

        (refresh as jest.Mock).mockResolvedValue({
            accessToken: "nain",
            refreshToken: "ble",
            expiresAt: Date.now() + 3_600_000,
        });

        const token = await getValidAccessToken(account);

        expect(token).toBe("nain");
        expect(refresh).toHaveBeenCalled();
        expect(login).not.toHaveBeenCalled();
        expect(saveCredentials).toHaveBeenCalledWith("acc1", {
            password: "123",
            accessToken: "nain",
            refreshToken: "ble",
            expiresAt: expect.any(Number),
        });
    });

    it("expirovaný token -> zavolá se refresh, saveCredentials dostane nové tokeny a původní heslo, vrátí nový access token", async () => {
        (loadCredentials as jest.Mock).mockResolvedValue({
            password: "123",
            accessToken: "456",
            refreshToken: "789",
            expiresAt: Date.now() - 1000,
        });

        (refresh as jest.Mock).mockResolvedValue({
            accessToken: "nain",
            refreshToken: "ble",
            expiresAt: Date.now() + 3_600_000,
        });

        const token = await getValidAccessToken(account);

        expect(token).toBe("nain");
        expect(refresh).toHaveBeenCalled();
        expect(login).not.toHaveBeenCalled();
        expect(saveCredentials).toHaveBeenCalledWith("acc1", {
            password: "123",
            accessToken: "nain",
            refreshToken: "ble",
            expiresAt: expect.any(Number),
        });
    });

    it("refresh selže s refresh-token-invalid -> zavolá se login s uloženým heslem", async () => {
        (loadCredentials as jest.Mock).mockResolvedValue({
            password: "123",
            accessToken: "456",
            refreshToken: "789",
            expiresAt: Date.now() - 3_600_000,
        });

        (refresh as jest.Mock).mockRejectedValue(
            new BakaError(
                "refresh-token-invalid",
                "The specified token is invalid.",
            ),
        );
        (login as jest.Mock).mockResolvedValue({
            accessToken: "nain",
            refreshToken: "ble",
            expiresAt: Date.now() + 3_600_000,
        });

        const token = await getValidAccessToken(account);

        expect(token).toBe("nain");
        expect(refresh).toHaveBeenCalled();
        expect(login).toHaveBeenCalledWith(
            account.baseUrl,
            account.username,
            "123",
        );
        expect(saveCredentials).toHaveBeenCalledWith("acc1", {
            password: "123",
            accessToken: "nain",
            refreshToken: "ble",
            expiresAt: expect.any(Number),
        });
    });

    it("refresh selže s refresh-token-reused -> zavolá se login s uloženým heslem", async () => {
        (loadCredentials as jest.Mock).mockResolvedValue({
            password: "123",
            accessToken: "456",
            refreshToken: "789",
            expiresAt: Date.now() - 3_600_000,
        });

        (refresh as jest.Mock).mockRejectedValue(
            new BakaError(
                "refresh-token-reused",
                "The specified refresh token has already been redeemed.",
            ),
        );
        (login as jest.Mock).mockResolvedValue({
            accessToken: "nain",
            refreshToken: "ble",
            expiresAt: Date.now() + 3_600_000,
        });

        const token = await getValidAccessToken(account);

        expect(token).toBe("nain");
        expect(refresh).toHaveBeenCalled();
        expect(login).toHaveBeenCalledWith(
            account.baseUrl,
            account.username,
            "123",
        );
        expect(saveCredentials).toHaveBeenCalledWith("acc1", {
            password: "123",
            accessToken: "nain",
            refreshToken: "ble",
            expiresAt: expect.any(Number),
        });
    });

    it("refresh selže s network -> chyba se vyhodí a login se nevolá", async () => {
        (loadCredentials as jest.Mock).mockResolvedValue({
            password: "123",
            accessToken: "456",
            refreshToken: "789",
            expiresAt: Date.now() - 3_600_000,
        });

        (refresh as jest.Mock).mockRejectedValue(
            new BakaError("network", "Internet broky"),
        );

        await expect(getValidAccessToken(account)).rejects.toMatchObject({
            code: "network",
        });
        expect(refresh).toHaveBeenCalled();
        expect(login).not.toHaveBeenCalled();
        expect(refresh).toHaveBeenCalled();
        expect(saveCredentials).not.toHaveBeenCalled();
    });

    it("login selže s invalid-credentials -> chyba se vyhodí a saveCredentials se nevolá", async () => {
        (loadCredentials as jest.Mock).mockResolvedValue({
            password: "123",
            accessToken: "456",
            refreshToken: "789",
            expiresAt: Date.now() - 3_600_000,
        });

        (refresh as jest.Mock).mockRejectedValue(
            new BakaError(
                "refresh-token-invalid",
                "The specified token is invalid.",
            ),
        );
        (login as jest.Mock).mockRejectedValue(
            new BakaError("invalid-credentials", "Špatný login nebo heslo"),
        );

        await expect(getValidAccessToken(account)).rejects.toMatchObject({
            code: "invalid-credentials",
        });
        expect(login).toHaveBeenCalled();
        expect(saveCredentials).not.toHaveBeenCalled();
    });
});
