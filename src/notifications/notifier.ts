import { Notice } from "@/baka/eventText";
import {
    AndroidImportance,
    getPermissionsAsync,
    requestPermissionsAsync,
    scheduleNotificationAsync,
    setNotificationChannelAsync,
    setNotificationHandler,
} from "expo-notifications";

export const CHANNEL_ID: string = "schedule-changes"; // id kanálu, např. "schedule-changes"

/*
setupNotifications() se volá z UI při startu aplikace, nikdy z background tasku. Dotaz na oprávnění se smí ukázat jen v popředí.

    Zavolá setNotificationHandler. 
    Handler vrací shouldShowBanner: true a shouldShowList: true. 
    Přidej i shouldPlaySound: false a shouldSetBadge: false.

    Vytvoří kanál přes setNotificationChannelAsync(CHANNEL_ID, { name, importance: AndroidImportance.HIGH }). 
    Musí to být před žádostí o oprávnění, protože na Androidu 13+ se jinak dotaz nezobrazí.
    Zavolá getPermissionsAsync(). 
        Když je granted, vrátí true a už se neptá. 
        Jinak vrátí granted z requestPermissionsAsync().

sendNotices(notices) se předává jako notify do checkAllAccounts.

    Pro každé oznámení v pořadí zavolá scheduleNotificationAsync({ content: { title, body }, trigger: { channelId: CHANNEL_ID } }).
    Prázdné pole nedělá nic.
    Chybu při doručení nechytej. 
    checkAccount díky tomu nic neuloží a oznámení se zkusí příště znovu.
*/

export async function setupNotifications(): Promise<boolean> {
    setNotificationHandler({
        handleNotification: async () => ({
            shouldPlaySound: false,
            shouldSetBadge: false,
            shouldShowBanner: true,
            shouldShowList: true,
        }),
    });

    await setNotificationChannelAsync(CHANNEL_ID, {
        name: "Změny v rozvrhu",
        importance: AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#FF231F7C",
    });

    const { granted } = await getPermissionsAsync();
    if (granted) return true;

    const { granted: requested } = await requestPermissionsAsync();
    return requested;
}

export async function sendNotices(notices: Notice[]): Promise<void> {
    for (const notice of notices) {
        await scheduleNotificationAsync({
            content: { title: notice.title, body: notice.body },
            trigger: { channelId: CHANNEL_ID },
        });
    }
}
