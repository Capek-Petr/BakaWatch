import { parseJsonSafe } from "../utils/json";
import { BakaTimetable } from "./bakalari-types";

const CLIENT_ID = "ANDR";

export type BakaErrorCode =
    | "network"
    | "timeout"
    | "not-found"
    | "invalid-response"
    | "server"
    | "unauthorized"
    | "invalid-credentials"
    | "refresh-token-invalid"
    | "refresh-token-reused"
    | "invalid-grant";

interface BakaTokenResponse {
    access_token: string;
    refresh_token: string;
    token_type: string;
    expires_in: number;
    "bak:UserId"?: string;
    "bak:ApiVersion"?: string;
    // id_token, scope — nepotřebujeme, ale můžou tam být
}

interface BakaErrorResponse {
    error: string; // např. "invalid_grant"
    error_description: string; // "Špatný login nebo heslo"
}

export class BakaError extends Error {
    constructor(
        public code: BakaErrorCode,
        message: string,
        public cause?: unknown,
    ) {
        super(message);
    }
}

export class BakaHttpResponse {
    constructor(
        public status: number,
        public text: string,
    ) {}
}

export async function fetchText(
    url: string,
    init: RequestInit = {},
    timeoutMs: number = 10000,
): Promise<BakaHttpResponse> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
        controller.abort();
    }, timeoutMs);

    // Pokud volající předal vlastní signal v init, sloučíme je (Node 20+ / moderní prohlížeče)
    const signal = init.signal
        ? AbortSignal.any([init.signal, controller.signal])
        : controller.signal;

    try {
        const response = await fetch(url, { ...init, signal });
        const text = await response.text();
        return new BakaHttpResponse(response.status, text);
    } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
            throw new BakaError("timeout", "Request timed out", err);
        }
        throw new BakaError("network", "Network request failed", err);
    } finally {
        clearTimeout(timeoutId);
    }
}

function classifyLoginError(description: string): BakaErrorCode {
    if (description.includes("Špatný login nebo heslo"))
        return "invalid-credentials";
    if (description.includes("already been redeemed"))
        return "refresh-token-reused";
    if (description.includes("invalid")) return "refresh-token-invalid";
    return "invalid-grant"; // fallback, neznámý text
}

export async function requestTokens(
    url: string,
    body: URLSearchParams,
): Promise<BakaTokenResponse> {
    const { status, text } = await fetchText(url, {
        method: "POST",
        body,
    });

    if (status === 400) {
        const parsed = parseJsonSafe<BakaErrorResponse>(text);
        if (!parsed || typeof parsed.error !== "string") {
            throw new BakaError(
                "invalid-response",
                "Malformed error response from /login",
            );
        }
        throw new BakaError(
            classifyLoginError(parsed.error_description),
            parsed.error_description,
            parsed,
        );
    }

    if (status !== 200) {
        throw new BakaError("server", `Unexpected /login status ${status}`);
    }

    const parsed = parseJsonSafe<BakaTokenResponse>(text);
    if (
        !parsed ||
        typeof parsed.access_token !== "string" ||
        typeof parsed.refresh_token !== "string"
    ) {
        throw new BakaError(
            "invalid-response",
            "Malformed success response from /login",
        );
    }

    return parsed;
}

export async function login(
    baseUrl: string,
    username: string,
    password: string,
): Promise<{
    accessToken: string;
    refreshToken: string | null;
    expiresAt: number;
}> {
    const body = new URLSearchParams({
        client_id: CLIENT_ID,
        grant_type: "password",
        username,
        password,
    });

    const tokens = await requestTokens(baseUrl + "/api/login", body);

    return {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt: Date.now() + tokens.expires_in * 1000,
    };
}

export async function refresh(
    baseUrl: string,
    refreshToken: string,
): Promise<{
    accessToken: string;
    refreshToken: string | null;
    expiresAt: number;
}> {
    const body = new URLSearchParams({
        client_id: CLIENT_ID,
        grant_type: "refresh_token",
        refresh_token: refreshToken,
    });
    const tokens = await requestTokens(baseUrl + "/api/login", body);

    return {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token,
        expiresAt: Date.now() + tokens.expires_in * 1000,
    };
}

function isBakaTimetable(value: unknown): value is BakaTimetable {
    if (typeof value !== "object" || value === null) return false;
    const obj = value as Record<string, unknown>;
    return Array.isArray(obj.Days) && Array.isArray(obj.Hours);
}

export async function fetchWeek(
    baseUrl: string,
    accessToken: string,
    weekDate: string, // "YYYY-MM-DD"
): Promise<BakaTimetable> {
    const response = await fetchText(
        `${baseUrl}/api/3/timetable/actual?date=${weekDate}`,
        {
            method: "GET",
            headers: { Authorization: `Bearer ${accessToken}` },
        },
    );

    if (response.status === 401) {
        throw new BakaError("unauthorized", "Access token expired or invalid");
    }

    if (response.status !== 200) {
        throw new BakaError(
            "server",
            `Unexpected /timetable/actual status ${response.status}`,
        );
    }

    const parsed = parseJsonSafe<unknown>(response.text);
    if (!parsed || !isBakaTimetable(parsed)) {
        throw new BakaError("invalid-response", "Malformed timetable response");
    }
    return parsed;
}
