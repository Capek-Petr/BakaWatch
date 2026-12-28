/**
 * Ladicí obrazovka, odkaz na ni je jen ve vývojovém buildu (__DEV__, na
 * obrazovce účtů). Testovací oznámení, ruční spuštění kontroly a simulace
 * změny v cache prvního účtu (src/debug/simulateChange.ts).
 */

import { Alert, Button, StyleSheet } from "react-native";

import { runCheck, todayLocal } from "@/background/checkTask";
import { ThemedText } from "@/components/themed-text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ThemedView } from "@/components/themed-view";
import { Spacing } from "@/constants/theme";
import { simulateChangeInCache } from "@/debug/simulateChange";
import { sendNotices } from "@/notifications/notifier";
import { listAccounts } from "@/storage/accountList";

export default function DebugScreen() {
    const insets = useSafeAreaInsets();
    async function simulateChange() {
        const [account] = await listAccounts();
        if (!account) {
            Alert.alert("Žádný účet");
            return;
        }
        const result = await simulateChangeInCache(account.id, todayLocal());
        Alert.alert(
            "Simulace",
            result ?? "Není co upravit, nejdřív spusť kontrolu.",
        );
    }
    return (
        <ThemedView
            style={[
                styles.container,
                // odsazení od stavového řádku a navigační lišty
                { paddingTop: insets.top, paddingBottom: insets.bottom },
            ]}
        >
            <ThemedText type='subtitle'>Ladění</ThemedText>
            <Button
                title='Test oznámení'
                onPress={() =>
                    sendNotices([{ title: "Test", body: "Oznámení funguje" }])
                }
            />
            <Button
                title='Spustit kontrolu'
                onPress={async () => console.log(await runCheck())}
            />
            <Button
                title='Simulovat změnu'
                onPress={async () => await simulateChange()}
            />
        </ThemedView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: Spacing.two,
        paddingHorizontal: Spacing.four,
    },
});
