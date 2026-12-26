import { Notice } from "@/baka/eventText";
import { listAccounts } from "@/storage/accountList";
import { notifierForAccount } from "./accountNotices";
import { checkAccount } from "./checkAccount";

export interface CheckAllResult {
    ok: string[]; // id účtů, které prošly
    failed: { accountId: string; error: unknown }[];
}

export async function checkAllAccounts(
    today: string, // místní datum "YYYY-MM-DD"
    notify: (notices: Notice[]) => Promise<void>,
): Promise<CheckAllResult> {
    const accounts = await listAccounts();

    const result: CheckAllResult = { ok: [], failed: [] };

    for (const account of accounts) {
        try {
            await checkAccount(
                account,
                today,
                notifierForAccount(account, accounts, notify),
            );
            result.ok.push(account.id);
        } catch (err) {
            result.failed.push({ accountId: account.id, error: err });
        }
    }

    return result;
}
