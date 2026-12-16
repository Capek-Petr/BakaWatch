import { normalizeBaseUrl } from "../baseUrl";

/**
 * Testy pro src/baka/baseUrl.ts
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
describe("normalizeBaseUrl", () => {
    it.each([
        ["https://skola.bakalari.cz", "https://skola.bakalari.cz"],
        ["skola.bakalari.cz", "https://skola.bakalari.cz"],
        ["  https://skola.bakalari.cz/  ", "https://skola.bakalari.cz"],
        ["https://skola.bakalari.cz///", "https://skola.bakalari.cz"],
        ["HTTPS://Skola.Bakalari.CZ", "https://skola.bakalari.cz"],
        ["https://skola.cz/bakaweb", "https://skola.cz/bakaweb"],
        ["https://skola.cz/BakaWeb/", "https://skola.cz/BakaWeb"],
        ["https://skola.cz:8443", "https://skola.cz:8443"],
        ["https://skola.cz:8443/bakaweb/", "https://skola.cz:8443/bakaweb"],
    ])("%p → %p", (raw, expected) => {
        expect(normalizeBaseUrl(raw)).toBe(expected);
    });

    it.each([
        ["https://skola.bakalari.cz/login", "https://skola.bakalari.cz"],
        ["https://skola.bakalari.cz/Login/", "https://skola.bakalari.cz"],
        ["https://skola.cz/bakaweb/login", "https://skola.cz/bakaweb"],
        ["https://skola.bakalari.cz/next/rozvrh.aspx", "https://skola.bakalari.cz"],
        ["https://skola.cz/bakaweb/next/dash.aspx?x=1", "https://skola.cz/bakaweb"],
        ["skola.bakalari.cz/login?ReturnUrl=%2fnext%2f", "https://skola.bakalari.cz"],
    ])("zkopírovaná stránka webu %p → %p", (raw, expected) => {
        expect(normalizeBaseUrl(raw)).toBe(expected);
    });

    it.each([
        ["https://skola.bakalari.cz?x=1", "https://skola.bakalari.cz"],
        ["https://skola.bakalari.cz/#top", "https://skola.bakalari.cz"],
        ["https://skola.cz/bakaweb/?a=b#c", "https://skola.cz/bakaweb"],
    ])("zahodí query a fragment: %p → %p", (raw, expected) => {
        expect(normalizeBaseUrl(raw)).toBe(expected);
    });

    it("cestu, která jen obsahuje 'login' nebo 'next', neusekne", () => {
        expect(normalizeBaseUrl("https://skola.cz/loginy")).toBe("https://skola.cz/loginy");
        expect(normalizeBaseUrl("https://skola.cz/nextgen")).toBe("https://skola.cz/nextgen");
    });

    it.each([
        [""],
        ["   "],
        ["https://"],
        ["https:///login"],
        ["http://skola.bakalari.cz"],
        ["HTTP://skola.bakalari.cz"],
        ["ftp://skola.bakalari.cz"],
        ["localhost"],
        ["https://localhost"],
        ["skola .bakalari.cz"],
        ["https://skola bakalari.cz"],
    ])("neplatná adresa %p → null", (raw) => {
        expect(normalizeBaseUrl(raw)).toBeNull();
    });
});
