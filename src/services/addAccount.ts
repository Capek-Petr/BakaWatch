/**
 * Přidání účtu: ověření přihlášením a uložení.
 *
 * addAccountWithLogin:
 * - baseUrl projde normalizeBaseUrl, neplatná adresa → BakaError("invalid-url")
 * - username se ořeže, heslo zůstane beze změny; prázdné → "invalid-credentials"
 *   bez volání login (zbytečný požadavek, riziko zablokování účtu)
 * - po úspěšném login se pro stejné baseUrl + username použije id
 *   existujícího účtu (opětovné přihlášení), jinak nové id
 * - prázdný název školy nahradí host z baseUrl
 * - pořadí: nejdřív saveCredentials, pak addAccount, aby úloha na pozadí
 *   nikdy nenašla účet bez přihlašovacích údajů
 * - když selže addAccount u nového účtu, údaje se smažou a chyba jde dál
 *
 * classifyLoginFailure převede chybu na druh pro hlášku v UI
 * (LOGIN_ERROR_MESSAGES): chyby serveru ("server", "not-found",
 * "invalid-response") → "wrong-server", neznámé → "unknown".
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
    // vlastní jméno se novým přihlášením neztratí
    if (existingAccount?.displayName !== undefined)
        meta.displayName = existingAccount.displayName;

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
