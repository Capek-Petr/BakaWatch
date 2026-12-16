/**
 * Normalizace adresy školy zadané uživatelem.
 *
 * Uživatel adresu často zkopíruje z prohlížeče. normalizeBaseUrl z ní udělá
 * baseUrl, ke kterému klient přidává "/api/login" a "/api/3/...". Když adresa
 * použít nejde, vrátí null.
 *
 * Pravidla:
 * - okraje se ořežou, prázdný vstup → null
 * - bez schématu se doplní "https://"; jiné schéma než https → null
 *   (heslo by šlo po síti nešifrovaně)
 * - schéma a host malými písmeny, cesta beze změny
 * - host musí obsahovat tečku a nesmí obsahovat mezery, port je povolený
 * - query a fragment se zahodí
 * - cesta se uřízne od segmentu "login" nebo "next" (stránky webu Bakalářů,
 *   ne kořen instalace), jiná cesta (např. "/bakaweb") zůstane
 * - výsledek nikdy nekončí lomítkem
 */

export function normalizeBaseUrl(raw: string): string | null {
    let value = raw.trim();

    if (!value) return null;

    // Doplnění schématu, pokud chybí
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(value)) {
        value = `https://${value}`;
    }

    // Povolené je pouze HTTPS
    if (!/^https:\/\//i.test(value)) return null;

    // Oddělení hostu a původní cesty
    const match = /^https:\/\/([^/?#]+)([^?#]*)/i.exec(value);

    if (!match) return null;

    const [, authority, pathname] = match;

    // Kontrola mezer, přihlašovacích údajů a zpětných lomítek
    if (/\s|@/.test(authority)) return null;
    if (/\\/.test(authority + pathname)) return null;

    try {
        const url = new URL(value);

        // Validace hostu a schématu
        if (url.protocol !== "https:") return null;
        if (!url.hostname.includes(".")) return null;

        // Odstranění segmentu login nebo next a všeho za ním
        const path = pathname
            .split(/\/(?:login|next)(?=\/|$)/i)[0]
            .replace(/\/+$/, "");

        return `https://${url.host.toLowerCase()}${path}`;
    } catch {
        return null;
    }
}
