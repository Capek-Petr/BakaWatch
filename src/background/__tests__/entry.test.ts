import { readFileSync } from "fs";
import { join } from "path";

/**
 * Zadání: vlastní vstupní bod aplikace (index.js v kořeni projektu)
 *
 * Při spuštění na pozadí (zavřená aplikace) Android pustí JS bez vykreslení
 * komponent. Načte se jen "main" z package.json, takže _layout.tsx se vůbec
 * nevyhodnotí a modul checkTask (defineTask + import expo-task-manager) chybí.
 * Na zařízení to hlásí: "No task registered for key expo-task-manager".
 *
 * 1. package.json "main" je "index.js".
 * 2. index.js importuje "@/background/checkTask" (nebo "./src/background/checkTask")
 *    a teprve POTOM "expo-router/entry" (dokumentace Expo: entry vždy poslední).
 */
const ROOT = join(__dirname, "..", "..", "..");

describe("vstupní bod aplikace", () => {
    it('package.json má "main": "index.js"', () => {
        const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
        expect(pkg.main).toBe("index.js");
    });

    it("index.js načte checkTask dřív než expo-router/entry", () => {
        const source = readFileSync(join(ROOT, "index.js"), "utf8");
        const imports = [...source.matchAll(/^\s*import\s+(?:[^'"]*from\s+)?["']([^"']+)["']/gm)].map(
            (m) => m[1],
        );
        const task = imports.findIndex((p) =>
            ["@/background/checkTask", "./src/background/checkTask"].includes(p),
        );
        const entry = imports.indexOf("expo-router/entry");
        expect(task).toBeGreaterThanOrEqual(0);
        expect(entry).toBeGreaterThan(task);
        expect(entry).toBe(imports.length - 1);
    });
});
