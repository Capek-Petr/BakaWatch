/**
 * Obrazovka účtů.
 *
 * Ukáže seznam účtů a označí vybraný (getSelectedAccount, tedy ten, který
 * ukazuje rozvrh). Klepnutím na účet se vybere. Smazání se potvrzuje
 * dialogem a maže účet úplně (deleteAccountCompletely), včetně hesla
 * a uloženého rozvrhu. Po smazání se seznam načte znovu i při chybě,
 * protože účet už mohl ze seznamu zmizet. Během mazání jsou tlačítka
 * vypnutá.
 *
 * Ikona u účtu otevře dialog pro vlastní jméno (InputDialog). Text se
 * upraví přes normalizeDisplayName, prázdný vrátí přihlašovací jméno.
 *
 * "Přidat účet" otevře přihlášení, nový účet se tam rovnou vybere.
 */

import { ConfirmDialog } from "@/components/confirm-dialog";
import { InputDialog } from "@/components/input-dialog";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import {
    accountDisplayName,
    MAX_DISPLAY_NAME_LENGTH,
    normalizeDisplayName,
} from "@/services/accountName";
import {
    deleteAccountCompletely,
    getSelectedAccount,
    selectAccount,
} from "@/services/accounts";
import {
    AccountMeta,
    listAccounts,
    renameAccount,
} from "@/storage/accountList";
import { Link, router, useFocusEffect } from "expo-router";
import { Trash2, UserPen } from "lucide-react-native";
import { useCallback, useState } from "react";
import {
    Alert,
    FlatList,
    Pressable,
    RefreshControl,
    StyleSheet,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function AccountsScreen() {
    const theme = useTheme();
    const insets = useSafeAreaInsets();
    const [accounts, setAccounts] = useState<AccountMeta[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [busy, setBusy] = useState<boolean>(false);
    const [refreshing, setRefreshing] = useState<boolean>(false);
    const [toDelete, setToDelete] = useState<AccountMeta | null>(null);
    const [toRename, setToRename] = useState<AccountMeta | null>(null);

    const load = useCallback(async () => {
        setBusy(true);
        try {
            const list = await listAccounts();
            if (list.length === 0) {
                router.replace("/login");
            }
            setAccounts(list);
            setSelectedId((await getSelectedAccount())?.id ?? null);
        } finally {
            setBusy(false);
        }
    }, []);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load]),
    );

    function confirmDelete(account: AccountMeta) {
        setToDelete(account);
    }

    async function remove(account: AccountMeta) {
        setBusy(true);
        try {
            await deleteAccountCompletely(account.id);
        } catch {
            Alert.alert(
                "Účet se nepodařilo úplně smazat",
                "Zkus to prosím znovu.",
            );
        } finally {
            await load();
            setBusy(false);
        }
    }

    async function rename(text: string, account: AccountMeta) {
        setBusy(true);
        try {
            await renameAccount(account.id, normalizeDisplayName(text));
        } catch {
            Alert.alert(
                "Účet se nepodařilo přejmenovat",
                "Zkus to prosím znovu.",
            );
        } finally {
            await load();
            setBusy(false);
        }
    }

    function accountRow(account: AccountMeta) {
        const selected = account.id === selectedId;
        return (
            <Pressable
                onPress={async () => {
                    await selectAccount(account.id);
                    setSelectedId(account.id);
                }}
                disabled={busy}
                style={({ pressed }) => [
                    styles.row,
                    {
                        backgroundColor: theme.backgroundElement,
                        // vybraný účet má modrý okraj, ostatní průhledný
                        borderColor: selected ? ACCENT : "transparent",
                    },
                    (busy || pressed) && styles.dimmed,
                ]}
            >
                <View style={styles.info}>
                    <ThemedText type='smallBold'>
                        {accountDisplayName(account)}
                    </ThemedText>
                    <ThemedText type='small' themeColor='textSecondary'>
                        {/* s vlastním jménem ukáže i přihlašovací jméno */}
                        {account.displayName
                            ? `${account.username} · ${account.schoolName}`
                            : account.schoolName}
                    </ThemedText>
                    {selected && (
                        <ThemedText type='smallBold' style={styles.selected}>
                            Vybraný
                        </ThemedText>
                    )}
                </View>
                <Pressable
                    onPress={() => setToRename(account)}
                    disabled={busy}
                    hitSlop={Spacing.two} // větší plocha pro klepnutí
                    style={({ pressed }) => [
                        styles.rename,
                        pressed && styles.dimmed,
                    ]}
                    accessibilityLabel='Přejmenovat'
                >
                    <UserPen size={20} color={theme.textSecondary} />
                </Pressable>
                <Pressable
                    onPress={() => confirmDelete(account)}
                    disabled={busy}
                    hitSlop={Spacing.two} // větší plocha pro klepnutí
                    style={({ pressed }) => [
                        styles.delete,
                        pressed && styles.dimmed,
                    ]}
                    accessibilityLabel='Smazat'
                >
                    <Trash2 size={20} color={DANGER} />
                </Pressable>
            </Pressable>
        );
    }

    async function onRefresh() {
        setRefreshing(true);
        try {
            await load(); // načte z cache znovu
        } finally {
            setRefreshing(false);
        }
    }

    return (
        <View
            style={[
                styles.screen,
                { backgroundColor: theme.background, paddingTop: insets.top },
            ]}
        >
            <ThemedText type='subtitle' style={styles.title}>
                Účty
            </ThemedText>
            <FlatList
                data={accounts}
                keyExtractor={(acc) => acc.id}
                renderItem={({ item }) => accountRow(item)}
                contentContainerStyle={styles.list}
                ListEmptyComponent={
                    <ThemedText themeColor='textSecondary' style={styles.empty}>
                        Žádný účet
                    </ThemedText>
                }
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                    />
                }
            />
            {__DEV__ && (
                <Link href='/debug' style={styles.debugLink}>
                    <ThemedText type='linkPrimary'>Ladění</ThemedText>
                </Link>
            )}
            <Pressable
                onPress={() => router.push("/login")}
                disabled={busy}
                style={({ pressed }) => [
                    styles.add,
                    // odsazení od navigační lišty dole
                    { marginBottom: insets.bottom + Spacing.three },
                    (busy || pressed) && styles.dimmed,
                ]}
            >
                <ThemedText style={styles.addText}>Přidat účet</ThemedText>
            </Pressable>
            <ConfirmDialog
                visible={toDelete !== null}
                title='Smazat účet?'
                message={
                    toDelete
                        ? `Účet ${accountDisplayName(toDelete)} (${toDelete.schoolName}) se smaže z telefonu i s uloženým heslem a rozvrhem.`
                        : ""
                }
                confirmLabel='Smazat'
                destructive
                onCancel={() => setToDelete(null)}
                onConfirm={() => {
                    const acc = toDelete;
                    setToDelete(null);
                    if (acc) remove(acc);
                }}
            />

            {toRename !== null && (
                <InputDialog
                    visible
                    initialValue={toRename.displayName ?? ""}
                    title='Přejmenovat účet'
                    message='Prázdné jméno vrátí původní.'
                    inputPlaceholder={toRename.username}
                    maxLength={MAX_DISPLAY_NAME_LENGTH}
                    confirmLabel='Uložit'
                    onConfirm={(text: string) => {
                        const acc = toRename;
                        setToRename(null);
                        if (acc) rename(text, acc);
                    }}
                    onCancel={() => setToRename(null)}
                />
            )}
        </View>
    );
}

