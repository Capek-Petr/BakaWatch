import { LessonStatus, LessonView } from "@/baka/weekView";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import { StyleSheet, View } from "react-native";
import { ThemedText } from "./themed-text";

// Barva proužku vlevo a textu změny. Tmavší odstíny, aby byly čitelné
// i na světlém pozadí. normal = null → barva z tématu.
const STATUS_COLOR: Record<LessonStatus, string | null> = {
    normal: null,
    changed: "#D97706", // jantarová
    canceled: "#8A8F98", // šedá
    added: "#16A34A", // zelená
};

export function LessonRow({ lesson }: { lesson: LessonView }) {
    const theme = useTheme();
    const accent = STATUS_COLOR[lesson.status] ?? theme.backgroundSelected;
    const canceled = lesson.status === "canceled";
    return (
        <View
            style={[
                styles.row,
                {
                    backgroundColor: theme.backgroundElement,
                    borderLeftColor: accent,
                },
            ]}
        >
            <View style={styles.time}>
                <ThemedText type='smallBold'>{lesson.caption}</ThemedText>
                <ThemedText type='small' themeColor='textSecondary'>
                    {lesson.beginTime}
                    {"\n"}
                    {lesson.endTime}
                </ThemedText>
            </View>
            <View style={styles.info}>
                <ThemedText
                    type='smallBold'
                    themeColor={canceled ? "textSecondary" : "text"}
                    style={canceled ? styles.strike : undefined}
                >
                    {lesson.subjectAbbrev ?? "—"}
                </ThemedText>
                <ThemedText
                    type='small'
                    themeColor='textSecondary'
                    style={styles.detail}
                >
                    {[lesson.teacherName,
                    lesson.roomAbbrev].filter(Boolean).join(" · ")}
                </ThemedText>
                {lesson.changeText !== null && (
                    <ThemedText
                        type='small'
                        style={[styles.change, { color: accent }]}
                    >
                        {lesson.changeText}
                    </ThemedText>
                )}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        flexDirection: "row",
        gap: Spacing.three,
        paddingVertical: Spacing.two + Spacing.one,
        paddingHorizontal: Spacing.three,
        borderRadius: 12,
        borderLeftWidth: 4,
    },
    time: {
        width: 56, // začátek a konec pod sebou, nezalomí se ani při větším písmu
    },
    info: {
        flex: 1,
    },
    detail: {
        marginTop: Spacing.half,
    },
    change: {
        marginTop: Spacing.one,
    },
    strike: {
        textDecorationLine: "line-through",
    },
});
