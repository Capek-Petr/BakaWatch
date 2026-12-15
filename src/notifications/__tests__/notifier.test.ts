import type { Notice } from "@/baka/eventText";
import * as Notifications from "expo-notifications";
import { CHANNEL_ID, sendNotices, setupNotifications } from "../notifier";

jest.mock("expo-notifications", () => ({
    setNotificationHandler: jest.fn(),
    setNotificationChannelAsync: jest.fn(),
    getPermissionsAsync: jest.fn(),
    requestPermissionsAsync: jest.fn(),
    scheduleNotificationAsync: jest.fn(),
    AndroidImportance: { DEFAULT: 3, HIGH: 4, MAX: 5 },
}));

/**
 * Co má notifier.ts splnit:
 *
 *   export const CHANNEL_ID: string                  // id kanálu oznámení
 *   export async function setupNotifications(): Promise<boolean>
 *   export async function sendNotices(notices: Notice[]): Promise<void>
 *
 * setupNotifications() (volá se při startu aplikace, kde se smí zobrazit dotaz):
 *  1. Nastaví handler (setNotificationHandler), aby se oznámení ukázala
 *     i při otevřené aplikaci: handleNotification vrací
 *     shouldShowBanner: true a shouldShowList: true.
 *  2. Vytvoří kanál: setNotificationChannelAsync(CHANNEL_ID, { name, importance: HIGH }).
 *     Musí proběhnout PŘED žádostí o oprávnění (Android 13+ jinak dotaz nezobrazí).
 *  3. Pokud už oprávnění je (getPermissionsAsync().granted), vrátí true a nežádá znovu.
 *     Jinak zavolá requestPermissionsAsync() a vrátí jeho `granted`.
 *
 * sendNotices(notices) (předává se jako `notify` do checkAllAccounts):
 *  4. Pro každé oznámení, v pořadí, zavolá scheduleNotificationAsync s
 *     content { title, body } a trigger { channelId: CHANNEL_ID }
 *     (trigger bez času = okamžité doručení).
 *  5. Prázdné pole nedělá nic.
 *  6. Selže-li doručení, chyba se vyhodí dál (checkAccount pak nic neuloží).
 */
describe("notifier", () => {
    afterEach(() => {
        jest.resetAllMocks();
    });

    describe("setupNotifications", () => {
        it("nastaví handler, který ukáže oznámení i při otevřené aplikaci", async () => {
            (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });

            await setupNotifications();

            expect(Notifications.setNotificationHandler).toHaveBeenCalledTimes(1);
            const handler = (Notifications.setNotificationHandler as jest.Mock).mock
                .calls[0][0];
            const behavior = await handler.handleNotification();
            expect(behavior).toMatchObject({
                shouldShowBanner: true,
                shouldShowList: true,
            });
        });

        it("vytvoří kanál s vysokou důležitostí", async () => {
            (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });

            await setupNotifications();

            expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledTimes(1);
            expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
                CHANNEL_ID,
                expect.objectContaining({
                    name: expect.any(String),
                    importance: Notifications.AndroidImportance.HIGH,
                }),
            );
        });

        it("kanál vznikne dřív, než se žádá o oprávnění", async () => {
            (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });
            (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });

            await setupNotifications();

            const channelOrder = (Notifications.setNotificationChannelAsync as jest.Mock)
                .mock.invocationCallOrder[0];
            const requestOrder = (Notifications.requestPermissionsAsync as jest.Mock)
                .mock.invocationCallOrder[0];
            expect(channelOrder).toBeLessThan(requestOrder);
        });

        it("oprávnění už je -> vrátí true a znovu se neptá", async () => {
            (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });

            const result = await setupNotifications();

            expect(result).toBe(true);
            expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
        });

        it("oprávnění není a uživatel ho udělí -> vrátí true", async () => {
            (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });
            (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({ granted: true });

            const result = await setupNotifications();

            expect(result).toBe(true);
            expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
        });

        it("oprávnění není a uživatel ho odmítne -> vrátí false", async () => {
            (Notifications.getPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });
            (Notifications.requestPermissionsAsync as jest.Mock).mockResolvedValue({ granted: false });

            const result = await setupNotifications();

            expect(result).toBe(false);
        });
    });

    describe("sendNotices", () => {
        const notices: Notice[] = [
            { title: "Hodina zrušena", body: "po 19. 10.: hodina – Zrušeno" },
            { title: "Změna v rozvrhu", body: "čt 22. 10.: PRE – Přidáno do rozvrhu" },
        ];

        it("pošle každé oznámení okamžitě do kanálu, v pořadí", async () => {
            (Notifications.scheduleNotificationAsync as jest.Mock).mockResolvedValue("id");

            await sendNotices(notices);

            expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
            expect(Notifications.scheduleNotificationAsync).toHaveBeenNthCalledWith(1, {
                content: { title: notices[0].title, body: notices[0].body },
                trigger: { channelId: CHANNEL_ID },
            });
            expect(Notifications.scheduleNotificationAsync).toHaveBeenNthCalledWith(2, {
                content: { title: notices[1].title, body: notices[1].body },
                trigger: { channelId: CHANNEL_ID },
            });
        });

        it("prázdné pole -> nic se neodešle", async () => {
            await sendNotices([]);

            expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
        });

        it("doručení selže -> chyba se vyhodí", async () => {
            (Notifications.scheduleNotificationAsync as jest.Mock).mockRejectedValue(
                new Error("oznámení nejde zobrazit"),
            );

            await expect(sendNotices(notices)).rejects.toThrow("oznámení nejde zobrazit");
        });
    });
});
