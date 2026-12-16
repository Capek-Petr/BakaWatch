/**
 * Zadání: src/baka/baseUrl.ts
 *
 *   export function normalizeBaseUrl(raw: string): string | null
 *
 * Uživatel zadá adresu školy ručně (dokud nebude hotový výběr školy), často ji
 * zkopíruje z prohlížeče. Funkce z ní udělá baseUrl, ke kterému klient přidává
 * "/api/login" a "/api/3/...". Vrací null, když adresa použít nejde.
 *
 * 1. Okraje se ořežou (trim). Prázdný vstup vrátí null.
 * 2. Bez schématu se doplní "https://".
 * 3. Povolené je jen https. "http://" a jiná schémata vrátí null, protože
 *    heslo by šlo po síti nešifrovaně.
 * 4. Schéma a host se převedou na malá písmena, cesta zůstane, jak je.
 * 5. Host musí obsahovat tečku a nesmí obsahovat mezery. Port je povolený.
 * 6. Query (?...) a fragment (#...) se zahodí.
 * 7. Z cesty se odstraní všechno od segmentu "login" nebo "next" dál
 *    (bez ohledu na velikost písmen), protože to jsou stránky webu Bakalářů,
 *    ne kořen instalace. Ostatní cesta (např. "/bakaweb") zůstane.
 * 8. Výsledek nikdy nekončí lomítkem.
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
