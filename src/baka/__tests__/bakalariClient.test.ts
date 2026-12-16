import {
    fetchText,
    fetchWeek,
    login,
    refresh,
    requestTokens,
} from "../bakalariClient";
import weekHoliday from "../fixtures/week-holiday.json";
import weekWithChanges from "../fixtures/week-with-changes.json";

describe("login", () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("vrátí accessToken, refreshToken a expiresAt při úspěšné odpovědi", async () => {
        global.fetch = jest.fn().mockResolvedValue({
            status: 200,
            text: async () =>
                JSON.stringify({
                    access_token: "abc",
                    refresh_token: "def",
                    token_type: "Bearer",
                    expires_in: 3599,
                }),
        }) as jest.Mock;

        const result = await login("https://skola.bakalari.cz", "user", "pass");

        expect(result.accessToken).toBe("abc");
        expect(result.refreshToken).toBe("def");
    });

    it("vyhodí BakaError s code 'invalid-credentials' při špatném heslu", async () => {
        global.fetch = jest.fn().mockResolvedValue({
            status: 400,
            text: async () =>
                JSON.stringify({
                    error: "invalid_grant",
                    error_description: "Špatný login nebo heslo",
                }),
        }) as jest.Mock;

        await expect(
            login("https://skola.bakalari.cz", "user", "wrong"),
        ).rejects.toMatchObject({
            code: "invalid-credentials",
        });
    });
});

describe("refresh", () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("vyhodí BakaError s code 'refresh-token-reused' při opakovaném použití refresh_tokenu", async () => {
        global.fetch = jest.fn().mockResolvedValue({
            status: 400,
            text: async () =>
                JSON.stringify({
                    error: "invalid_grant",
                    error_description:
                        "The specified refresh token has already been redeemed.",
                }),
        }) as jest.Mock;

        await expect(
            refresh("https://skola.bakalari.cz", "not-worky"),
        ).rejects.toMatchObject({
            code: "refresh-token-reused",
        });
    });
});

/** Hlavičky odeslaného požadavku jako objekt s klíči malými písmeny. */
function sentHeaderMap(init: RequestInit | undefined): Record<string, string> {
    const out: Record<string, string> = {};
    const h = init?.headers;
    if (h === undefined || h === null) return out;
    if (Array.isArray(h)) {
        for (const [k, v] of h) out[k.toLowerCase()] = v;
    } else if (typeof (h as Headers).forEach === "function" && typeof (h as Headers).get === "function") {
        (h as Headers).forEach((v, k) => {
            out[k.toLowerCase()] = v;
        });
    } else {
        for (const [k, v] of Object.entries(h as Record<string, string>)) out[k.toLowerCase()] = v;
    }
    return out;
}

/**
 * Zadání: fetchText je obecný přenos, hlavičky a tělo NEMĚNÍ.
 *
 * - Hlavičky od volajícího pošle beze změny a žádné vlastní nepřidává.
 *   Content-Type pro /api/login nastavuje requestTokens, ne fetchText.
 *   (Přepsání hlaviček způsobilo ztrátu Authorization u fetchWeek → 401.)
 * - Tělo pošle tak, jak ho dostal.
 * - Objekt init od volajícího nemění.
 */
