import { mondayOf } from "../dates";

describe("dates", () => {
    it("pondělí vrátí samo sebe", () => {
        expect(mondayOf("2026-10-19")).toBe("2026-10-19");
    });

    it("neděle vrátí pondělí předchozího týdne", () => {
        expect(mondayOf("2026-10-25")).toBe("2026-10-19");
    });

    it("středa", () => {
        expect(mondayOf("2026-10-21")).toBe("2026-10-19");
    });

    it("přechod měsíce, roku", () => {
        expect(mondayOf("2026-11-01")).toBe("2026-10-26");
        expect(mondayOf("2027-01-01")).toBe("2026-12-28");
    });

    it("přechod letního času", () => {
        expect(mondayOf("2026-10-25")).toBe("2026-10-19");
        expect(mondayOf("2026-03-29")).toBe("2026-03-23");
    });

    it("neplatný formát data vyhodí chybu", () => {
        expect(() => mondayOf("2026-02-30")).toThrow();
    });
});
