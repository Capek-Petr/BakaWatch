import AsyncStorage from "@react-native-async-storage/async-storage";
import weekHoliday from "../../baka/fixtures/week-holiday.json";
import weekWithChanges from "../../baka/fixtures/week-with-changes.json";
import { deleteAccountWeeks, loadWeek, saveWeek } from "../timetableCache";

jest.mock("@react-native-async-storage/async-storage", () => {
    let store: Record<string, string> = {};
    return {
        __esModule: true,
        default: {
            getItem: jest.fn(async (key: string) => store[key] ?? null),
            setItem: jest.fn(async (key: string, value: string) => {
                store[key] = value;
            }),
            clear: jest.fn(async () => {
                store = {};
            }),
            getAllKeys: jest.fn(async () => Object.keys(store)),
            multiRemove: jest.fn(async (keys: string[]) => {
                for (const k of keys) delete store[k];
            }),
        },
    };
});

describe("timetableCache", () => {
    beforeEach(async () => {
        await AsyncStorage.clear();
    });

    it("uložený týden se načte zpět (weekHoliday)", async () => {
        await saveWeek("acc1", "2026-10-19", weekHoliday);
        const result = await loadWeek("acc1", "2026-10-19");

        expect(result).toEqual(weekHoliday);
    });

    it("neexistující týden vrátí null", async () => {
        const result = await loadWeek("acc1", "2026-10-19");

        expect(result).toEqual(null);
    });

    it("poškozené JSON vrátí null", async () => {
        await AsyncStorage.setItem("week:acc1:2026-10-19", "{rozbité");
        const result = await loadWeek("acc1", "2026-10-19");

        expect(result).toEqual(null);
    });

    it("JSON se špatným tvarem vrátí null", async () => {
        await AsyncStorage.setItem("week:acc1:2026-10-19", "{}");
        const result = await loadWeek("acc1", "2026-10-19");

        expect(result).toEqual(null);
    });

    it("deleteAccountWeeks(acc1) smaže týdny účtu acc1, ale nechá týden účtu acc2", async () => {
        await AsyncStorage.setItem(
            "week:acc1:2026-10-19",
            JSON.stringify(weekHoliday),
        );
        await AsyncStorage.setItem(
            "week:acc2:2026-10-19",
            JSON.stringify(weekWithChanges),
        );
        await AsyncStorage.setItem(
            "hell:acc1:2026-10-19",
            JSON.stringify(weekHoliday),
        );
        await AsyncStorage.setItem(
            "week:acc10:2026-10-19",
            JSON.stringify(weekHoliday),
        );
        await AsyncStorage.setItem(
            "accounts",
            "petr",
        );
        await deleteAccountWeeks("acc1");

        const result = await AsyncStorage.getAllKeys();

        expect(result).toEqual([
            "week:acc2:2026-10-19",
            "hell:acc1:2026-10-19",
            "week:acc10:2026-10-19",
            "accounts",
        ]);
    });
});
