import type { BakaSubject } from "./bakalari-types";
import type { DiffEvent } from "./diff";
import { resolveDisplaySubjectId } from "./diff";

/** Oznámení připravené k odeslání jako push/local notifikace. */
export interface Notice {
    title: string;
    body: string;
}

export interface SubjectLookup {
    /** Vrátí zkratku předmětu podle SubjectId, nebo undefined, pokud není známá. */
    (subjectId: string | null): string | undefined;
}

/** Vytvoří SubjectLookup ze seznamu předmětů z odpovědi API. */
export function buildSubjectLookup(subjects: BakaSubject[]): SubjectLookup {
    const byId = new Map(subjects.map((s) => [s.Id, s.Abbrev]));
    return (subjectId) =>
        subjectId === null ? undefined : byId.get(subjectId);
}

const DAY_FORMAT = new Intl.DateTimeFormat("cs-CZ", {
    weekday: "short",
    day: "numeric",
    month: "numeric",
});

function formatDate(date: string): string {
    // date je "YYYY-MM-DD"; sestavíme Date v poledne, abychom se vyhnuli
    // posunu o den kvůli časové zóně při formátování.
    const [year, month, day] = date.split("-").map(Number);
    return DAY_FORMAT.format(new Date(year, month - 1, day, 12));
}

function subjectLabel(subjectId: string | null, lookup: SubjectLookup): string {
    if (subjectId === null) return "hodina";
    return lookup(subjectId) ?? subjectId;
}

/**
 * Vrátí jednořádkový popis jedné diff události, lidsky čitelný, v češtině.
 */
export function describeEvent(event: DiffEvent, lookup: SubjectLookup): string {
    const when = formatDate(event.date);

    switch (event.type) {
        case "lesson-changed": {
            const subjectId = resolveDisplaySubjectId(
                event.current,
                event.previous,
            );
            const subject = subjectLabel(subjectId, lookup);
            const change = event.current.Change;
            const description = change?.Description ?? "změna";
            return `${when}: ${subject} – ${description}`;
        }
        case "lesson-restored": {
            const subject = subjectLabel(event.current.SubjectId, lookup);
            return `${when}: ${subject} – zpět podle rozvrhu`;
        }
        case "day-changed": {
            return `${when}: změna dne (${event.previousDayType} → ${event.currentDayType})`;
        }
    }
}

const MERGE_THRESHOLD = 4;

/**
 * Sestaví seznam oznámení z diff událostí. Pokud je událostí 4 nebo víc,
 * sloučí je do jednoho souhrnného oznámení místo zahlcení notifikacemi;
 * jinak vytvoří oznámení pro každou událost zvlášť.
 */
export function buildNotices(
    events: DiffEvent[],
    lookup: SubjectLookup,
): Notice[] {
    if (events.length === 0) return [];

    if (events.length >= MERGE_THRESHOLD) {
        const body = events
            .map((event) => describeEvent(event, lookup))
            .join("\n");
        return [
            {
                title: `Rozvrh: ${events.length} změn`,
                body,
            },
        ];
    }

    return events.map((event) => ({
        title: noticeTitle(event),
        body: describeEvent(event, lookup),
    }));
}

function noticeTitle(event: DiffEvent): string {
    switch (event.type) {
        case "lesson-changed":
            return event.current.Change?.ChangeType === "Canceled"
                ? "Hodina zrušena"
                : "Změna v rozvrhu";
        case "lesson-restored":
            return "Změna zrušena";
        case "day-changed":
            return "Změna dne";
    }
}
