import { Button, StyleSheet } from "react-native";

import { runCheck } from "@/background/checkTask";
import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { sendNotices } from "@/notifications/notifier";
import { Link } from "expo-router";

export default function HomeScreen() {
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
            <Link href="/login">Přidat účet</Link>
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
