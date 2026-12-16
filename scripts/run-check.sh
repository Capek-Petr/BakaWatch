#!/usr/bin/env bash
# Ručně spustí kontrolu rozvrhu na pozadí (job WorkManageru) přes adb
# a chvíli ukazuje JS log aplikace.
#
# Použití: scripts/run-check.sh [-s SERIAL] [-t SEKUNDY]
#   -s SERIAL    zařízení (adb devices); bez něj jediné připojené
#   -t SEKUNDY   jak dlouho sledovat log (výchozí 30, 0 = nesledovat)
#
# Aplikaci nejdřív zavři swipem z posledních aplikací. "Vynutit ukončení"
# ji uvede do stavu stopped a Android pak její joby nespouští.

set -euo pipefail

PACKAGE="cz.lvicek07.bakawatch"
SERIAL=""
WATCH=30

while getopts "s:t:h" opt; do
    case "$opt" in
        s) SERIAL="$OPTARG" ;;
        t) WATCH="$OPTARG" ;;
        *) sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    esac
done

ADB=(adb)
[[ -n "$SERIAL" ]] && ADB=(adb -s "$SERIAL")

# Najde job, který pro aplikaci naplánoval WorkManager (ID se mění po každém běhu).
# Řádek vypadá takto (jmenný prostor je na Androidu 14+, na starších chybí):
#   JOB androidx.work.systemjobscheduler:u0a510/12: fb980ea #BackgroundTaskWork#@…@cz.lvicek07.bakawatch/…
JOB_LINE=$("${ADB[@]}" shell dumpsys jobscheduler \
    | grep -oE "JOB ([A-Za-z0-9._]+:)?u0a[0-9]+/[0-9]+: [0-9a-f]+ #BackgroundTaskWork#@androidx\.work\.systemjobscheduler@${PACKAGE//./\\.}" \
    | head -1 || true)

if [[ -z "$JOB_LINE" ]]; then
    echo "Job pro $PACKAGE nenalezen. Otevři aplikaci (zaregistruje ho) a zkus to znovu." >&2
    exit 1
fi

JOB_ID=$(sed -E 's|^JOB ([A-Za-z0-9._]+:)?u0a[0-9]+/([0-9]+):.*|\2|' <<<"$JOB_LINE")
NAMESPACE=$(sed -nE 's|^JOB ([A-Za-z0-9._]+):u0a.*|\1|p' <<<"$JOB_LINE")
NS_ARGS=()
[[ -n "$NAMESPACE" ]] && NS_ARGS=(-n "$NAMESPACE")

echo "Spouštím job $JOB_ID${NAMESPACE:+ (jmenný prostor $NAMESPACE)}…"
"${ADB[@]}" shell cmd jobscheduler run -f "${NS_ARGS[@]}" "$PACKAGE" "$JOB_ID"

if [[ "$WATCH" -gt 0 ]]; then
    echo "Log aplikace (${WATCH} s, Ctrl+C ukončí):"
    timeout "$WATCH" "${ADB[@]}" logcat -T 1 -s ReactNativeJS:V || true
fi
