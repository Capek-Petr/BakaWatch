import { parseJsonSafe } from "@/utils/json";
import * as SecureStore from "expo-secure-store";

export interface StoredCredentials {
    password: string;
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
}

export function isStoredCredentials(
    value: unknown,
): value is StoredCredentials {
    if (typeof value !== "object" || value === null) return false;
    const obj = value as Record<string, unknown>;
    return (
        typeof obj.password === "string" &&
        typeof obj.accessToken === "string" &&
        typeof obj.refreshToken === "string" &&
        typeof obj.expiresAt === "number"
    );
}

/**
 * Může vyhodit chybu ze SecureStore (např. na zařízeních s přísnějším limitem
 * velikosti hodnoty) — volající (přihlašovací flow) má na to reagovat chybovou
 * hláškou, appka nesmí spadnout.
 */
export async function saveCredentials(
    accountId: string,
    creds: StoredCredentials,
): Promise<void> {
    await SecureStore.setItemAsync(
        `credentials.${accountId}`,
        JSON.stringify(creds),
    );
}
export async function loadCredentials(
    accountId: string,
): Promise<StoredCredentials | null> {
    const value = await SecureStore.getItemAsync(`credentials.${accountId}`);

    if (value === null) return null;

    const parsed = parseJsonSafe<unknown>(value);
    if (!parsed || !isStoredCredentials(parsed)) return null;
    return parsed;
}

export async function deleteCredentials(accountId: string): Promise<void> {
    await SecureStore.deleteItemAsync(`credentials.${accountId}`);
}
