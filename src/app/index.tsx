import { listAccounts } from "@/storage/accountList";
import { Redirect, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";

export default function HomeScreen() {
    const [hasAccounts, setHasAccounts] = useState<boolean | null>(null); // null = ještě nevím

    const load = useCallback(async () => {
        const list = await listAccounts();
        setHasAccounts(list.length > 0);
    }, []);

    useFocusEffect(
        useCallback(() => {
            load();
        }, [load]),
    );

    if (hasAccounts === false) return <Redirect href='/login' />;
    if (hasAccounts === true) return <Redirect href='/timetable' />;
    return null;
}