describe("fetchText: hlavičky a tělo", () => {
    let fetchMock: jest.Mock;
    beforeEach(() => {
        fetchMock = jest.fn().mockResolvedValue({ status: 200, text: async () => "ok" });
        global.fetch = fetchMock;
    });
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("pošle hlavičky volajícího beze změny a nic nepřidá", async () => {
        await fetchText("https://skola.bakalari.cz/x", {
            method: "GET",
            headers: { Authorization: "Bearer t0k3n", Accept: "application/json" },
        });
        const init = fetchMock.mock.calls[0][1] as RequestInit;
        expect(sentHeaderMap(init)).toEqual({
            authorization: "Bearer t0k3n",
            accept: "application/json",
        });
        expect(init.method).toBe("GET");
    });

    it("bez hlaviček od volajícího žádné nepřidá", async () => {
        await fetchText("https://skola.bakalari.cz/x");
        const init = fetchMock.mock.calls[0][1] as RequestInit | undefined;
        expect(sentHeaderMap(init)).toEqual({});
    });

    it("tělo pošle tak, jak ho dostal", async () => {
        await fetchText("https://skola.bakalari.cz/x", { method: "POST", body: "a=1&b=2" });
        expect((fetchMock.mock.calls[0][1] as RequestInit).body).toBe("a=1&b=2");
    });

    it("nemění objekt init volajícího", async () => {
        const init: RequestInit = {
            method: "POST",
            headers: { "X-Test": "1" },
            body: "a=1",
        };
        const snapshot = JSON.stringify(init);
        await fetchText("https://skola.bakalari.cz/x", init);
        expect(JSON.stringify(init)).toBe(snapshot);
        expect(init.body).toBe("a=1");
    });

    it("předá signal pro timeout", async () => {
        await fetchText("https://skola.bakalari.cz/x");
        const init = fetchMock.mock.calls[0][1] as RequestInit;
        expect(init.signal).toBeDefined();
    });
});

describe("fetchText", () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("vyhodí BakaError s code 'timeout' po vypršení časového limitu", async () => {
        global.fetch = jest.fn((_url: string, init?: RequestInit) => {
            return new Promise((_resolve, reject) => {
                init?.signal?.addEventListener("abort", () => {
                    const err = new Error("The operation was aborted.");
                    err.name = "AbortError";
                    reject(err);
                });
            });
        }) as jest.Mock;

        await expect(
            fetchText("https://skola.bakalari.cz/api/login", {}, 50),
        ).rejects.toMatchObject({ code: "timeout" });
    });
});

/**
 * Zadání: tělo požadavku na /api/login
 *
 * React Native na Androidu u těla typu URLSearchParams NEdoplní hlavičku
 * Content-Type (Node a prohlížeč ano, proto to dřív testy nechytily).
 * Server pak odpoví 400 "The mandatory 'Content-Type' header is missing."
 *
 * requestTokens proto musí:
 *   - poslat method "POST",
 *   - nastavit hlavičku "Content-Type: application/x-www-form-urlencoded",
 *   - poslat tělo jako řetězec (body.toString()), ne jako objekt.
 */
describe("tělo požadavku na /api/login", () => {
    const okResponse = {
        status: 200,
        text: async () =>
            JSON.stringify({
                access_token: "abc",
                refresh_token: "def",
                token_type: "Bearer",
                expires_in: 3599,
            }),
    };

    let fetchMock: jest.Mock;
    beforeEach(() => {
        fetchMock = jest.fn().mockResolvedValue(okResponse);
        global.fetch = fetchMock;
    });
    afterEach(() => {
        jest.restoreAllMocks();
    });

    function sentInit(): RequestInit {
        expect(fetchMock).toHaveBeenCalledTimes(1);
        return fetchMock.mock.calls[0][1] as RequestInit;
    }

    // Hlavičky můžou být objekt, pole dvojic i instance Headers.
    function headerValue(init: RequestInit, name: string): string | undefined {
        const h = init.headers;
        if (h === undefined) return undefined;
        const entries: [string, string][] =
            Array.isArray(h)
                ? (h as [string, string][])
                : typeof (h as Headers).forEach === "function" &&
                    typeof (h as Headers).get === "function"
                  ? (() => {
                        const out: [string, string][] = [];
                        (h as Headers).forEach((v, k) => out.push([k, v]));
                        return out;
                    })()
                  : Object.entries(h as Record<string, string>);
        return entries.find(([k]) => k.toLowerCase() === name.toLowerCase())?.[1];
    }

    function sentBody(init: RequestInit): URLSearchParams {
        expect(typeof init.body).toBe("string");
        return new URLSearchParams(init.body as string);
    }

    it("requestTokens posílá POST s Content-Type application/x-www-form-urlencoded", async () => {
        await requestTokens(
            "https://skola.bakalari.cz/api/login",
            new URLSearchParams({ client_id: "ANDR", grant_type: "password" }),
        );
        const init = sentInit();
        expect(init.method).toBe("POST");
        expect(headerValue(init, "Content-Type")).toMatch(
            /^application\/x-www-form-urlencoded\b/,
        );
    });

    it("requestTokens posílá tělo jako řetězec", async () => {
        await requestTokens(
            "https://skola.bakalari.cz/api/login",
            new URLSearchParams({ client_id: "ANDR", grant_type: "password" }),
        );
        expect(sentInit().body).toBe("client_id=ANDR&grant_type=password");
    });

    it("login posílá správná pole a správně kóduje speciální znaky", async () => {
        await login("https://skola.bakalari.cz", "novák", "a&b=c +ř");
        const init = sentInit();
        expect(fetchMock.mock.calls[0][0]).toBe("https://skola.bakalari.cz/api/login");
        expect(headerValue(init, "Content-Type")).toMatch(
            /^application\/x-www-form-urlencoded\b/,
        );
        const body = sentBody(init);
        expect(body.get("client_id")).toBe("ANDR");
        expect(body.get("grant_type")).toBe("password");
        expect(body.get("username")).toBe("novák");
        expect(body.get("password")).toBe("a&b=c +ř");
    });

    it("refresh posílá správná pole se stejnou hlavičkou", async () => {
        await refresh("https://skola.bakalari.cz", "rt-123");
        const init = sentInit();
        expect(headerValue(init, "Content-Type")).toMatch(
            /^application\/x-www-form-urlencoded\b/,
        );
        const body = sentBody(init);
        expect(body.get("client_id")).toBe("ANDR");
        expect(body.get("grant_type")).toBe("refresh_token");
        expect(body.get("refresh_token")).toBe("rt-123");
    });
});

