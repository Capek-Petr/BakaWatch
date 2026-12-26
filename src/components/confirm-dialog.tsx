/**
 * Potvrzovací dialog, náhrada za Alert.alert (nativní dialog na Androidu
 * nejde stylovat).
 *
 * Dialog sám nic neskrývá, viditelnost řídí rodič přes visible. onCancel
 * se zavolá po klepnutí na zrušení, na ztmavené pozadí i po systémovém
 * "zpět". Klepnutí do karty dialog nezavře: karta je Pressable bez
 * onPress, takže klepnutí zachytí a k pozadí se nedostane.
 * destructive = nevratná akce, potvrzovací tlačítko je červené.
 */

import { useTheme } from "@/hooks/use-theme";
import { Spacing } from "@/constants/theme";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { ThemedText } from "./themed-text";

// stejné barvy jako odkazy a chyby v login.tsx
const ACCENT = "#3c87f7";
const DANGER = "#e5484d";

export interface ConfirmDialogProps {
    visible: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    cancelLabel?: string;
    destructive?: boolean;
    onConfirm: () => void;
    onCancel: () => void;
}

export function ConfirmDialog(props: ConfirmDialogProps) {
    const theme = useTheme();
    return (
        <Modal
            visible={props.visible}
            transparent
            animationType='fade'
            statusBarTranslucent
            navigationBarTranslucent
            onRequestClose={props.onCancel}
        >
            <Pressable onPress={props.onCancel} style={styles.backdrop}>
                <View style={styles.wrapper}>
                    <Pressable
                        style={[
                            styles.card,
                            { backgroundColor: theme.backgroundElement },
                        ]}
                    >
                        <ThemedText type='subtitle' style={styles.title}>
                            {props.title}
                        </ThemedText>
                        <ThemedText themeColor='textSecondary'>
                            {props.message}
                        </ThemedText>
                        <View style={styles.buttons}>
                            <Pressable
                                onPress={props.onCancel}
                                style={({ pressed }) => [
                                    styles.button,
                                    { backgroundColor: theme.backgroundSelected },
                                    pressed && styles.pressed,
                                ]}
                            >
                                <ThemedText type='smallBold'>
                                    {props.cancelLabel ?? "Zrušit"}
                                </ThemedText>
                            </Pressable>
                            <Pressable
                                onPress={props.onConfirm}
                                style={({ pressed }) => [
                                    styles.button,
                                    {
                                        // červená pro nevratné akce
                                        backgroundColor: props.destructive
                                            ? DANGER
                                            : ACCENT,
                                    },
                                    pressed && styles.pressed,
                                ]}
                            >
                                <ThemedText
                                    type='smallBold'
                                    style={styles.confirmText}
                                >
                                    {props.confirmLabel}
                                </ThemedText>
                            </Pressable>
                        </View>
                    </Pressable>
                </View>
            </Pressable>
        </Modal>
    );
}

const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        justifyContent: "center",
        padding: Spacing.four,
        backgroundColor: "rgba(0, 0, 0, 0.6)", // ztmavení obrazovky za dialogem
    },
    wrapper: {
        width: "100%",
        maxWidth: 420, // na tabletu se dialog neroztáhne přes celou šířku
        alignSelf: "center",
    },
    card: {
        borderRadius: 16,
        padding: Spacing.four,
        gap: Spacing.two,
    },
    title: {
        fontSize: 24,
        lineHeight: 30,
    },
    buttons: {
        flexDirection: "row",
        gap: Spacing.two,
        marginTop: Spacing.three,
    },
    button: {
        flex: 1, // obě tlačítka stejně široká
        alignItems: "center",
        paddingVertical: 12,
        borderRadius: 8,
    },
    confirmText: {
        color: "#fff",
    },
    pressed: {
        opacity: 0.6,
    },
});
