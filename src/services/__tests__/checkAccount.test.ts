import type { BakaTimetable } from "@/baka/bakalari-types";
import { BakaError } from "@/baka/bakalariClient";
import type { AccountMeta } from "@/storage/accountList";
import { loadWeek, saveWeek } from "@/storage/timetableCache";
import weekHoliday from "../../baka/fixtures/week-holiday.json";
import weekWithChanges from "../../baka/fixtures/week-with-changes.json";
import { checkAccount } from "../checkAccount";
import { fetchWeekForAccount } from "../timetableService";

jest.mock("../timetableService", () => ({
    fetchWeekForAccount: jest.fn(),
}));
jest.mock("@/storage/timetableCache", () => ({
    loadWeek: jest.fn(),
    saveWeek: jest.fn(),
}));

/**
 * Co má checkAccount(account, today, notify) splnit:
 *
 *   checkAccount(
 *       account: AccountMeta,
 *       today: string,                                  // místní datum "YYYY-MM-DD"
 *       notify: (notices: Notice[]) => Promise<void>,   // pošle oznámení
 *   ): Promise<void>
 *
 * 1. Zpracuje týdny −1, 0 a +1 (pondělí týdne z `today` ± 7 dní) v tomto
 *    pořadí: fetchWeekForAccount(account, weekDate) a loadWeek(account.id, weekDate).
 * 2. Pokud pro týden nic uloženo není (loadWeek vrátí null), je to první
 *    stažení: žádný diff, žádné oznámení, jen se uloží.
 * 3. Jinak spočítá diffTimetable(předchozí, nový, today) a události ze všech
 *    týdnů spojí do JEDNOHO buildNotices, tedy jednoho volání notify.
 * 4. notify se volá jen když je co oznámit.
 * 5. Teprve PO úspěšném notify se všechny tři týdny uloží (saveWeek).
 *    Uloží se vždy, i když se nic nezměnilo.
 * 6. Všechno nebo nic: když selže stažení kteréhokoli týdne nebo notify,
 *    chyba se vyhodí dál a nic se neuloží (příští běh to zkusí znovu).
 */
