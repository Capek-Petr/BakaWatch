#!/usr/bin/env bash
# Lokální Android build BakaWatch s kontrolami a testy.
#
# Použití:
#   scripts/build.sh [volby]
#
# Volby:
#   -p, --profile NAME   profil z eas.json (výchozí: development)
#   -i, --install        po buildu nainstalovat APK přes adb
#   -s, --serial ID      zařízení pro adb (např. emulator-5554); bez něj
#                        se použije jediné připojené zařízení
#       --checks-only    jen kontroly a testy, bez buildu
#       --skip-tests     přeskočit testy (jen pro rychlé pokusy)
#   -h, --help           nápověda
#
# Proměnné: EAS_WORKDIR_BASE (výchozí ~/eas-build), KEEP_WORKDIR=1
# (nechá pracovní složku buildu pro ladění).
#
# Kroky: nástroje → kontrola tajemství → tsc → lint → jest ve třech
# časových pásmech → expo-doctor (jen varování) → eas build --local → adb install.

set -euo pipefail

PROFILE="development"
INSTALL=0
SERIAL=""
CHECKS_ONLY=0
SKIP_TESTS=0
TIMEZONES=("Europe/Prague" "America/Los_Angeles" "Pacific/Auckland")
PACKAGE="cz.lvicek07.bakawatch"

usage() { awk 'NR>1 && /^#/ {sub(/^# ?/, ""); print; next} NR>1 {exit}' "$0"; }

while [[ $# -gt 0 ]]; do
    case "$1" in
        -p|--profile) PROFILE="${2:?chybí název profilu}"; shift 2 ;;
        -i|--install) INSTALL=1; shift ;;
        -s|--serial) SERIAL="${2:?chybí ID zařízení}"; shift 2 ;;
        --checks-only) CHECKS_ONLY=1; shift ;;
        --skip-tests) SKIP_TESTS=1; shift ;;
        -h|--help) usage; exit 0 ;;
        *) echo "Neznámá volba: $1" >&2; usage >&2; exit 2 ;;
    esac
done

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [[ -t 1 ]]; then
    BOLD=$'\e[1m'; RED=$'\e[31m'; GREEN=$'\e[32m'; YELLOW=$'\e[33m'; RESET=$'\e[0m'
else
    BOLD=""; RED=""; GREEN=""; YELLOW=""; RESET=""
fi
step() { echo; echo "${BOLD}▶ $*${RESET}"; }
ok()   { echo "${GREEN}✓ $*${RESET}"; }
warn() { echo "${YELLOW}! $*${RESET}"; }
die()  { echo "${RED}✗ $*${RESET}" >&2; exit 1; }

START=$(date +%s)

# --- 1. Nástroje ---------------------------------------------------------
step "Nástroje"
for cmd in node npx git; do
    command -v "$cmd" >/dev/null || die "Chybí '$cmd'."
done
if [[ $CHECKS_ONLY -eq 0 ]]; then
    command -v eas >/dev/null || die "Chybí EAS CLI (npm i -g eas-cli)."
    command -v java >/dev/null || die "Chybí Java (potřeba pro Gradle)."
    [[ -n "${ANDROID_HOME:-}${ANDROID_SDK_ROOT:-}" || -d "$HOME/Android/Sdk" ]] \
        || die "Nenalezeno Android SDK (ANDROID_HOME)."
fi
if [[ $INSTALL -eq 1 ]]; then
    command -v adb >/dev/null || die "Chybí adb."
fi
[[ -d node_modules ]] || die "Chybí node_modules, spusť 'npm install'."
ok "node $(node --version)"

