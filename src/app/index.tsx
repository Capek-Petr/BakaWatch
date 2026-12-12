import { StyleSheet } from "react-native";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";

export default function HomeScreen() {
    return (
        <ThemedView style={styles.container}>
            <ThemedText type='title'>BakaWatch</ThemedText>
            <ThemedText themeColor='textSecondary'>
                Rozvrh zatím není připojen.
            </ThemedText>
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