// stejná modrá jako odkazy a tlačítko v login.tsx
const ACCENT = "#3c87f7";
// stejná červená jako chyby v login.tsx a tlačítko Smazat v dialogu
const DANGER = "#e5484d";

const styles = StyleSheet.create({
    screen: {
        flex: 1,
    },
    title: {
        paddingHorizontal: Spacing.three,
        paddingTop: Spacing.three,
        paddingBottom: Spacing.two,
    },
    list: {
        gap: Spacing.two,
        padding: Spacing.three,
        flexGrow: 1,
    },
    row: {
        flexDirection: "row",
        alignItems: "center",
        gap: Spacing.three,
        padding: Spacing.three,
        borderRadius: 12,
        borderWidth: 2,
    },
    info: {
        flex: 1, // zabere místo, tlačítko Smazat zůstane vpravo
        gap: Spacing.half,
    },
    selected: {
        color: ACCENT,
        marginTop: Spacing.one,
    },
    rename: {
        padding: Spacing.one, // ikona je menší než text, plochu dorovná hitSlop
    },
    delete: {
        padding: Spacing.one, // stejně jako rename, ikony jsou zarovnané
    },
    dimmed: {
        opacity: 0.5,
    },
    empty: {
        textAlign: "center",
        marginTop: Spacing.six,
    },
    debugLink: {
        alignSelf: "center",
        marginBottom: Spacing.three,
    },
    add: {
        marginHorizontal: Spacing.three,
        backgroundColor: ACCENT,
        borderRadius: 8,
        paddingVertical: 12,
        alignItems: "center",
    },
    addText: {
        color: "#fff",
        fontWeight: 700,
    },
});
