/**
 * Potvrzovací dialog: nadpis, text a tlačítka Zrušit / potvrdit.
 * Postavený na Dialog (viz dialog.tsx). onCancel se zavolá po klepnutí
 * na zrušení, na ztmavené pozadí i po systémovém "zpět".
 * destructive = nevratná akce, potvrzovací tlačítko je červené.
 */

import { ThemedText } from "./themed-text";
import { Dialog, DialogButton, DialogButtons } from "./dialog";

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
    return (
        <Dialog
            visible={props.visible}
            title={props.title}
            onClose={props.onCancel}
        >
            <ThemedText themeColor='textSecondary'>{props.message}</ThemedText>
            <DialogButtons>
                <DialogButton
                    label={props.cancelLabel ?? "Zrušit"}
                    onPress={props.onCancel}
                />
                <DialogButton
                    label={props.confirmLabel}
                    onPress={props.onConfirm}
                    variant={props.destructive ? "danger" : "primary"}
                />
            </DialogButtons>
        </Dialog>
    );
}
