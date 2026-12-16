import { registerBackgroundCheck } from "@/background/checkTask";
import { setupNotifications } from "@/notifications/notifier";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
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
            {/* ikony stavového řádku tmavé ve světlém režimu a naopak */}
            <StatusBar style='auto' />
        </ThemeProvider>
    );
}
