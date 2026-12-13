import { BakaSubject } from "@/baka/bakalari-types";
import { addDays, mondayOf } from "@/baka/dates";
import { DiffEvent, diffTimetable } from "@/baka/diff";
import { buildNotices, buildSubjectLookup, Notice } from "@/baka/eventText";
import { normalizeTimetable } from "@/baka/timetable";
import { AccountMeta } from "@/storage/accountList";
import { loadWeek, saveWeek } from "@/storage/timetableCache";
import { fetchWeekForAccount } from "./timetableService";

/*

Týdny: 
    monday = mondayOf(today), potom týdny addDays(monday, -7), monday, addDays(monday, 7), v tomto pořadí. 
    Pro každý zavolej fetchWeekForAccount(account, weekDate) a loadWeek(account.id, weekDate).
První stažení: 
    když loadWeek vrátí null, nedělej diff a nic neoznamuj. Jen si týden zapamatuj k uložení.
Diff: 
    jinak diffTimetable(normalizeTimetable(předchozí), normalizeTimetable(nový), today). 
    Události ze všech tří týdnů nasbírej do jednoho pole a až potom zavolej jednou buildNotices. 
    Slovník předmětů buildSubjectLookup postav ze Subjects stažených týdnů.
    notify zavolej jen když je oznámení aspoň jedno.
Ukládání: 
    teprve po úspěšném notify ulož všechny tři týdny přes saveWeek. 
    Ulož je vždy, i když se nic nezměnilo.
Chyby: 
    selže-li stažení některého týdne nebo notify, chyba se vyhodí dál a nic se neuloží ani neoznámí. 
    Je to cílené: příští běh zkusí všechno znovu a změna se neztratí.

*/

export async function checkAccount(
    account: AccountMeta,
    today: string, // místní datum "YYYY-MM-DD"
    notify: (notices: Notice[]) => Promise<void>,
): Promise<void> {
    const monday = mondayOf(today);

    const cachedLastWeekTimetable = await loadWeek(
        account.id,
        addDays(monday, -7),
    );
    const cachedThisWeekTimetable = await loadWeek(account.id, monday);
    const cachedNextWeekTimetable = await loadWeek(
        account.id,
        addDays(monday, 7),
    );

    const lastWeekTimetable = await fetchWeekForAccount(
        account,
        addDays(monday, -7),
    );
    const thisWeekTimetable = await fetchWeekForAccount(account, monday);
    const nextWeekTimetable = await fetchWeekForAccount(
        account,
        addDays(monday, 7),
    );

    const events: DiffEvent[] = [];

    if (cachedLastWeekTimetable !== null) {
        diffTimetable(
            normalizeTimetable(cachedLastWeekTimetable),
            normalizeTimetable(lastWeekTimetable),
            today,
        ).forEach((v, _) => {
            events.push(v);
        });
    }

    if (cachedThisWeekTimetable !== null) {
        diffTimetable(
            normalizeTimetable(cachedThisWeekTimetable),
            normalizeTimetable(thisWeekTimetable),
            today,
        ).forEach((v, _) => {
            events.push(v);
        });
    }

    if (cachedNextWeekTimetable !== null) {
        diffTimetable(
            normalizeTimetable(cachedNextWeekTimetable),
            normalizeTimetable(nextWeekTimetable),
            today,
        ).forEach((v, _) => {
            events.push(v);
        });
    }

    const subjects: BakaSubject[] = [
        ...lastWeekTimetable.Subjects,
        ...thisWeekTimetable.Subjects,
        ...nextWeekTimetable.Subjects,
    ];

    const notices = buildNotices(events, buildSubjectLookup(subjects));

    if (notices.length > 0){
        await notify(notices);
    }


    await saveWeek(account.id, addDays(monday, -7), lastWeekTimetable);
    await saveWeek(account.id, monday, thisWeekTimetable);
    await saveWeek(account.id, addDays(monday, 7), nextWeekTimetable);
}
