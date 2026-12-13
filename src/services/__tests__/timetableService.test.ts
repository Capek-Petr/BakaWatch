import type { BakaTimetable } from "@/baka/bakalari-types";
import { BakaError, fetchWeek } from "@/baka/bakalariClient";
import type { AccountMeta } from "@/storage/accountList";
import { getValidAccessToken } from "../auth";
import { fetchWeekForAccount } from "../timetableService";

jest.mock("@/baka/bakalariClient", () => ({
    ...jest.requireActual("@/baka/bakalariClient"),
    fetchWeek: jest.fn(),
}));
jest.mock("../auth", () => ({
    getValidAccessToken: jest.fn(),
}));

/**
 * Co má fetchWeekForAccount(account, weekDate) splnit:
 *
 * 1. Získá token přes getValidAccessToken(account) (bez dalších argumentů)
 *    a stáhne týden přes fetchWeek(account.baseUrl, token, weekDate).
 * 2. Když fetchWeek selže s "unauthorized" (server token zneplatnil, i když
 *    podle expiresAt platí), požádá o nový token přes
 *    getValidAccessToken(account, { forceRefresh: true }) a zkusí fetchWeek
 *    PRÁVĚ JEDNOU znovu, s novým tokenem.
 * 3. Druhé "unauthorized" už nezkouší znovu a vyhodí ho.
 * 4. Jiné chyby (server, network, ...) se nezkouší znovu a vyhodí se hned.
 * 5. Chyba z getValidAccessToken se vyhodí dál a fetchWeek se nezavolá.
 */
describe("fetchWeekForAccount", () => {
    afterEach(() => {
        jest.resetAllMocks();
    });

    const account: AccountMeta = {
        id: "acc1",
        username: "Petr",
        schoolName: "nevim",
        baseUrl: "https://skola.bakalari.cz",
    };
    const weekDate = "2026-10-19";
    // Obsah rozvrhu je tu jedno, služba ho nesmí měnit, jen vrátit.
    const timetable = { Days: [] } as unknown as BakaTimetable;

    it("první pokus uspěje -> vrátí rozvrh, token se žádá jednou a bez forceRefresh", async () => {
        (getValidAccessToken as jest.Mock).mockResolvedValue("token-1");
        (fetchWeek as jest.Mock).mockResolvedValue(timetable);

        const result = await fetchWeekForAccount(account, weekDate);

        expect(result).toBe(timetable);
        expect(getValidAccessToken).toHaveBeenCalledTimes(1);
        expect(getValidAccessToken).toHaveBeenNthCalledWith(1, account);
        expect(fetchWeek).toHaveBeenCalledTimes(1);
        expect(fetchWeek).toHaveBeenCalledWith(
            account.baseUrl,
            "token-1",
            weekDate,
        );
    });

    it("unauthorized, pak úspěch -> nový token s forceRefresh a druhý pokus s ním", async () => {
        (getValidAccessToken as jest.Mock)
            .mockResolvedValueOnce("token-1")
            .mockResolvedValueOnce("token-2");
        (fetchWeek as jest.Mock)
            .mockRejectedValueOnce(new BakaError("unauthorized", "expired"))
            .mockResolvedValueOnce(timetable);

        const result = await fetchWeekForAccount(account, weekDate);

        expect(result).toBe(timetable);
        expect(getValidAccessToken).toHaveBeenCalledTimes(2);
        expect(getValidAccessToken).toHaveBeenNthCalledWith(2, account, {
            forceRefresh: true,
        });
        expect(fetchWeek).toHaveBeenCalledTimes(2);
        expect(fetchWeek).toHaveBeenNthCalledWith(
            1,
            account.baseUrl,
            "token-1",
            weekDate,
        );
        expect(fetchWeek).toHaveBeenNthCalledWith(
            2,
            account.baseUrl,
            "token-2",
            weekDate,
        );
    });

    it("dvakrát unauthorized -> chyba, žádný třetí pokus", async () => {
        (getValidAccessToken as jest.Mock)
            .mockResolvedValueOnce("token-1")
            .mockResolvedValueOnce("token-2");
        (fetchWeek as jest.Mock).mockRejectedValue(
            new BakaError("unauthorized", "denied"),
        );

        await expect(fetchWeekForAccount(account, weekDate)).rejects.toMatchObject({
            code: "unauthorized",
        });

        expect(fetchWeek).toHaveBeenCalledTimes(2);
        expect(getValidAccessToken).toHaveBeenCalledTimes(2);
    });

    it("jiná chyba než unauthorized -> vyhodí se hned, bez opakování", async () => {
        (getValidAccessToken as jest.Mock).mockResolvedValue("token-1");
        (fetchWeek as jest.Mock).mockRejectedValue(
            new BakaError("server", "500"),
        );

        await expect(fetchWeekForAccount(account, weekDate)).rejects.toMatchObject({
            code: "server",
        });

        expect(fetchWeek).toHaveBeenCalledTimes(1);
        expect(getValidAccessToken).toHaveBeenCalledTimes(1);
    });

    it("getValidAccessToken selže -> chyba se vyhodí a fetchWeek se nezavolá", async () => {
        (getValidAccessToken as jest.Mock).mockRejectedValue(
            new BakaError("invalid-credentials", "Špatný login nebo heslo"),
        );

        await expect(fetchWeekForAccount(account, weekDate)).rejects.toMatchObject({
            code: "invalid-credentials",
        });

        expect(fetchWeek).not.toHaveBeenCalled();
    });

    it("forceRefresh selže při opakování -> chyba z getValidAccessToken se vyhodí", async () => {
        (getValidAccessToken as jest.Mock)
            .mockResolvedValueOnce("token-1")
            .mockRejectedValueOnce(
                new BakaError("invalid-credentials", "Špatný login nebo heslo"),
            );
        (fetchWeek as jest.Mock).mockRejectedValueOnce(
            new BakaError("unauthorized", "expired"),
        );

        await expect(fetchWeekForAccount(account, weekDate)).rejects.toMatchObject({
            code: "invalid-credentials",
        });

        expect(fetchWeek).toHaveBeenCalledTimes(1);
    });
});
