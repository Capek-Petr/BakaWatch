import { BakaError, login } from "@/baka/bakalariClient";
import { AccountMeta, addAccount, listAccounts } from "@/storage/accountList";
import { deleteCredentials, saveCredentials } from "@/storage/accountStorage";
import {
    addAccountWithLogin,
    classifyLoginFailure,
    LOGIN_ERROR_MESSAGES,
    LoginErrorKind,
} from "../addAccount";

jest.mock("@/baka/bakalariClient", () => ({
    ...jest.requireActual("@/baka/bakalariClient"),
    login: jest.fn(),
}));
jest.mock("@/storage/accountStorage", () => ({
    saveCredentials: jest.fn(),
    deleteCredentials: jest.fn(),
}));
jest.mock("@/storage/accountList", () => ({
    listAccounts: jest.fn(),
    addAccount: jest.fn(),
}));

const BASE = "https://skola.bakalari.cz";
const TOKENS = {
    accessToken: "access-xyz",
    refreshToken: "refresh-xyz",
    expiresAt: 1_900_000_000_000,
};

const mocked = {
    login: login as jest.Mock,
    saveCredentials: saveCredentials as jest.Mock,
    deleteCredentials: deleteCredentials as jest.Mock,
    listAccounts: listAccounts as jest.Mock,
    addAccount: addAccount as jest.Mock,
};

function input(overrides: Partial<Parameters<typeof addAccountWithLogin>[0]> = {}) {
    return {
        baseUrl: "skola.bakalari.cz/login",
        username: "  novak  ",
        password: " tajne heslo ",
        schoolName: "  Gymnázium Test  ",
        ...overrides,
    };
}

const fixedId = () => "new-id";

beforeEach(() => {
    jest.resetAllMocks();
    mocked.login.mockResolvedValue({ ...TOKENS });
    mocked.listAccounts.mockResolvedValue([]);
    mocked.saveCredentials.mockResolvedValue(undefined);
    mocked.addAccount.mockResolvedValue(undefined);
    mocked.deleteCredentials.mockResolvedValue(undefined);
});

