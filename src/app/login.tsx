import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Pressable,
    ScrollView,
    StyleSheet,
    TextInput,
} from "react-native";

import { ThemedText } from "@/components/themed-text";
import { useTheme } from "@/hooks/use-theme";
import {
    addAccountWithLogin,
    classifyLoginFailure,
    LOGIN_ERROR_MESSAGES,
} from "@/services/addAccount";
import { router } from "expo-router";
import { useState } from "react";
import { selectAccount } from "@/services/accounts";

export default function LoginScreen() {
    const theme = useTheme();
    const [baseUrl, setBaseUrl] = useState("");
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [schoolName, setSchoolName] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const canSubmit =
        baseUrl.trim() !== "" &&
        username.trim() !== "" &&
        password !== "" &&
        !loading;

    async function handleLogin() {
        if (!canSubmit) return;
        setLoading(true);
        setError(null);
        try {
            const acc = await addAccountWithLogin({
                baseUrl,
                username,
                password,
                schoolName,
            });
            await selectAccount(acc.id);
            if (router.canGoBack()) router.back();
            else router.replace("/");
        } catch (err) {
            setError(LOGIN_ERROR_MESSAGES[classifyLoginFailure(err)]);
        } finally {
            setLoading(false);
        }
    }

    return (
        <KeyboardAvoidingView
            behavior='padding'
            style={{ flex: 1, backgroundColor: theme.background }}
        >
            <ScrollView
                contentContainerStyle={styles.container}
                keyboardShouldPersistTaps='handled'
            >
                <ThemedText type='subtitle'>Přidat účet</ThemedText>
                <TextInput
                    value={baseUrl}
                    onChangeText={setBaseUrl}
                    placeholder='Adresa školy'
                    placeholderTextColor={theme.textSecondary}
                    autoCapitalize='none'
                    autoCorrect={false}
                    keyboardType='url'
                    autoComplete='url'
                    editable={!loading}
                    style={[
                        styles.input,
                        {
                            color: theme.text,
                            backgroundColor: theme.backgroundElement,
                        },
                    ]}
                />
                <TextInput
                    value={username}
                    onChangeText={setUsername}
                    placeholder='Uživatelské jméno'
                    placeholderTextColor={theme.textSecondary}
                    autoCapitalize='none'
                    autoCorrect={false}
                    autoComplete='username'
                    editable={!loading}
                    style={[
                        styles.input,
                        {
                            color: theme.text,
                            backgroundColor: theme.backgroundElement,
                        },
                    ]}
                />
                <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder='Heslo'
                    placeholderTextColor={theme.textSecondary}
                    autoCapitalize='none'
                    autoCorrect={false}
                    secureTextEntry
                    autoComplete='current-password'
                    editable={!loading}
                    style={[
                        styles.input,
                        {
                            color: theme.text,
                            backgroundColor: theme.backgroundElement,
                        },
                    ]}
                />
                <TextInput
                    value={schoolName}
                    onChangeText={setSchoolName}
                    placeholder='Název školy (nepovinné)'
                    placeholderTextColor={theme.textSecondary}
                    autoCapitalize='none'
                    autoCorrect={false}
                    autoComplete='off'
                    editable={!loading}
                    style={[
                        styles.input,
                        {
                            color: theme.text,
                            backgroundColor: theme.backgroundElement,
                        },
                    ]}
                />

                {error !== null && (
                    <ThemedText style={styles.error}>{error}</ThemedText>
                )}

                <Pressable
                    onPress={handleLogin}
                    disabled={!canSubmit}
                    style={({ pressed }) => [
                        styles.button,
                        (!canSubmit || pressed) && { opacity: 0.5 },
                    ]}
                >
                    {loading ? (
                        <ActivityIndicator color='#fff' />
                    ) : (
                        <ThemedText style={styles.buttonText}>
                            Přihlásit
                        </ThemedText>
                    )}
                </Pressable>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flexGrow: 1, justifyContent: "center", gap: 12, padding: 24 },
    input: {
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
        fontSize: 16,
    },
    button: {
        backgroundColor: "#3c87f7",
        borderRadius: 8,
        paddingVertical: 12,
        alignItems: "center",
    },
    buttonText: { color: "#fff", fontWeight: 700 },
    error: { color: "#e5484d" },
});
