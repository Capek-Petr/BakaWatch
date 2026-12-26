import { Alert, Button, StyleSheet } from "react-native";

import { runCheck, todayLocal } from "@/background/checkTask";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { simulateChangeInCache } from "@/debug/simulateChange";
import { sendNotices } from "@/notifications/notifier";
import { listAccounts } from "@/storage/accountList";
import { Link } from "expo-router";

export default function HomeScreen() {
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
        <ThemedView style={styles.container}>
            <ThemedText type='title'>BakaWatch</ThemedText>
            <ThemedText themeColor='textSecondary'>
                Rozvrh zatím není připojen.
            </ThemedText>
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
            <Link href='/login'>
                <ThemedText type='linkPrimary'>Přidat účet</ThemedText>
            </Link>
            <Button
                title='Simulovat změnu'
                onPress={async () => await simulateChange()}
            />
            <Link href='/timetable'>
                <ThemedText type='linkPrimary'>Rozvrh</ThemedText>
            </Link>

            <Link href='/accounts'>
                <ThemedText type='linkPrimary'>Seznam účtů</ThemedText>
            </Link>
        </ThemedView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        padding: 24,
    },
});
