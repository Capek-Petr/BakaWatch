/**
 * Zadání: src/services/addAccount.ts
 *
 * Do BakaErrorCode v bakalariClient.ts přibude kód "invalid-url".
 *
 *   export interface NewAccountInput {
 *       baseUrl: string;     // jak ho zadal uživatel, projde normalizeBaseUrl
 *       username: string;
 *       password: string;
 *       schoolName: string;  // může být prázdné
 *   }
 *
 *   export async function addAccountWithLogin(
 *       input: NewAccountInput,
 *       newId: () => string = <výchozí generátor>,
 *   ): Promise<AccountMeta>
 *
 * 1. baseUrl projde normalizeBaseUrl. Když vrátí null, vyhodí
 *    BakaError("invalid-url") a nic dalšího nevolá.
 * 2. username se ořeže (trim), heslo se NEMĚNÍ (může obsahovat mezery).
 *    Prázdné username nebo heslo vyhodí BakaError("invalid-credentials")
 *    bez volání login (zbytečný požadavek, riziko zablokování účtu).
 * 3. Zavolá login(baseUrl, username, password). Chyba se vyhodí dál
 *    a nic se neuloží.
 * 4. Existuje-li už účet se stejným (normalizovaným) baseUrl a username,
 *    použije se jeho id: nový účet nevznikne, jen se přepíšou údaje
 *    (opětovné přihlášení po změně hesla). Jinak id = newId().
 * 5. schoolName se ořeže. Když je prázdné, použije se host z baseUrl
 *    (např. "skola.bakalari.cz").
 * 6. Pořadí: NEJDŘÍV saveCredentials(id, {password, ...tokeny}), POTOM
 *    addAccount(meta). Úloha na pozadí tak nikdy nenajde účet bez údajů.
 * 7. Když selže saveCredentials, addAccount se nevolá a chyba jde dál.
 * 8. Když selže addAccount u NOVÉHO účtu, zavolá se deleteCredentials(id)
 *    (úklid) a vyhodí se původní chyba. U existujícího účtu se údaje
 *    nemažou (účet v seznamu zůstává a nové údaje jsou platné).
 * 9. Vrátí uložené AccountMeta.
 * 10. Výchozí newId vrací neprázdné a pokaždé jiné řetězce.
 *
 *   export type LoginErrorKind =
 *       "invalid-url" | "invalid-credentials" | "network" | "timeout"
 *       | "wrong-server" | "unknown";
 *   export const LOGIN_ERROR_MESSAGES: Record<LoginErrorKind, string>  // česky
 *   export function classifyLoginFailure(err: unknown): LoginErrorKind
 *
 *   - BakaError "invalid-url", "invalid-credentials", "network", "timeout"
 *     → stejnojmenný druh,
 *   - BakaError "server", "not-found", "invalid-response" → "wrong-server"
 *     (na adrese neodpovídá server Bakalářů),
 *   - cokoli jiného (jiné kódy, chyba SecureStore, ne-Error) → "unknown".
 */

import { BakaError, login } from "@/baka/bakalariClient";
import { normalizeBaseUrl } from "@/baka/baseUrl";
import { AccountMeta, addAccount, listAccounts } from "@/storage/accountList";
import {
    deleteCredentials,
    saveCredentials,
    StoredCredentials,
} from "@/storage/accountStorage";
import { uuid } from "expo";

export type LoginErrorKind =
    | "invalid-url"
    | "invalid-credentials"
    | "network"
    | "timeout"
    | "wrong-server"
    | "unknown";
export const LOGIN_ERROR_MESSAGES: Record<LoginErrorKind, string> = {
    "invalid-url": "Neplatná adresa školy (musí být https).",
    "invalid-credentials": "Chybné uživatelské jméno či heslo",
    network: "Nepodařilo se připojit. Zkontroluj internet.",
    timeout: "Server školy neodpovídá, zkus to později.",
    "wrong-server": "Na této adrese není server Bakalářů.",
    unknown: "Něco se pokazilo, zkus to znovu.",
};
export function classifyLoginFailure(err: unknown): LoginErrorKind {
    if (!(err instanceof BakaError)) {
        return "unknown";
    }
    switch (err.code) {
        case "invalid-url":
        case "invalid-credentials":
        case "network":
        case "timeout":
            return err.code;
        case "server":
        case "not-found":
        case "invalid-response":
            return "wrong-server";
        default:
            return "unknown";
    }
}

export interface NewAccountInput {
    baseUrl: string; // jak ho zadal uživatel, projde normalizeBaseUrl
    username: string;
    password: string;
    schoolName: string; // může být prázdné
}

export async function addAccountWithLogin(
    input: NewAccountInput,
    newId: () => string = uuid.v4,
): Promise<AccountMeta> {
    const normalizedUrl = normalizeBaseUrl(input.baseUrl);
    if (normalizedUrl === null)
        throw new BakaError(
            "invalid-url",
            "Neplatná adresa školy (musí být https)",
        );

    const normalizedUsername = input.username.trim();

    if (!normalizedUsername || !input.password)
        throw new BakaError(
            "invalid-credentials",
            !normalizedUsername ? "Chybí uživatelské jméno" : "Chybí heslo",
        );

    const schoolName = input.schoolName.trim()
        ? input.schoolName.trim()
        : new URL(normalizedUrl).hostname;

    const tokens = await login(
        normalizedUrl,
        normalizedUsername,
        input.password,
    );

    const credentials: StoredCredentials = {
        password: input.password,
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresAt: tokens.expiresAt,
    };

    const accounts = await listAccounts();

    const existingAccount = accounts.find(
        (acc) =>
            normalizedUrl === acc.baseUrl &&
            normalizedUsername === acc.username,
    );

    const meta: AccountMeta = {
        id: existingAccount ? existingAccount.id : newId(),
        username: normalizedUsername,
        schoolName: schoolName,
        baseUrl: normalizedUrl,
    };

    await saveCredentials(meta.id, credentials);

    try {
        await addAccount(meta);
    } catch (err) {
        if (!existingAccount)
            try {
                await deleteCredentials(meta.id);
            } catch {}
        throw err;
    }

    return meta;
}
