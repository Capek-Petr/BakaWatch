export function isValidDate(date: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
    const d = new Date(date);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
}

export function mondayOf(date: string): string {
    if (!isValidDate(date)) {
        throw new Error(`Neplatný formát data: ${date}`);
    }
    const d = new Date(date);
    const day = d.getUTCDay();
    d.setUTCDate(d.getUTCDate() - ((day + 6) % 7));
    return d.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
    if (!isValidDate(date)) {
        throw new Error(`Neplatný formát data: ${date}`);
    }

    if (!Number.isInteger(days)) {
        throw new Error(`Neceločíselný počet dní: ${days}`);
    }

    const result = new Date(date);
    result.setUTCDate(result.getUTCDate() + days);
    return result.toISOString().slice(0, 10);
}