describe("requestTokens", () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("vyhodí BakaError s code 'invalid-grant' po nerozpoznání 'error_description'", async () => {
        global.fetch = jest.fn().mockResolvedValue({
            status: 400,
            text: async () =>
                JSON.stringify({
                    error: "invalid_grant",
                    error_description: "I don't know you",
                }),
        }) as jest.Mock;

        await expect(
            requestTokens(
                "https://skola.bakalari.cz",
                new URLSearchParams({
                    client_id: "ble",
                    grant_type: "password",
                }),
            ),
        ).rejects.toMatchObject({
            code: "invalid-grant",
        });
    });

    it("vyhodí BakaError s code 'invalid-response' po vrácení invalid těla", async () => {
        global.fetch = jest.fn().mockResolvedValue({
            status: 400,
            text: async () =>
                JSON.stringify({
                    chyba: "invalid_grant",
                    popis_chyby: "Haha nový update ti to rozbil",
                }),
        }) as jest.Mock;

        await expect(
            requestTokens(
                "https://skola.bakalari.cz",
                new URLSearchParams({
                    client_id: "ble",
                    grant_type: "password",
                }),
            ),
        ).rejects.toMatchObject({
            code: "invalid-response",
        });
    });

    it("vyhodí BakaError s code 'invalid-response' po chybějícím access_token", async () => {
        global.fetch = jest.fn().mockResolvedValue({
            status: 200,
            text: async () =>
                JSON.stringify({
                    "bak:ApiVersion": "3.13.0",
                    "bak:AppVersion": "1.35.1029.1",
                    "bak:UserId": "XXXXX",
                    //access_token: "ACCESSTOKEN - 2556 znaků",
                    refresh_token: "REFRESHTOKEN - 3459 znaků",
                    id_token: "id_token - 872 znaků",
                    token_type: "Bearer",
                    expires_in: 3599,
                    scope: "openid profile offline_access bakalari_api",
                }),
        }) as jest.Mock;

        await expect(
            requestTokens(
                "https://skola.bakalari.cz",
                new URLSearchParams({
                    client_id: "ble",
                    grant_type: "password",
                }),
            ),
        ).rejects.toMatchObject({
            code: "invalid-response",
        });
    });

    it("vyhodí BakaError s code 'server' po status_code který není 200 či 400", async () => {
        global.fetch = jest.fn().mockResolvedValue({
            status: 500,
            text: async () =>
                JSON.stringify({
                    chyba: "invalid_grant",
                    popis_chyby: "Haha nový update ti to rozbil",
                }),
        }) as jest.Mock;

        await expect(
            requestTokens(
                "https://skola.bakalari.cz",
                new URLSearchParams({
                    client_id: "ble",
                    grant_type: "password",
                }),
            ),
        ).rejects.toMatchObject({
            code: "server",
        });
    });

    it("vyhodí BakaError s code 'network' po chybě sítě", async () => {
        global.fetch = jest
            .fn()
            .mockRejectedValue(new TypeError("Failed to fetch")) as jest.Mock;

        await expect(
            requestTokens(
                "https://skola.bakalari.cz",
                new URLSearchParams({
                    client_id: "ble",
                    grant_type: "password",
                }),
            ),
        ).rejects.toMatchObject({
            code: "network",
        });
    });
});

