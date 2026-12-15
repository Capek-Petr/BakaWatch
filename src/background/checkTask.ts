import { sendNotices } from "@/notifications/notifier";
import { checkAllAccounts, CheckAllResult } from "@/services/checkAllAccounts";
import * as BackgroundTask from "expo-background-task";
import * as TaskManager from "expo-task-manager";

export const TASK_NAME = "bakawatch-check";

export function todayLocal(now: Date = new Date()): string {
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
}

export async function runCheck(now: Date = new Date()): Promise<CheckAllResult> {
    return checkAllAccounts(todayLocal(now), sendNotices);
}

TaskManager.defineTask(TASK_NAME, async () => {
    try {
        const result = await runCheck();
        return result.failed.length === 0
            ? BackgroundTask.BackgroundTaskResult.Success
            : BackgroundTask.BackgroundTaskResult.Failed;
    } catch {
        return BackgroundTask.BackgroundTaskResult.Failed;
    }
});

export async function registerBackgroundCheck(): Promise<void> {
    if (await TaskManager.isTaskRegisteredAsync(TASK_NAME)) return;
    await BackgroundTask.registerTaskAsync(TASK_NAME, { minimumInterval: 15 });
}