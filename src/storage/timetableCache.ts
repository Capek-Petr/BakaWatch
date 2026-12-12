import { BakaTimetable, isBakaTimetable } from "@/baka/bakalari-types";
import { parseJsonSafe } from "@/utils/json";
import AsyncStorage from "@react-native-async-storage/async-storage";

export async function saveWeek(
    accountId: string,
    weekDate: string,
    timetable: BakaTimetable,
): Promise<void> {
    await AsyncStorage.setItem(
        `week:${accountId}:${weekDate}`,
        JSON.stringify(timetable),
    );
}

export async function loadWeek(
    accountId: string,
    weekDate: string,
): Promise<BakaTimetable | null> {
    const value = await AsyncStorage.getItem(`week:${accountId}:${weekDate}`);

    if (value === null) return null;

    const parsed = parseJsonSafe<unknown>(value);
    if (!parsed || !isBakaTimetable(parsed)) return null;
    return parsed;
}

export async function deleteAccountWeeks(accountId: string): Promise<void> {
    const keys = await AsyncStorage.getAllKeys();
    const prefix = `week:${accountId}:`;
    const keysToRemove = keys.filter((k) => k.startsWith(prefix));
    if (keysToRemove.length === 0) return;
    await AsyncStorage.multiRemove(keysToRemove);
}