describe("fetchWeek", () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it("pošle GET na /api/3/timetable/actual s hlavičkou Authorization: Bearer <token> a bez těla", async () => {
        const fetchMock = jest.fn().mockResolvedValue({
            status: 200,
            text: async () => JSON.stringify(weekHoliday),
        });
        global.fetch = fetchMock;

        await fetchWeek("https://skola.bakalari.cz", "t0k3n", "2026-10-26");

        expect(fetchMock).toHaveBeenCalledTimes(1);
        const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
        expect(url).toBe("https://skola.bakalari.cz/api/3/timetable/actual?date=2026-10-26");
        expect(init.method ?? "GET").toBe("GET");
        expect(sentHeaderMap(init).authorization).toBe("Bearer t0k3n");
        expect(init.body ?? undefined).toBeUndefined();
    });

    it("vrátí BakaTimetable po správné odpovědi a parsování (prázdninový rozvrh)", async () => {
        global.fetch = jest.fn().mockResolvedValue({
            status: 200,
            text: async () => JSON.stringify(weekHoliday),
        }) as jest.Mock;

        const result = await fetchWeek(
            "https://skola.bakalari.cz",
            "henlo",
            "2026-02-12",
        );

        expect(result.Days).toHaveLength(weekHoliday.Days.length);
        expect(result.Hours).toHaveLength(weekHoliday.Hours.length);
    });

    it("vrátí BakaTimetable po správné odpovědi a parsování (změněný rozvrh)", async () => {
        global.fetch = jest.fn().mockResolvedValue({
            status: 200,
            text: async () => JSON.stringify(weekWithChanges),
        }) as jest.Mock;

        const result = await fetchWeek(
            "https://skola.bakalari.cz",
            "henlo",
            "2026-02-12",
        );

        expect(result.Days).toHaveLength(weekWithChanges.Days.length);
        expect(result.Hours).toHaveLength(weekWithChanges.Hours.length);
    });

    it("vyhodí BakaError s code 'unauthorized' po odmítnutí přístupu", async () => {
        global.fetch = jest.fn().mockResolvedValue({
            status: 401,
            text: async () =>
                JSON.stringify({
                    Message: "Authorization has been denied for this request.",
                }),
        }) as jest.Mock;

        await expect(
            fetchWeek("https://skola.bakalari.cz", "henlo", "2026-02-12"),
        ).rejects.toMatchObject({
            code: "unauthorized",
        });
    });

    it("vyhodí BakaError s code 'server' po chybě na serveru", async () => {
        global.fetch = jest.fn().mockResolvedValue({
            status: 500,
            text: async () =>
                JSON.stringify({
                    Message: "Haha server broky",
                }),
        }) as jest.Mock;

        await expect(
            fetchWeek("https://skola.bakalari.cz", "henlo", "2026-02-12"),
        ).rejects.toMatchObject({
            code: "server",
        });
    });

    it("vyhodí BakaError s code 'invalid-response' po vrácení špatné odpovědi", async () => {
        global.fetch = jest.fn().mockResolvedValue({
            status: 200,
            text: async () =>
                JSON.stringify({
                    Message: "No hodiny tu nejsou",
                }),
        }) as jest.Mock;

        await expect(
            fetchWeek("https://skola.bakalari.cz", "henlo", "2026-02-12"),
        ).rejects.toMatchObject({
            code: "invalid-response",
        });
    });
});
