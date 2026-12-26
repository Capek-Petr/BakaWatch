import { parseJsonSafe } from "@/utils/json";
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface AccountMeta {
    id: string; // accountId, generuješ při přidání účtu
    username: string;
    schoolName: string;
    baseUrl: string;
    displayName?: string; // vlastní jméno, bez něj se ukazuje username
}

function isAccountMeta(meta: unknown): meta is AccountMeta {
    if (typeof meta !== "object" || meta === null) return false;
    const obj = meta as Record<string, unknown>;
    return (
        typeof obj.id === "string" &&
        typeof obj.username === "string" &&
        typeof obj.schoolName === "string" &&
        typeof obj.baseUrl === "string" &&
        (obj.displayName === undefined || typeof obj.displayName === "string")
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

/**
 * Nastaví vlastní jméno účtu, null ho zruší (pole se z účtu odstraní).
 * Jméno se uloží tak, jak přišlo, upravuje ho volající
 * (normalizeDisplayName). Pořadí účtů se nemění. Neznámé id nic nedělá.
 */
export async function renameAccount(
    accountId: string,
    displayName: string | null,
): Promise<void> {
    const accounts = await listAccounts();
    if (!accounts.some((a) => a.id === accountId)) return;

    const updated = accounts.map((a) => {
        if (a.id !== accountId) return a;
        const copy: AccountMeta = { ...a };
        if (displayName === null) delete copy.displayName;
        else copy.displayName = displayName;
        return copy;
    });
    await AsyncStorage.setItem("accounts", JSON.stringify(updated));
}
