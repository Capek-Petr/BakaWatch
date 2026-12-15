import { checkAllAccounts } from "@/services/checkAllAccounts";
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";
import { sendNotices } from "../../notifications/notifier";
import { registerBackgroundCheck, runCheck, TASK_NAME, todayLocal } from "../checkTask";

jest.mock("expo-task-manager", () => ({
    defineTask: jest.fn(),
    isTaskRegisteredAsync: jest.fn(),
}));
jest.mock("expo-background-task", () => ({
    registerTaskAsync: jest.fn(),
    BackgroundTaskResult: { Success: 1, Failed: 2 },
}));
jest.mock("@/services/checkAllAccounts", () => ({ checkAllAccounts: jest.fn() }));
jest.mock("../../notifications/notifier", () => ({ sendNotices: jest.fn() }));

// defineTask se volá při importu modulu -> zachytit dřív, než mocky resetuji
const defineCalls = (TaskManager.defineTask as jest.Mock).mock.calls.slice();
const executor: () => Promise<number> = defineCalls[0]?.[1];

/**
 * Co má checkTask.ts splnit:
 *
 *   export const TASK_NAME: string
 *   export function todayLocal(now?: Date): string   // "YYYY-MM-DD" v MÍSTNÍM čase
 *   export async function runCheck(now?: Date): Promise<CheckAllResult>
 *   export async function registerBackgroundCheck(): Promise<void>
 *
 * 1. todayLocal: místní rok/měsíc/den (getFullYear, getMonth, getDate), dvoumístný
 *    měsíc a den. NE toISOString (to je UTC).
 * 2. runCheck: zavolá checkAllAccounts(todayLocal(now), sendNotices) a vrátí výsledek.
 * 3. Při importu modulu (globální rozsah) se zavolá TaskManager.defineTask(TASK_NAME, fn).
 *    fn vrací BackgroundTaskResult.Success, když je result.failed prázdné,
 *    Failed když není, a Failed i když runCheck vyhodí. Nikdy nevyhodí.
 * 4. registerBackgroundCheck: když už je task registrovaný (isTaskRegisteredAsync),
 *    nedělá nic. Jinak registerTaskAsync(TASK_NAME, { minimumInterval: 15 }).
 */
describe("checkTask", () => {
    afterEach(() => {
        (checkAllAccounts as jest.Mock).mockReset();
        (sendNotices as jest.Mock).mockReset();
        (TaskManager.isTaskRegisteredAsync as jest.Mock).mockReset();
        (BackgroundTask.registerTaskAsync as jest.Mock).mockReset();
    });

    describe("todayLocal", () => {
        it("použije místní datum, ne UTC", () => {
            // 23:30 místního času 31. 12. -> v UTC by to byl už jiný den v některých pásmech
            expect(todayLocal(new Date(2026, 11, 31, 23, 30))).toBe("2026-12-31");
            expect(todayLocal(new Date(2026, 0, 1, 0, 30))).toBe("2026-01-01");
        });

        it("doplní nuly u měsíce a dne", () => {
            expect(todayLocal(new Date(2026, 2, 5, 12))).toBe("2026-03-05");
        });

        it("bez argumentu vrátí platný formát", () => {
            expect(todayLocal()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        });
    });

    describe("runCheck", () => {
        it("předá místní datum a sendNotices a vrátí výsledek", async () => {
            const res = { ok: ["a"], failed: [] };
            (checkAllAccounts as jest.Mock).mockResolvedValue(res);

            const out = await runCheck(new Date(2026, 9, 19, 23, 50));

            expect(checkAllAccounts).toHaveBeenCalledWith("2026-10-19", sendNotices);
            expect(out).toBe(res);
        });
    });

    describe("background task", () => {
        it("je definovaný při importu, pod správným názvem", () => {
            expect(defineCalls).toHaveLength(1);
            expect(defineCalls[0][0]).toBe(TASK_NAME);
            expect(typeof executor).toBe("function");
        });

        it("vše v pořádku -> Success", async () => {
            (checkAllAccounts as jest.Mock).mockResolvedValue({ ok: ["a"], failed: [] });
            expect(await executor()).toBe(BackgroundTask.BackgroundTaskResult.Success);
        });

        it("některý účet selhal -> Failed", async () => {
            (checkAllAccounts as jest.Mock).mockResolvedValue({
                ok: [],
                failed: [{ accountId: "a", error: new Error("x") }],
            });
            expect(await executor()).toBe(BackgroundTask.BackgroundTaskResult.Failed);
        });

        it("runCheck vyhodí -> Failed, výjimka neunikne", async () => {
            (checkAllAccounts as jest.Mock).mockRejectedValue(new Error("boom"));
            await expect(executor()).resolves.toBe(BackgroundTask.BackgroundTaskResult.Failed);
        });
    });

    describe("registerBackgroundCheck", () => {
        it("není registrovaný -> zaregistruje s intervalem 15 minut", async () => {
            (TaskManager.isTaskRegisteredAsync as jest.Mock).mockResolvedValue(false);

            await registerBackgroundCheck();

            expect(TaskManager.isTaskRegisteredAsync).toHaveBeenCalledWith(TASK_NAME);
            expect(BackgroundTask.registerTaskAsync).toHaveBeenCalledTimes(1);
            expect(BackgroundTask.registerTaskAsync).toHaveBeenCalledWith(TASK_NAME, {
                minimumInterval: 15,
            });
        });

        it("už je registrovaný -> nic nedělá", async () => {
            (TaskManager.isTaskRegisteredAsync as jest.Mock).mockResolvedValue(true);

            await registerBackgroundCheck();

            expect(BackgroundTask.registerTaskAsync).not.toHaveBeenCalled();
        });
    });
});
