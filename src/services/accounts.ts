/**
 * Výběr účtu a úplné smazání účtu.
 *
 * Vybraný účet je id uložené v AsyncStorage pod klíčem SELECTED_ACCOUNT_KEY.
 * Když uložené id chybí nebo patří smazanému účtu, vybere se první účet
 * seznamu.
 *
 * deleteAccountCompletely nejdřív odebere účet ze seznamu, aby ho úloha na
 * pozadí už nenašla. Pak smaže přihlašovací údaje, uložené týdny a případně
 * i výběr účtu. Tyto kroky proběhnou všechny i při chybě jednoho z nich
 * (heslo nesmí zůstat kvůli chybě v cache) a nakonec se vyhodí první chyba.
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

import type { AccountMeta } from "@/storage/accountList";
import { listAccounts, removeAccount } from "@/storage/accountList";
import { deleteCredentials } from "@/storage/accountStorage";
import { deleteAccountWeeks } from "@/storage/timetableCache";

export const SELECTED_ACCOUNT_KEY = "selectedAccountId";

export function pickSelectedAccount(
    accounts: AccountMeta[],
    savedId: string | null,
): AccountMeta | null {
    let acc = accounts.find((acc) => acc.id === savedId);
    if (acc) return acc;
    return accounts[0] ?? null;
}

export async function getSelectedAccount(): Promise<AccountMeta | null> {
    let accounts = await listAccounts();
    let id = await AsyncStorage.getItem(SELECTED_ACCOUNT_KEY);
    return pickSelectedAccount(accounts, id);
}

export async function selectAccount(accountId: string): Promise<void> {
    await AsyncStorage.setItem(SELECTED_ACCOUNT_KEY, accountId);
}

export async function deleteAccountCompletely(
    accountId: string,
): Promise<void> {
    let firstError: unknown = null;
    await removeAccount(accountId);
    try {
        await deleteCredentials(accountId);
    } catch (e) {
        firstError ??= e;
    }
    try {
        await deleteAccountWeeks(accountId);
    } catch (e) {
        firstError ??= e;
    }
    try {
        if ((await AsyncStorage.getItem(SELECTED_ACCOUNT_KEY)) === accountId)
            await AsyncStorage.removeItem(SELECTED_ACCOUNT_KEY);
    } catch (e) {
        firstError ??= e;
    }
    if (firstError !== null) throw firstError;
}
