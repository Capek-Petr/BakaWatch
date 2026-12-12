import { parseJsonSafe } from "@/utils/json";
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface AccountMeta {
    id: string; // accountId, generuješ při přidání účtu
    username: string;
    schoolName: string;
    baseUrl: string;
}

function isAccountMeta(meta: unknown): meta is AccountMeta {
    if (typeof meta !== "object" || meta === null) return false;
    const obj = meta as Record<string, unknown>;
    return (
        typeof obj.id === "string" &&
        typeof obj.username === "string" &&
        typeof obj.schoolName === "string" &&
        typeof obj.baseUrl === "string"
    );
}

export async function listAccounts(): Promise<AccountMeta[]> {
    const rawAccounts = await AsyncStorage.getItem("accounts");
    if (rawAccounts === null) return [];
    const parsed = parseJsonSafe<unknown>(rawAccounts);
    if (!Array.isArray(parsed) || !parsed.every(isAccountMeta)) return [];
    return parsed;
}

export async function addAccount(meta: AccountMeta): Promise<void> {
    const accounts = (await listAccounts()).filter((a) => a.id !== meta.id);
    accounts.push(meta);
    await AsyncStorage.setItem("accounts", JSON.stringify(accounts));
}

export async function removeAccount(accountId: string): Promise<void> {
    const accounts = await listAccounts();
    await AsyncStorage.setItem(
        "accounts",
        JSON.stringify(accounts.filter((e) => e.id !== accountId)),
    );
}
