/**
 * Jméno účtu v oznámeních.
 *
 * Při více účtech dostane titulek oznámení na začátek jméno účtu
 * ("Capek76231: Hodina zrušena"), aby bylo poznat, kterého účtu se týká.
 * Když mají dva účty stejné jméno (různé školy), přidá se škola:
 * "novak (SPŠ): ...". Jménem se myslí zobrazované jméno
 * (accountDisplayName), tedy vlastní jméno účtu, pokud ho má. Při jediném
 * účtu notifierForAccount vrací notify beze změny.
 */

import type { Notice } from "@/baka/eventText";
import type { AccountMeta } from "@/storage/accountList";
import { accountDisplayName } from "./accountName";

export function accountLabel(
    account: AccountMeta,
    accounts: AccountMeta[],
): string {
    const name = accountDisplayName(account);
    if (accounts.filter((acc) => accountDisplayName(acc) === name).length > 1) {
        return `${name} (${account.schoolName})`;
    }
    return name;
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
