/**
 * Obrazovka rozvrhu.
 *
 * Při každém zobrazení načte týden z cache (loadDisplayWeek) pro vybraný
 * účet (getSelectedAccount) a vybere výchozí den (pickInitialDayIndex).
 * Při více účtech je nahoře přepínač účtů, pod ním záložky dnů a seznam
 * hodin, u dne bez výuky text místo hodin.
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
import { accountDisplayName } from "@/services/accountName";
import { getSelectedAccount, selectAccount } from "@/services/accounts";
import { DisplayWeek, loadDisplayWeek } from "@/services/displayWeek";
import { AccountMeta, listAccounts } from "@/storage/accountList";
import { dayTabLabel, nonSchoolDayText } from "@/ui/timetableLabels";
import { router, useFocusEffect } from "expo-router";
import { Users } from "lucide-react-native";
import { useCallback, useState } from "react";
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
import { useSafeAreaInsets } from "react-native-safe-area-context";

// barva vybraného účtu, stejná jako u odkazů (ThemedText type='linkPrimary')
const ACCENT = "#3c87f7";

export default function TimetableScreen() {
    const theme = useTheme();
    const insets = useSafeAreaInsets(); // odsazení od stavového řádku
    const [data, setData] = useState<DisplayWeek | null>(null);
    const [dayIndex, setDayIndex] = useState<number>(-1);
    const [loading, setLoading] = useState<boolean>(false);
    const [refreshing, setRefreshing] = useState<boolean>(false);
    const [accounts, setAccounts] = useState<AccountMeta[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const list = await listAccounts();
            setAccounts(list);
            if (list.length === 0) {
                setData(null);
                router.replace("/login");
                return;
            }
            const today = todayLocal();
            const account = await getSelectedAccount();
            if (!account) {
                setData(null);
                return;
            }
            setSelectedId(account.id);
            const w = await loadDisplayWeek(account.id, today);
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

    const accountTabs = accounts.length > 1 && (
        <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={[
                styles.accountBar,
                { borderBottomColor: theme.backgroundSelected },
            ]}
            contentContainerStyle={styles.accounts}
        >
            {accounts.map((acc) => (
                <Pressable
                    key={acc.id}
                    onPress={async () => {
                        await selectAccount(acc.id);
                        await load();
                    }}
                    style={[
                        styles.account,
                        {
                            borderBottomColor:
                                acc.id === selectedId ? ACCENT : "transparent",
                        },
                    ]}
                >
                    <ThemedText
                        type='smallBold'
                        style={{
                            color:
                                acc.id === selectedId
                                    ? theme.text
                                    : theme.textSecondary,
                        }}
                    >
                        {accountDisplayName(acc)}
                    </ThemedText>
                </Pressable>
            ))}
        </ScrollView>
    );

    const accountListButton = (
        <View style={styles.header}>
            <ThemedText type='subtitle'>Rozvrh</ThemedText>
            <Pressable
                onPress={() => router.push("/accounts")}
                accessibilityLabel='Účty'
                hitSlop={Spacing.two} // větší plocha pro klepnutí
                style={({ pressed }) => [
                    styles.headerButton,
                    { backgroundColor: theme.backgroundElement },
                    pressed && styles.pressed,
                ]}
            >
                <Users size={24} color={theme.text} />
            </Pressable>
        </View>
    );

    if (data === null) {
        return (
            <View
                style={[
                    styles.screen,
                    {
                        backgroundColor: theme.background,
                        paddingTop: insets.top,
                    },
                ]}
            >
                {accountListButton}
                {accountTabs}
                <View style={styles.center}>
                    {loading || refreshing ? (
                        <ActivityIndicator />
                    ) : (
                        <>
                            <ThemedText>Rozvrh zatím není stažený</ThemedText>
                            <Button title='Stáhnout' onPress={onRefresh} />
                        </>
                    )}
                </View>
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
            {accountListButton}
            {accountTabs}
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
    header: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between", // nadpis vlevo, ikona vpravo
        paddingHorizontal: Spacing.three,
        paddingTop: Spacing.three,
        paddingBottom: Spacing.two,
    },
    headerButton: {
        padding: Spacing.two,
        borderRadius: 999, // kulaté tlačítko
    },
    pressed: {
        opacity: 0.6,
    },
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
    accountBar: {
        flexGrow: 0,
        borderBottomWidth: StyleSheet.hairlineWidth, // tenká čára pod účty
    },
    accounts: {
        gap: Spacing.three,
        paddingHorizontal: Spacing.three,
    },
    account: {
        paddingHorizontal: Spacing.one,
        paddingVertical: Spacing.two,
        borderBottomWidth: 2, // podtržení vybraného účtu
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
