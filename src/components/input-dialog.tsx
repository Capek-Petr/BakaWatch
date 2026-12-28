/**
 * Dialog s textovým políčkem: nadpis, nepovinný popis, políčko a tlačítka
 * Zrušit / potvrdit. Postavený na Dialog (viz dialog.tsx). onConfirm dostane
 * napsaný text, zavolá se i klávesou Enter. onCancel se zavolá po klepnutí
 * na zrušení, na ztmavené pozadí i po systémovém "zpět".
 *
 * Text políčka se nastaví z initialValue jen při vytvoření komponenty.
 * Rodič proto dialog vykresluje podmíněně ({x !== null && <InputDialog
 * visible ... />}), aby každé otevření začínalo s čerstvou hodnotou.
 */

import { useState } from "react";
import { useTheme } from "@/hooks/use-theme";
import { KeyboardTypeOptions, StyleSheet, TextInput } from "react-native";
import { Dialog, DialogButton, DialogButtons } from "./dialog";
import { ThemedText } from "./themed-text";

export interface InputDialogProps {
    visible: boolean;
    title: string;
    message?: string;
    initialValue?: string;
    inputPlaceholder?: string;
    keyboardType?: KeyboardTypeOptions;
    maxLength?: number;
    confirmLabel: string;
    cancelLabel?: string;
    onConfirm: (text: string) => void;
    onCancel: () => void;
}

export function InputDialog(props: InputDialogProps) {
    const theme = useTheme();
    const [text, setText] = useState(props.initialValue ?? "");

    return (
        <Dialog
            visible={props.visible}
            title={props.title}
            onClose={props.onCancel}
        >
            {props.message !== undefined && (
                <ThemedText themeColor='textSecondary'>
                    {props.message}
                </ThemedText>
            )}
            <TextInput
                onChangeText={setText}
                value={text}
                placeholder={props.inputPlaceholder}
                keyboardType={props.keyboardType}
                maxLength={props.maxLength}
                onSubmitEditing={() => props.onConfirm(text)}
                autoFocus
                placeholderTextColor={theme.textSecondary}
                style={[
                    styles.input,
                    {
                        color: theme.text,
                        // o stupeň světlejší než karta dialogu, ať je vidět
                        backgroundColor: theme.backgroundSelected,
                    },
                ]}
            />
            <DialogButtons>
                <DialogButton
                    label={props.cancelLabel ?? "Zrušit"}
                    onPress={props.onCancel}
                />
                <DialogButton
                    label={props.confirmLabel}
                    onPress={() => props.onConfirm(text)}
                    variant='primary'
                />
            </DialogButtons>
        </Dialog>
    );
}

const styles = StyleSheet.create({
    // stejné rozměry jako políčka v login.tsx
    input: {
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 16,
        marginTop: 8,
    },
});
