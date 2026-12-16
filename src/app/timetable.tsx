/**
 * Obrazovka rozvrhu.
 *
 * Při každém zobrazení načte týden z cache (loadDisplayWeek) pro první účet
 * a vybere výchozí den (pickInitialDayIndex). Nahoře jsou záložky dnů, pod
 * nimi seznam hodin, u dne bez výuky text místo hodin.
 *
 * Z Bakalářů stahuje (runCheck) jen na žádost uživatele: tahem dolů nebo
 * tlačítkem "Stáhnout", když rozvrh v cache ještě není.
 */

import { runCheck, todayLocal } from "@/background/checkTask";
import { pickInitialDayIndex } from "@/baka/weekView";
import { LessonRow } from "@/components/lesson-row";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { DisplayWeek, loadDisplayWeek } from "@/services/displayWeek";
import { listAccounts } from "@/storage/accountList";
import { dayTabLabel, nonSchoolDayText } from "@/ui/timetableLabels";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    ActivityIndicator,
    Button,
    FlatList,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";

export default function TimetableScreen() {
    const theme = useTheme();
    const insets = useSafeAreaInsets(); // odsazení od stavového řádku
    const [data, setData] = useState<DisplayWeek | null>(null);
    const [dayIndex, setDayIndex] = useState<number>(-1);
    const [loading, setLoading] = useState<boolean>(false);
    const [refreshing, setRefreshing] = useState<boolean>(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const accounts = await listAccounts();
            if (accounts.length === 0) {
                setData(null);
                return;
            }
            const today = todayLocal();
            const w = await loadDisplayWeek(accounts[0].id, today);
            setData(w);
            setDayIndex(w ? pickInitialDayIndex(w.week, today) : -1);
        } finally {
            setLoading(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load]),
    );

    async function onRefresh() {
        setRefreshing(true);
        try {
            await runCheck(); // stáhne z Bakalářů a uloží do cache
            await load(); // načte z cache znovu
        } finally {
            setRefreshing(false);
        }
    }

    if (data === null) {
        return (
            <View
                style={[styles.center, { backgroundColor: theme.background }]}
            >
                {loading || refreshing ? (
                    <ActivityIndicator />
                ) : (
                    <>
                        <ThemedText>Rozvrh zatím není stažený</ThemedText>
                        <Button title='Stáhnout' onPress={onRefresh} />
                    </>
                )}
            </View>
        );
    }
    const day = data.week.days[dayIndex]; // pozor: při dayIndex -1 je undefined
    const offText = day ? nonSchoolDayText(day) : null;
    return (
        <View
            style={[
                styles.screen,
                { backgroundColor: theme.background, paddingTop: insets.top },
            ]}
        >
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.tabsBar}
                contentContainerStyle={styles.tabs}
            >
                {data.week.days.map((d, i) => (
                    <Pressable
                        key={d.date}
                        onPress={() => setDayIndex(i)}
                        style={[
                            styles.tab,
                            {
                                backgroundColor:
                                    i === dayIndex
                                        ? theme.text
                                        : theme.backgroundElement,
                            },
                        ]}
                    >
                        <ThemedText
                            type='smallBold'
                            style={{
                                color:
                                    i === dayIndex
                                        ? theme.background
                                        : theme.text,
                            }}
                        >
                            {dayTabLabel(d.date, d.dayOfWeek)}
                        </ThemedText>
                    </Pressable>
                ))}
            </ScrollView>
            
            <FlatList
                data={day && offText === null ? day.lessons : []}
                keyExtractor={(lesson) => lesson.key}
                contentContainerStyle={[
                    styles.list,
                    // odsazení od navigační lišty dole
                    { paddingBottom: insets.bottom + Spacing.four },
                ]}
                renderItem={({ item }) => <LessonRow lesson={item} />}
                ListEmptyComponent={
                    <ThemedText themeColor='textSecondary' style={styles.empty}>
                        {offText ?? "Žádné hodiny"}
                    </ThemedText>
                }
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                    />
                }
            />
        </View>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
    },
    center: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        gap: Spacing.three,
        padding: Spacing.four,
    },
    tabsBar: {
        flexGrow: 0, // bez toho zabere vodorovný ScrollView půl obrazovky
    },
    tabs: {
        gap: Spacing.two,
        paddingHorizontal: Spacing.three,
        paddingVertical: Spacing.two,
    },
    tab: {
        paddingHorizontal: Spacing.three,
        paddingVertical: Spacing.two,
        borderRadius: 999, // tvar „pilulky“
    },
    list: {
        gap: Spacing.two,
        paddingHorizontal: Spacing.three,
        paddingBottom: Spacing.four,
        flexGrow: 1,
    },
    empty: {
        textAlign: "center",
        marginTop: Spacing.six,
    },
});
