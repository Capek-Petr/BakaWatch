/**
 * Základ pro vlastní dialogy (nativní Alert.alert na Androidu nejde
 * stylovat).
 *
 * Dialog: ztmavené pozadí, karta s nadpisem a libovolným obsahem
 * (children). Sám nic neskrývá, viditelnost řídí rodič přes visible.
 * onClose se zavolá po klepnutí na ztmavené pozadí a po systémovém "zpět".
 * Klepnutí do karty dialog nezavře: karta je Pressable bez onPress, takže
 * klepnutí zachytí a k pozadí se nedostane. KeyboardAvoidingView posune
 * kartu nad klávesnici, když dialog obsahuje textové políčko.
 *
 * DialogButtons: řada tlačítek pod obsahem, tlačítka jsou stejně široká.
 * DialogButton: tlačítko ve variantě
 *   "secondary" (šedé, zrušit), "primary" (modré), "danger" (červené,
 *   nevratná akce).
 */

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { ReactNode } from "react";
import {
    KeyboardAvoidingView,
    Modal,
    Pressable,
    StyleSheet,
    View,
} from "react-native";

// stejné barvy jako odkazy a chyby v login.tsx
const ACCENT = "#3c87f7";
const DANGER = "#e5484d";

export interface DialogProps {
    visible: boolean;
    title: string;
    onClose: () => void;
    children: ReactNode;
}

export function Dialog({ visible, title, onClose, children }: DialogProps) {
    const theme = useTheme();
    return (
        <Modal
            visible={visible}
            transparent
            animationType='fade'
            statusBarTranslucent
            navigationBarTranslucent
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView behavior='padding' style={styles.flex}>
                <Pressable onPress={onClose} style={styles.backdrop}>
                    <View style={styles.wrapper}>
                        <Pressable
                            style={[
                                styles.card,
                                { backgroundColor: theme.backgroundElement },
                            ]}
                        >
                            <ThemedText type='subtitle' style={styles.title}>
                                {title}
                            </ThemedText>
                            {children}
                        </Pressable>
                    </View>
                </Pressable>
            </KeyboardAvoidingView>
        </Modal>
    );
}

export function DialogButtons({ children }: { children: ReactNode }) {
    return <View style={styles.buttons}>{children}</View>;
}

export type DialogButtonVariant = "secondary" | "primary" | "danger";

export interface DialogButtonProps {
    label: string;
    onPress: () => void;
    variant?: DialogButtonVariant; // výchozí "secondary"
    disabled?: boolean;
}

export function DialogButton({
    label,
    onPress,
    variant = "secondary",
    disabled = false,
}: DialogButtonProps) {
    const theme = useTheme();
    const background =
        variant === "danger"
            ? DANGER
            : variant === "primary"
              ? ACCENT
              : theme.backgroundSelected;
    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            style={({ pressed }) => [
                styles.button,
                { backgroundColor: background },
                (pressed || disabled) && styles.dimmed,
            ]}
        >
            <ThemedText
                type='smallBold'
                // na barevném pozadí bílý text, na šedém podle tématu
                style={variant !== "secondary" && styles.lightText}
            >
                {label}
            </ThemedText>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    flex: {
        flex: 1,
    },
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
        flex: 1, // tlačítka stejně široká
        alignItems: "center",
        paddingVertical: 12,
        borderRadius: 8,
    },
    lightText: {
        color: "#fff",
    },
    dimmed: {
        opacity: 0.6,
    },
});
