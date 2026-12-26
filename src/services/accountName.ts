/**
 * Vlastní jméno účtu.
 *
 * Účet může mít nepovinné displayName, které se ukazuje místo
 * přihlašovacího jména. normalizeDisplayName upraví text z políčka
 * (okraje, mezery, nejvýš 30 znaků), prázdný text znamená jméno zrušit.
 */

import type { AccountMeta } from "@/storage/accountList";

export const MAX_DISPLAY_NAME_LENGTH = 30;

export function normalizeDisplayName(input: string): string | null {
    const collapsed = input.trim().replace(/\s+/g, " ");
    if (collapsed === "") return null;
    // Array.from počítá znaky, ne UTF-16 jednotky (emoji má délku 2)
    const chars = Array.from(collapsed);
    if (chars.length <= MAX_DISPLAY_NAME_LENGTH) return collapsed;
    return chars.slice(0, MAX_DISPLAY_NAME_LENGTH).join("").trimEnd();
}

export function accountDisplayName(account: AccountMeta): string {
    const name = account.displayName;
    return name !== undefined && name.trim() !== "" ? name : account.username;
}