# --- 2. Tajemství --------------------------------------------------------
# Hledá v souborech, které by šly do gitu (sledované + nové neignorované).
step "Kontrola tajemství"
mapfile -t FILES < <(git ls-files --cached --others --exclude-standard)
SECRET_HITS=""
if [[ ${#FILES[@]} -gt 0 ]]; then
    # JWT (access tokeny Bakalářů) a pole s tokeny/heslem s dlouhou hodnotou.
    SECRET_HITS=$(printf '%s\0' "${FILES[@]}" \
        | xargs -0 grep -IlE \
            -e 'eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}' \
            -e '"(access_token|refresh_token|password)"[[:space:]]*:[[:space:]]*"[^"]{20,}"' \
            -- 2>/dev/null || true)
fi
if [[ -n "$SECRET_HITS" ]]; then
    echo "$SECRET_HITS"
    die "Možné tokeny nebo hesla v souborech výše. Zkontroluj je (fixtury musí být anonymizované)."
fi
ok "Žádné tokeny v souborech pro git"

# --- 3. Typy -------------------------------------------------------------
step "TypeScript (tsc --noEmit)"
npx tsc --noEmit || die "Chyby typů."
ok "Typy v pořádku"

# --- 4. Lint -------------------------------------------------------------
step "Lint (expo lint)"
npx expo lint || die "Lint hlásí chyby (varování build nezastaví)."
ok "Lint bez chyb"

# --- 5. Testy ------------------------------------------------------------
if [[ $SKIP_TESTS -eq 1 ]]; then
    warn "Testy přeskočeny (--skip-tests)"
else
    for tz in "${TIMEZONES[@]}"; do
        step "Testy (TZ=$tz)"
        TZ="$tz" npx jest --ci --silent || die "Testy selhaly v pásmu $tz."
        ok "Testy prošly v pásmu $tz"
    done
fi

# --- 6. expo-doctor (jen varování) ---------------------------------------
step "expo-doctor"
if npx expo-doctor; then
    ok "expo-doctor bez nálezů"
else
    warn "expo-doctor něco hlásí (build nezastaví, ale přečti si to)"
fi

if [[ $CHECKS_ONLY -eq 1 ]]; then
    echo
    ok "Všechny kontroly prošly ($(( $(date +%s) - START )) s)"
    exit 0
fi

# --- 7. Build ------------------------------------------------------------
step "EAS build --local (profil: $PROFILE)"
if [[ -n "$(git status --porcelain)" ]]; then
    warn "Pracovní strom obsahuje necommitnuté změny, build je obsahuje taky."
fi
mkdir -p builds
STAMP="$(date +%Y%m%d-%H%M)"
COMMIT="$(git rev-parse --short HEAD)"
OUTPUT="$ROOT/builds/bakawatch-$PROFILE-$STAMP-$COMMIT.apk"

# EAS vyžaduje prázdnou pracovní složku, proto má každý build vlastní
# podsložku. Po skončení (i neúspěšném) se smaže, má i několik GB.
# KEEP_WORKDIR=1 ji ponechá pro ladění.
WORKDIR_BASE="${EAS_WORKDIR_BASE:-$HOME/eas-build}"
mkdir -p "$WORKDIR_BASE"
EAS_LOCAL_BUILD_WORKINGDIR="$(mktemp -d "$WORKDIR_BASE/build-$STAMP-XXXXXX")"
export EAS_LOCAL_BUILD_WORKINGDIR
cleanup_workdir() {
    if [[ "${KEEP_WORKDIR:-0}" == "1" ]]; then
        warn "Pracovní složka ponechána: $EAS_LOCAL_BUILD_WORKINGDIR"
    elif [[ "$EAS_LOCAL_BUILD_WORKINGDIR" == "$WORKDIR_BASE"/build-* ]]; then
        rm -rf -- "$EAS_LOCAL_BUILD_WORKINGDIR"
    fi
}
trap cleanup_workdir EXIT
echo "Pracovní složka: $EAS_LOCAL_BUILD_WORKINGDIR"

eas build --local --platform android --profile "$PROFILE" --output "$OUTPUT" \
    || die "Build selhal."
[[ -f "$OUTPUT" ]] || die "Build skončil, ale soubor $OUTPUT nevznikl."
ok "APK: $OUTPUT ($(du -h "$OUTPUT" | cut -f1))"

# --- 8. Instalace --------------------------------------------------------
if [[ $INSTALL -eq 1 ]]; then
    step "Instalace přes adb"
    ADB=(adb)
    if [[ -n "$SERIAL" ]]; then
        ADB=(adb -s "$SERIAL")
    else
        mapfile -t DEVICES < <(adb devices | awk 'NR>1 && $2=="device" {print $1}')
        [[ ${#DEVICES[@]} -eq 0 ]] && die "Není připojené žádné zařízení."
        [[ ${#DEVICES[@]} -gt 1 ]] && die "Připojeno víc zařízení (${DEVICES[*]}), vyber je přes --serial."
        ADB=(adb -s "${DEVICES[0]}")
    fi
    # -r zachová data aplikace (účty, cache, přihlašovací údaje).
    "${ADB[@]}" install -r "$OUTPUT" || die "Instalace selhala."
    ok "Nainstalováno ($PACKAGE)"
fi

echo
ok "Hotovo za $(( ($(date +%s) - START) / 60 )) min"
