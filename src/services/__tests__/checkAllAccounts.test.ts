import { BakaError } from "@/baka/bakalariClient";
import type { AccountMeta } from "@/storage/accountList";
import { listAccounts } from "@/storage/accountList";
import { checkAccount } from "../checkAccount";
import { checkAllAccounts } from "../checkAllAccounts";

jest.mock("@/storage/accountList", () => ({
    listAccounts: jest.fn(),
}));
jest.mock("../checkAccount", () => ({
    checkAccount: jest.fn(),
}));

/**
 * Co má checkAllAccounts(today, notify) splnit:
 *
 *   checkAllAccounts(
 *       today: string,                                  // místní datum "YYYY-MM-DD"
 *       notify: (notices: Notice[]) => Promise<void>,
 *   ): Promise<{
 *       ok: string[];                                   // id účtů, které prošly
 *       failed: { accountId: string; error: unknown }[];
 *   }>
 *
 * 1. Účty načte přes listAccounts().
 * 2. Pro každý zavolá checkAccount(account, today, notify), v pořadí
 *    seznamu a JEDEN PO DRUHÉM (další začne, až předchozí skončí).
 * 3. Chyba jednoho účtu nezastaví ostatní. Zaznamená se do `failed`
 *    (s původním objektem chyby) a pokračuje se dál.
 * 4. Funkce kvůli chybě účtu nevyhodí výjimku, vždy vrátí souhrn.
 * 5. Pokud selže samotné načtení seznamu účtů, chyba se vyhodí dál.
 */
describe("checkAllAccounts", () => {
    const acc1: AccountMeta = { id: "acc1", username: "a", schoolName: "s", baseUrl: "https://a.cz" };
    const acc2: AccountMeta = { id: "acc2", username: "b", schoolName: "s", baseUrl: "https://b.cz" };
    const acc3: AccountMeta = { id: "acc3", username: "c", schoolName: "s", baseUrl: "https://c.cz" };
    const today = "2026-10-19";
    const notify = jest.fn();

    afterEach(() => {
        jest.resetAllMocks();
    });

    it("žádné účty -> prázdný souhrn a checkAccount se nevolá", async () => {
        (listAccounts as jest.Mock).mockResolvedValue([]);

        const result = await checkAllAccounts(today, notify);

        expect(result).toEqual({ ok: [], failed: [] });
        expect(checkAccount).not.toHaveBeenCalled();
    });

    it("všechny účty projdou -> zavolá checkAccount pro každý v pořadí a vrátí jejich id", async () => {
        (listAccounts as jest.Mock).mockResolvedValue([acc1, acc2, acc3]);
        (checkAccount as jest.Mock).mockResolvedValue(undefined);

        const result = await checkAllAccounts(today, notify);

        expect(checkAccount).toHaveBeenCalledTimes(3);
        expect(checkAccount).toHaveBeenNthCalledWith(1, acc1, today, notify);
        expect(checkAccount).toHaveBeenNthCalledWith(2, acc2, today, notify);
        expect(checkAccount).toHaveBeenNthCalledWith(3, acc3, today, notify);
        expect(result).toEqual({ ok: ["acc1", "acc2", "acc3"], failed: [] });
    });

    it("účty se zpracovávají jeden po druhém, ne najednou", async () => {
        (listAccounts as jest.Mock).mockResolvedValue([acc1, acc2]);
        const log: string[] = [];
        (checkAccount as jest.Mock).mockImplementation(
            async (account: AccountMeta) => {
                log.push(`start ${account.id}`);
                await new Promise((resolve) => setTimeout(resolve, 5));
                log.push(`end ${account.id}`);
            },
        );

        await checkAllAccounts(today, notify);

        expect(log).toEqual(["start acc1", "end acc1", "start acc2", "end acc2"]);
    });

    it("chyba prvního účtu nezastaví ostatní a zapíše se do failed s původní chybou", async () => {
        (listAccounts as jest.Mock).mockResolvedValue([acc1, acc2, acc3]);
        const error = new BakaError("invalid-credentials", "Špatný login nebo heslo");
        (checkAccount as jest.Mock).mockImplementation(
            async (account: AccountMeta) => {
                if (account.id === "acc1") throw error;
            },
        );

        const result = await checkAllAccounts(today, notify);

        expect(checkAccount).toHaveBeenCalledTimes(3);
        expect(result.ok).toEqual(["acc2", "acc3"]);
        expect(result.failed).toHaveLength(1);
        expect(result.failed[0].accountId).toBe("acc1");
        expect(result.failed[0].error).toBe(error); // stejný objekt, ne kopie
    });

    it("selžou všechny účty -> nevyhodí výjimku, vše je ve failed", async () => {
        (listAccounts as jest.Mock).mockResolvedValue([acc1, acc2]);
        (checkAccount as jest.Mock).mockRejectedValue(new BakaError("network", "offline"));

        const result = await checkAllAccounts(today, notify);

        expect(result.ok).toEqual([]);
        expect(result.failed.map((f) => f.accountId)).toEqual(["acc1", "acc2"]);
    });

    it("selže načtení seznamu účtů -> chyba se vyhodí a checkAccount se nevolá", async () => {
        (listAccounts as jest.Mock).mockRejectedValue(new Error("úložiště nejde číst"));

        await expect(checkAllAccounts(today, notify)).rejects.toThrow(
            "úložiště nejde číst",
        );

        expect(checkAccount).not.toHaveBeenCalled();
    });
});
