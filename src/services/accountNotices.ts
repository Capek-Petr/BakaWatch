/**
 * Jméno účtu v oznámeních.
 *
 * Při více účtech dostane titulek oznámení na začátek jméno účtu
 * ("Capek76231: Hodina zrušena"), aby bylo poznat, kterého účtu se týká.
 * Když mají dva účty stejné jméno (různé školy), přidá se škola:
 * "novak (SPŠ): ...". Při jediném účtu notifierForAccount vrací notify
 * beze změny.
 */

import type { Notice } from "@/baka/eventText";
import type { AccountMeta } from "@/storage/accountList";

export function accountLabel(
    account: AccountMeta,
    accounts: AccountMeta[],
): string {
    if (accounts.filter((acc) => acc.username === account.username).length > 1) {
        return `${account.username} (${account.schoolName})`;
    }
    return account.username;
}

export function labelNotices(notices: Notice[], label: string): Notice[] {
    const output: Notice[] = [];
    notices.forEach((notice) => {
        output.push({ title: `${label}: ${notice.title}`, body: notice.body });
    });
    return output;
}

export function notifierForAccount(
    account: AccountMeta,
    accounts: AccountMeta[],
    notify: (notices: Notice[]) => Promise<void>,
): (notices: Notice[]) => Promise<void> {
    if (accounts.length <= 1) return notify;
    return (notices) => notify(labelNotices(notices, accountLabel(account, accounts)));
}