describe("checkAccount", () => {
    const account: AccountMeta = {
        id: "acc1",
        username: "Petr",
        schoolName: "nevim",
        baseUrl: "https://skola.bakalari.cz",
    };

    // Týdny kolem pondělí 2026-10-19.
    const PREV_WEEK = "2026-10-12";
    const THIS_WEEK = "2026-10-19";
    const NEXT_WEEK = "2026-10-26";

    // quiet = týden bez hodin, changes = týden se 6 změnami (4 změny 19. října a 2 změny 22. října).
    const quiet = weekHoliday as unknown as BakaTimetable;
    const changes = weekWithChanges as unknown as BakaTimetable;

    function withoutChanges(raw: BakaTimetable): BakaTimetable {
        const copy: BakaTimetable = JSON.parse(JSON.stringify(raw));
        for (const day of copy.Days) {
            for (const atom of day.Atoms) {
                atom.Change = null;
            }
        }
        return copy;
    }

    function serve(weeks: Record<string, BakaTimetable>) {
        (fetchWeekForAccount as jest.Mock).mockImplementation(
            async (_account: AccountMeta, weekDate: string) => weeks[weekDate],
        );
    }

    function stored(weeks: Record<string, BakaTimetable>) {
        (loadWeek as jest.Mock).mockImplementation(
            async (_accountId: string, weekDate: string) =>
                weeks[weekDate] ?? null,
        );
    }

    let notify: jest.Mock;

    beforeEach(() => {
        notify = jest.fn().mockResolvedValue(undefined);
    });

    afterEach(() => {
        jest.resetAllMocks();
    });

    it("zpracuje týdny -1, 0, +1 podle pondělí z today, v tomto pořadí", async () => {
        serve({ [PREV_WEEK]: quiet, [THIS_WEEK]: quiet, [NEXT_WEEK]: quiet });
        stored({ [PREV_WEEK]: quiet, [THIS_WEEK]: quiet, [NEXT_WEEK]: quiet });

        // 2026-10-21 je středa, týden začíná 2026-10-19.
        await checkAccount(account, "2026-10-21", notify);

        expect(fetchWeekForAccount).toHaveBeenCalledTimes(3);
        expect(fetchWeekForAccount).toHaveBeenNthCalledWith(1, account, PREV_WEEK);
        expect(fetchWeekForAccount).toHaveBeenNthCalledWith(2, account, THIS_WEEK);
        expect(fetchWeekForAccount).toHaveBeenNthCalledWith(3, account, NEXT_WEEK);
        expect(loadWeek).toHaveBeenCalledWith("acc1", PREV_WEEK);
        expect(loadWeek).toHaveBeenCalledWith("acc1", THIS_WEEK);
        expect(loadWeek).toHaveBeenCalledWith("acc1", NEXT_WEEK);
    });

    it("první stažení (nic uloženo) -> žádné oznámení, týdny se uloží", async () => {
        serve({ [PREV_WEEK]: quiet, [THIS_WEEK]: changes, [NEXT_WEEK]: quiet });
        stored({}); // loadWeek vrací null pro všechny týdny

        await checkAccount(account, "2026-10-19", notify);

        // Týden "changes" obsahuje změny, ale bez předchozí verze se neoznamují.
        expect(notify).not.toHaveBeenCalled();
        expect(saveWeek).toHaveBeenCalledTimes(3);
        expect(saveWeek).toHaveBeenCalledWith("acc1", PREV_WEEK, quiet);
        expect(saveWeek).toHaveBeenCalledWith("acc1", THIS_WEEK, changes);
        expect(saveWeek).toHaveBeenCalledWith("acc1", NEXT_WEEK, quiet);
    });

    it("beze změn -> notify se nevolá, týdny se přesto uloží", async () => {
        serve({ [PREV_WEEK]: quiet, [THIS_WEEK]: changes, [NEXT_WEEK]: quiet });
        stored({ [PREV_WEEK]: quiet, [THIS_WEEK]: changes, [NEXT_WEEK]: quiet });

        await checkAccount(account, "2026-10-19", notify);

        expect(notify).not.toHaveBeenCalled();
        expect(saveWeek).toHaveBeenCalledTimes(3);
    });

    it("změny -> notify se zavolá jednou a až potom se ukládá", async () => {
        serve({ [PREV_WEEK]: quiet, [THIS_WEEK]: changes, [NEXT_WEEK]: quiet });
        stored({
            [PREV_WEEK]: quiet,
            [THIS_WEEK]: withoutChanges(changes),
            [NEXT_WEEK]: quiet,
        });

        await checkAccount(account, "2026-10-19", notify);

        expect(notify).toHaveBeenCalledTimes(1);
        // 6 změn je 4 a více, takže se sloučí do jednoho oznámení.
        const notices = notify.mock.calls[0][0];
        expect(notices).toHaveLength(1);
        expect(notices[0].title).toContain("6");

        expect(saveWeek).toHaveBeenCalledTimes(3);
        const notifyOrder = notify.mock.invocationCallOrder[0];
        for (const saveOrder of (saveWeek as jest.Mock).mock.invocationCallOrder) {
            expect(notifyOrder).toBeLessThan(saveOrder);
        }
    });

    it("méně než 4 změny -> samostatná oznámení, počítají se jen dny od today", async () => {
        serve({ [PREV_WEEK]: quiet, [THIS_WEEK]: changes, [NEXT_WEEK]: quiet });
        stored({
            [PREV_WEEK]: quiet,
            [THIS_WEEK]: withoutChanges(changes),
            [NEXT_WEEK]: quiet,
        });

        // Od 22. října zbývají jen 2 změny (dvě přidané hodiny).
        await checkAccount(account, "2026-10-22", notify);

        expect(notify).toHaveBeenCalledTimes(1);
        expect(notify.mock.calls[0][0]).toHaveLength(2);
    });

    it("změny z více týdnů se spojí do jednoho volání notify", async () => {
        serve({ [PREV_WEEK]: changes, [THIS_WEEK]: changes, [NEXT_WEEK]: quiet });
        stored({
            [PREV_WEEK]: withoutChanges(changes),
            [THIS_WEEK]: withoutChanges(changes),
            [NEXT_WEEK]: quiet,
        });

        await checkAccount(account, "2026-10-19", notify);

        // 2 týdny po 6 změnách = 12 změn, jedno sloučené oznámení.
        expect(notify).toHaveBeenCalledTimes(1);
        const notices = notify.mock.calls[0][0];
        expect(notices).toHaveLength(1);
        expect(notices[0].title).toContain("12");
    });

    it("notify selže -> chyba se vyhodí a nic se neuloží", async () => {
        serve({ [PREV_WEEK]: quiet, [THIS_WEEK]: changes, [NEXT_WEEK]: quiet });
        stored({
            [PREV_WEEK]: quiet,
            [THIS_WEEK]: withoutChanges(changes),
            [NEXT_WEEK]: quiet,
        });
        notify.mockRejectedValue(new Error("oznámení se nepovedlo"));

        await expect(
            checkAccount(account, "2026-10-19", notify),
        ).rejects.toThrow("oznámení se nepovedlo");

        expect(saveWeek).not.toHaveBeenCalled();
    });

    it("stažení některého týdne selže -> chyba, nic se neoznámí ani neuloží", async () => {
        stored({
            [PREV_WEEK]: quiet,
            [THIS_WEEK]: withoutChanges(changes),
            [NEXT_WEEK]: quiet,
        });
        (fetchWeekForAccount as jest.Mock).mockImplementation(
            async (_account: AccountMeta, weekDate: string) => {
                if (weekDate === NEXT_WEEK) {
                    throw new BakaError("server", "500");
                }
                return weekDate === THIS_WEEK ? changes : quiet;
            },
        );

        await expect(
            checkAccount(account, "2026-10-19", notify),
        ).rejects.toMatchObject({ code: "server" });

        // Týden 0 má změny, ale protože celý běh selhal, neoznámí se ani neuloží.
        expect(notify).not.toHaveBeenCalled();
        expect(saveWeek).not.toHaveBeenCalled();
    });
});
