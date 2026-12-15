import "@/background/checkTask"; // kvůli defineTask v globálním rozsahu
import { registerBackgroundCheck } from "@/background/checkTask";
import { setupNotifications } from "@/notifications/notifier";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { useEffect } from "react";
import { useColorScheme } from "react-native";

export default function RootLayout() {
    const colorScheme = useColorScheme();

    useEffect(() => {
        (async () => {
            const allowed = await setupNotifications();
            if (allowed) await registerBackgroundCheck();
        })();
    }, []);

    return (
        <ThemeProvider
            value={colorScheme === "dark" ? DarkTheme : DefaultTheme}
        >
            <Stack screenOptions={{ headerShown: false }} />
        </ThemeProvider>
    );
}
