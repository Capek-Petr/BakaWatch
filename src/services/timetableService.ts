import { AccountMeta } from "@/storage/accountList";
import { getValidAccessToken } from "./auth";
import { BakaError, fetchWeek } from "@/baka/bakalariClient";
import { BakaTimetable } from "@/baka/bakalari-types";

export async function fetchWeekForAccount(account: AccountMeta, weekDate: string): Promise<BakaTimetable> {
    const token = await getValidAccessToken(account)

    try {
        return await fetchWeek(account.baseUrl, token, weekDate)
    } catch (err){
        if (err instanceof BakaError && err.code === "unauthorized"){
            const token = await getValidAccessToken(account, {forceRefresh: true})
            return await fetchWeek(account.baseUrl, token, weekDate)
        }
        throw err
    }
}