async function expectBakaError(promise: Promise<unknown>, code: string) {
    const err = await promise.then(
        () => {
            throw new Error("mělo to selhat");
        },
        (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(BakaError);
    expect((err as BakaError).code).toBe(code);
}

function expectNothingSaved() {
    expect(mocked.saveCredentials).not.toHaveBeenCalled();
    expect(mocked.addAccount).not.toHaveBeenCalled();
}

describe("addAccountWithLogin", () => {
    describe("úspěšné přidání nového účtu", () => {
        it("přihlásí se s normalizovanou adresou, ořezaným jménem a nezměněným heslem", async () => {
            await addAccountWithLogin(input(), fixedId);
            expect(mocked.login).toHaveBeenCalledTimes(1);
            expect(mocked.login).toHaveBeenCalledWith(BASE, "novak", " tajne heslo ");
        });

        it("uloží údaje pod nové id", async () => {
            await addAccountWithLogin(input(), fixedId);
            expect(mocked.saveCredentials).toHaveBeenCalledTimes(1);
            expect(mocked.saveCredentials).toHaveBeenCalledWith("new-id", {
                password: " tajne heslo ",
                ...TOKENS,
            });
        });

        it("přidá účet a vrátí jeho meta", async () => {
            const meta = await addAccountWithLogin(input(), fixedId);
            const expected: AccountMeta = {
                id: "new-id",
                username: "novak",
                schoolName: "Gymnázium Test",
                baseUrl: BASE,
            };
            expect(meta).toEqual(expected);
            expect(mocked.addAccount).toHaveBeenCalledTimes(1);
            expect(mocked.addAccount).toHaveBeenCalledWith(expected);
        });

        it("ukládá údaje DŘÍV, než přidá účet", async () => {
            const order: string[] = [];
            mocked.saveCredentials.mockImplementation(async () => {
                order.push("saveCredentials");
            });
            mocked.addAccount.mockImplementation(async () => {
                order.push("addAccount");
            });
            await addAccountWithLogin(input(), fixedId);
            expect(order).toEqual(["saveCredentials", "addAccount"]);
        });

        it("přihlašuje se dřív, než cokoli uloží", async () => {
            const order: string[] = [];
            mocked.login.mockImplementation(async () => {
                order.push("login");
                return { ...TOKENS };
            });
            mocked.saveCredentials.mockImplementation(async () => {
                order.push("saveCredentials");
            });
            await addAccountWithLogin(input(), fixedId);
            expect(order).toEqual(["login", "saveCredentials"]);
        });

        it("při prázdném názvu školy použije host z adresy", async () => {
            const meta = await addAccountWithLogin(
                input({ schoolName: "   ", baseUrl: "https://Skola.Cz:8443/bakaweb/" }),
                fixedId,
            );
            expect(meta.schoolName).toBe("skola.cz");
            expect(meta.baseUrl).toBe("https://skola.cz:8443/bakaweb");
        });

        it("nemaže žádné údaje", async () => {
            await addAccountWithLogin(input(), fixedId);
            expect(mocked.deleteCredentials).not.toHaveBeenCalled();
        });
    });

    describe("existující účet", () => {
        const existing: AccountMeta = {
            id: "old-id",
            username: "novak",
            schoolName: "Původní název",
            baseUrl: BASE,
        };

        it("se stejnou adresou a jménem použije původní id", async () => {
            mocked.listAccounts.mockResolvedValue([existing]);
            const newId = jest.fn(() => "new-id");
            const meta = await addAccountWithLogin(input(), newId);
            expect(meta.id).toBe("old-id");
            expect(mocked.saveCredentials).toHaveBeenCalledWith("old-id", expect.anything());
            expect(mocked.addAccount).toHaveBeenCalledWith(
                expect.objectContaining({ id: "old-id" }),
            );
            expect(newId).not.toHaveBeenCalled();
        });

        it("porovnává normalizované adresy", async () => {
            mocked.listAccounts.mockResolvedValue([existing]);
            const meta = await addAccountWithLogin(
                input({ baseUrl: "HTTPS://skola.bakalari.cz/next/rozvrh.aspx" }),
                fixedId,
            );
            expect(meta.id).toBe("old-id");
        });

        it("jiné jméno na stejné škole je nový účet", async () => {
            mocked.listAccounts.mockResolvedValue([existing]);
            const meta = await addAccountWithLogin(input({ username: "svoboda" }), fixedId);
            expect(meta.id).toBe("new-id");
        });

        it("stejné jméno na jiné škole je nový účet", async () => {
            mocked.listAccounts.mockResolvedValue([existing]);
            const meta = await addAccountWithLogin(
                input({ baseUrl: "https://jina.bakalari.cz" }),
                fixedId,
            );
            expect(meta.id).toBe("new-id");
        });

        it("přenese vlastní jméno existujícího účtu", async () => {
            mocked.listAccounts.mockResolvedValue([
                { ...existing, displayName: "Můj účet" },
            ]);
            const meta = await addAccountWithLogin(input(), fixedId);
            expect(meta.displayName).toBe("Můj účet");
            expect(mocked.addAccount).toHaveBeenCalledWith(
                expect.objectContaining({ id: "old-id", displayName: "Můj účet" }),
            );
        });

        it("existující účet bez vlastního jména ho nedostane", async () => {
            mocked.listAccounts.mockResolvedValue([existing]);
            const meta = await addAccountWithLogin(input(), fixedId);
            expect(meta).not.toHaveProperty("displayName");
            expect(mocked.addAccount.mock.calls[0][0]).not.toHaveProperty(
                "displayName",
            );
        });

        it("nový účet nepřebírá jméno jiného účtu", async () => {
            mocked.listAccounts.mockResolvedValue([
                { ...existing, displayName: "Můj účet" },
            ]);
            const meta = await addAccountWithLogin(input({ username: "svoboda" }), fixedId);
            expect(meta).not.toHaveProperty("displayName");
        });

        it("když selže addAccount, údaje existujícího účtu nemaže", async () => {
            mocked.listAccounts.mockResolvedValue([existing]);
            mocked.addAccount.mockRejectedValue(new Error("disk full"));
            await expect(addAccountWithLogin(input(), fixedId)).rejects.toThrow("disk full");
            expect(mocked.deleteCredentials).not.toHaveBeenCalled();
        });
    });

    describe("neplatný vstup", () => {
        it.each([["http://skola.bakalari.cz"], [""], ["localhost"]])(
            "adresa %p → invalid-url, nic se nevolá",
            async (baseUrl) => {
                await expectBakaError(
                    addAccountWithLogin(input({ baseUrl }), fixedId),
                    "invalid-url",
                );
                expect(mocked.login).not.toHaveBeenCalled();
                expectNothingSaved();
            },
        );

        it.each([
            ["prázdné jméno", { username: "" }],
            ["jméno jen z mezer", { username: "   " }],
            ["prázdné heslo", { password: "" }],
        ])("%s → invalid-credentials bez volání login", async (_name, overrides) => {
            await expectBakaError(
                addAccountWithLogin(input(overrides), fixedId),
                "invalid-credentials",
            );
            expect(mocked.login).not.toHaveBeenCalled();
            expectNothingSaved();
        });

        it("heslo jen z mezer je platné heslo a pošle se", async () => {
            await addAccountWithLogin(input({ password: "   " }), fixedId);
            expect(mocked.login).toHaveBeenCalledWith(BASE, "novak", "   ");
        });
    });

    describe("selhání", () => {
        it("chyba z login se vyhodí dál a nic se neuloží", async () => {
            const err = new BakaError("invalid-credentials", "Špatný login nebo heslo");
            mocked.login.mockRejectedValue(err);
            await expect(addAccountWithLogin(input(), fixedId)).rejects.toBe(err);
            expectNothingSaved();
        });

        it("když selže saveCredentials, účet se nepřidá", async () => {
            const err = new Error("SecureStore failed");
            mocked.saveCredentials.mockRejectedValue(err);
            await expect(addAccountWithLogin(input(), fixedId)).rejects.toBe(err);
            expect(mocked.addAccount).not.toHaveBeenCalled();
        });

        it("když selže addAccount u nového účtu, údaje se smažou a vyhodí se původní chyba", async () => {
            const err = new Error("disk full");
            mocked.addAccount.mockRejectedValue(err);
            await expect(addAccountWithLogin(input(), fixedId)).rejects.toBe(err);
            expect(mocked.deleteCredentials).toHaveBeenCalledTimes(1);
            expect(mocked.deleteCredentials).toHaveBeenCalledWith("new-id");
        });

        it("když selže i úklid, vyhodí se původní chyba z addAccount", async () => {
            const err = new Error("disk full");
            mocked.addAccount.mockRejectedValue(err);
            mocked.deleteCredentials.mockRejectedValue(new Error("cleanup failed"));
            await expect(addAccountWithLogin(input(), fixedId)).rejects.toBe(err);
        });
    });

    describe("výchozí generátor id", () => {
        it("vrací neprázdná a různá id", async () => {
            const a = await addAccountWithLogin(input());
            const b = await addAccountWithLogin(input({ username: "svoboda" }));
            expect(typeof a.id).toBe("string");
            expect(a.id.length).toBeGreaterThan(0);
            expect(a.id).not.toBe(b.id);
        });

        it("id neobsahuje ':' (klíče cache jsou week:${accountId}:${datum})", async () => {
            for (let i = 0; i < 20; i++) {
                const meta = await addAccountWithLogin(input({ username: `u${i}` }));
                expect(meta.id).not.toContain(":");
            }
        });
    });
});

describe("classifyLoginFailure", () => {
    it.each<[string, LoginErrorKind]>([
        ["invalid-url", "invalid-url"],
        ["invalid-credentials", "invalid-credentials"],
        ["network", "network"],
        ["timeout", "timeout"],
        ["server", "wrong-server"],
        ["not-found", "wrong-server"],
        ["invalid-response", "wrong-server"],
        ["invalid-grant", "unknown"],
        ["refresh-token-reused", "unknown"],
        ["unauthorized", "unknown"],
    ])("BakaError %p → %p", (code, kind) => {
        expect(classifyLoginFailure(new BakaError(code as never, "x"))).toBe(kind);
    });

    it.each([[new Error("SecureStore failed")], ["string"], [null], [undefined], [{ code: "network" }]])(
        "ne-BakaError %p → unknown",
        (err) => {
            expect(classifyLoginFailure(err)).toBe("unknown");
        },
    );
});

describe("LOGIN_ERROR_MESSAGES", () => {
    const kinds: LoginErrorKind[] = [
        "invalid-url",
        "invalid-credentials",
        "network",
        "timeout",
        "wrong-server",
        "unknown",
    ];

    it("má neprázdnou zprávu pro každý druh chyby", () => {
        for (const kind of kinds) {
            expect(LOGIN_ERROR_MESSAGES[kind]).toEqual(expect.any(String));
            expect(LOGIN_ERROR_MESSAGES[kind].trim().length).toBeGreaterThan(0);
        }
    });

    it("zprávy se navzájem liší", () => {
        const messages = kinds.map((k) => LOGIN_ERROR_MESSAGES[k]);
        expect(new Set(messages).size).toBe(kinds.length);
    });
});
