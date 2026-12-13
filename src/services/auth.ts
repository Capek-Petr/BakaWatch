import {
    BakaError,
    BakaErrorCode,
    login,
    refresh,
} from "@/baka/bakalariClient";
import { AccountMeta } from "@/storage/accountList";
import { loadCredentials, saveCredentials } from "@/storage/accountStorage";

const REFRESH_FALLBACK_CODES: BakaErrorCode[] = [
    "refresh-token-invalid",
    "refresh-token-reused",
    "invalid-grant",
];

const EXPIRY_MARGIN_MS = 60_000

export async function getValidAccessToken(
    account: AccountMeta,
    options: { forceRefresh?: boolean } = {},
): Promise<string> {
    const credentials = await loadCredentials(account.id);
    if (credentials === null)
        throw new BakaError("no-credentials", "Chybí přihlašovací údaje");

    if (!options.forceRefresh && credentials.expiresAt - EXPIRY_MARGIN_MS > Date.now())
        return credentials.accessToken;

    let tokens: Awaited<ReturnType<typeof login>>;
    try {
        tokens = await refresh(account.baseUrl, credentials.refreshToken);
    } catch (err) {
        if (
            !(err instanceof BakaError) ||
            !REFRESH_FALLBACK_CODES.includes(err.code)
        ) {
            throw err;
        }
        tokens = await login(
            account.baseUrl,
            account.username,
            credentials.password,
        );
    }

    await saveCredentials(account.id, {
        password: credentials.password,
        ...tokens,
    });
    return tokens.accessToken;
}
