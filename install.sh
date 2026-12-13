#!/usr/bin/env bash
# spotify-ai installer — Linux (Spotify from the official apt repository) and macOS.
#
# From a copy of the repository:
#   ./install.sh                     install or repair (safe to run again)
# Without one (downloads what it needs from GitHub):
#   curl -fsSL https://raw.githubusercontent.com/ganfay/spotify-ai/main/install.sh | bash
#   (options then go after "bash -s --", for example: ... | bash -s -- --uninstall)
#
#   --adblock off         do not install the ad blocker at all (default: on;
#                         when installed it can also be switched in the app's Settings)
#   --block-reports off   let Spotify send crash reports and interface logs to its
#                         developers (on = stop them, the default)
#   --titlebar slim       Linux, GNOME 44 or newer: a thin dark title bar instead of
#                         the grey one (system = GNOME's own, the default). It styles
#                         the bars GNOME draws for every older (X11) app, not only
#                         Spotify; seen after logging out and back in
#   --force               macOS: do not ask when Spotify is newer than the tested version
#   --clean-spotify yes   macOS: when the installed Spotify was changed by another mod,
#                         replace it with a clean copy without asking (no = keep it)
#   --uninstall           return Spotify to its original state
#
# Choices are remembered, so a later plain run keeps them.
# Listening statistics (Recently played, Wrapped) are never blocked.
#
# What it does (variant B, docs/DECISIONS.md):
#   1. macOS only: installs Spotify from Spotify's own server if it is missing;
#   2. stops Spotify auto-updates (Linux: apt hold; macOS: a locked updater folder);
#   3. Linux only: lets your user write to the Spotify folder (needed by Spicetify);
#   4. installs Spicetify at a pinned version into ~/.spicetify;
#   5. installs the adblockify extension at a pinned commit;
#   6. installs the AI Playlists app and the looks (a theme folder with Spotify's
#      own colours, and a small startup extension that applies a chosen look);
#   7. applies everything to Spotify.
# Downloads are checked by SHA-256 (Spotify's own disk image: by its code signature).
# Windows has its own installer: install.cmd / install.ps1.
# Must run with the bash 3.2 that macOS ships.

set -euo pipefail

BASE_URL="${SPOTIFY_AI_BASE_URL:-https://raw.githubusercontent.com/ganfay/spotify-ai/main}"
HERE=""
if [[ -n "${BASH_SOURCE[0]:-}" && -f "${BASH_SOURCE[0]}" ]]; then
  HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fi
WORK=""   # temporary folder, removed on exit

SPICETIFY_HOME="${HOME}/.spicetify"
SPICETIFY="${SPICETIFY_HOME}/spicetify"
SPICETIFY_CONFIG_DIR="${HOME}/.config/spicetify"
EXTENSION="spotify-ai-adblock.js"
OLD_EXTENSION="adblock.js"   # name used by earlier versions of this installer
AGENT_APP="ai-playlists"
CORE_EXTENSION="spotify-ai-core.js"   # applies the saved look; first-start hint
THEME="spotify-ai"                    # theme folder: stock colours + the looks' styles
THEME_BEFORE_FILE="${HOME}/.config/spotify-ai/theme-before"
AGENT_SOURCE=""
MPRIS="org.mpris.MediaPlayer2.spotify"
OPTIONS_FILE="${HOME}/.config/spotify-ai/options"
# Spicetify's "restore" deletes this file of Spotify and never brings it back. A copy
# is kept here and returned on uninstall, so that Spotify really is as it was
# (on macOS its signature is valid again).
KEEP_DIR="${HOME}/.config/spotify-ai/originals"
KEEP_FILE="native-licenses.html"
# Written when THIS installer put Spicetify there. Without it, uninstall leaves a
# Spicetify the user set up themselves alone and removes only our parts.
OURS_MARKER="${SPICETIFY_HOME}/.installed-by-spotify-ai"
ME="$(id -un)"

# Set by detect_os.
OS=""              # linux | macos
ARCH=""            # amd64 | arm64 (as in Spicetify's file names)
SPOTIFY_DIR=""     # the folder that holds Apps/
SPOTIFY_APP="/Applications/Spotify.app"
PREFS=""
PROCESS=""
REINSTALL_HINT=""
UPDATE_DIR="${HOME}/Library/Application Support/Spotify/PersistentCache/Update"
FORCE=0
CLEAN_SPOTIFY=""   # yes | no | "" = ask in the terminal

# Defaults; overwritten by the saved choices and then by command-line flags.
ADBLOCK="on"
BLOCK_REPORTS="on"
TITLEBAR="system"

say()  { printf '\n==> %s\n' "$*"; }
info() { printf '    %s\n' "$*"; }
die()  { printf '\nERROR: %s\n' "$*" >&2; exit 1; }

need() { command -v "$1" >/dev/null || die "'$1' is required but not installed."; }

cleanup() { [[ -z "${WORK}" ]] || rm -rf "${WORK}"; }

# The language for the messages a person has to understand (questions, errors, the
# last line). Progress lines stay English. SPOTIFY_AI_LANG=uk|ru|de|en overrides.
UI_LANG="en"
detect_language() {
  local raw="${SPOTIFY_AI_LANG:-}"
  if [[ -z "${raw}" && "${OS}" == "macos" ]]; then raw="$(defaults read -g AppleLocale 2>/dev/null || true)"; fi
  [[ -n "${raw}" ]] || raw="${LC_ALL:-${LC_MESSAGES:-${LANG:-en}}}"
  case "${raw}" in
    uk*) UI_LANG="uk" ;;
    ru*) UI_LANG="ru" ;;
    de*) UI_LANG="de" ;;
    *) UI_LANG="en" ;;
  esac
}

# T key [values…] prints a message in the user's language.
T() {
  local fmt
  # >>> texts (generated by scripts/dev/gen-installer-texts.py; do not edit by hand)
  case "$1" in
    newer_1)
      case "${UI_LANG}" in
        uk) fmt='Spotify %s новіший за перевірену версію %s. Зазвичай усе працює; якщо ні — видалення поверне Spotify як був.' ;;
        ru) fmt='Spotify %s новее проверенной версии %s. Обычно всё работает; если нет — удаление вернёт Spotify как был.' ;;
        de) fmt='Spotify %s ist neuer als die getestete Version %s. Meist funktioniert es; wenn nicht, stellt die Deinstallation Spotify wieder her.' ;;
        *) fmt='Spotify %s is newer than the tested %s. It usually works; if it does not, uninstalling brings Spotify back.' ;;
      esac ;;
    newer_ask)
      case "${UI_LANG}" in
        uk) fmt='Спробувати?' ;;
        ru) fmt='Попробовать?' ;;
        de) fmt='Trotzdem versuchen?' ;;
        *) fmt='Try anyway?' ;;
      esac ;;
    newer_stop)
      case "${UI_LANG}" in
        uk) fmt='Spotify %s новіший за останню перевірену версію (%s). Нічого не змінено. Запусти ще раз і відповідай «так», або дочекайся оновлення інсталятора.' ;;
        ru) fmt='Spotify %s новее последней проверенной версии (%s). Ничего не изменено. Запусти ещё раз и ответь «да», или дождись обновления установщика.' ;;
        de) fmt='Spotify %s ist neuer als die neueste getestete Version (%s). Nichts wurde geändert. Starte es erneut und antworte mit Ja, oder warte auf ein Update dieses Installers.' ;;
        *) fmt='Spotify %s is newer than the newest tested version (%s). Nothing was changed. Run this again and answer yes, or wait for an update of this installer.' ;;
      esac ;;
    newer_force)
      case "${UI_LANG}" in
        uk) fmt='Spotify %s новіший за перевірену версію %s. Пробую все одно.' ;;
        ru) fmt='Spotify %s новее проверенной версии %s. Пробую всё равно.' ;;
        de) fmt='Spotify %s ist neuer als die getestete Version %s. Versuche es trotzdem.' ;;
        *) fmt='Spotify %s is newer than the tested %s. Trying anyway.' ;;
      esac ;;
    mod_1)
      case "${UI_LANG}" in
        uk) fmt='Цей Spotify кимось змінено (інший мод або зламана копія).' ;;
        ru) fmt='Этот Spotify кем-то изменён (другой мод или взломанная копия).' ;;
        de) fmt='Dieses Spotify wurde verändert (eine andere Mod oder eine gecrackte Kopie).' ;;
        *) fmt='This Spotify was modified (another mod, or a cracked copy).' ;;
      esac ;;
    mod_2)
      case "${UI_LANG}" in
        uk) fmt='Його можна замінити чистим від Spotify: вхід в акаунт збережеться, плейлисти в безпеці.' ;;
        ru) fmt='Его можно заменить чистым от Spotify: вход в аккаунт сохранится, плейлисты в безопасности.' ;;
        de) fmt='Ein sauberes von Spotify kann es ersetzen: Du bleibst angemeldet, Playlists sind sicher.' ;;
        *) fmt='A clean one from Spotify can replace it: you stay logged in, playlists are safe.' ;;
      esac ;;
    mod_3)
      case "${UI_LANG}" in
        uk) fmt='(Якщо лишити: реклама може лишитись, AI Playlists може не з'\''явитись, Spotify може відкритись порожнім.)' ;;
        ru) fmt='(Если оставить: реклама может остаться, AI Playlists может не появиться, Spotify может открыться пустым.)' ;;
        de) fmt='(Wenn du es behältst: Werbung kann bleiben, AI Playlists erscheint vielleicht nicht, Spotify öffnet sich vielleicht leer.)' ;;
        *) fmt='(Keeping it: ads may stay, AI Playlists may not appear, Spotify may open empty.)' ;;
      esac ;;
    mod_ask)
      case "${UI_LANG}" in
        uk) fmt='Замінити на чистий Spotify?' ;;
        ru) fmt='Заменить на чистый Spotify?' ;;
        de) fmt='Durch ein sauberes Spotify ersetzen?' ;;
        *) fmt='Replace it with a clean Spotify?' ;;
      esac ;;
    mod_keep)
      case "${UI_LANG}" in
        uk) fmt='Лишаю змінений Spotify. Якщо щось не працюватиме — запусти ще раз і відповідай «так».' ;;
        ru) fmt='Оставляю изменённый Spotify. Если что-то не будет работать — запусти ещё раз и ответь «да».' ;;
        de) fmt='Das veränderte Spotify bleibt. Wenn etwas nicht funktioniert, starte erneut und antworte mit Ja.' ;;
        *) fmt='Keeping the modified Spotify. If something does not work, run this again and answer yes.' ;;
      esac ;;
    open_once)
      case "${UI_LANG}" in
        uk) fmt='Відкрий Spotify, увійди в акаунт, закрий його і запусти це ще раз.' ;;
        ru) fmt='Открой Spotify, войди в аккаунт, закрой его и запусти это ещё раз.' ;;
        de) fmt='Öffne Spotify, melde dich an, schließe es und starte das hier erneut.' ;;
        *) fmt='Open Spotify, log in, close it, then run this again.' ;;
      esac ;;
    app_mgmt)
      case "${UI_LANG}" in
        uk) fmt='macOS не дозволяє цьому терміналу змінювати програми. Відкрий Системні налаштування > Конфіденційність і безпека > Керування програмами, увімкни свій термінал, повністю закрий його, відкрий знову і запусти це ще раз.' ;;
        ru) fmt='macOS не разрешает этому терминалу изменять программы. Открой Системные настройки > Конфиденциальность и безопасность > Управление приложениями, включи свой терминал, полностью закрой его, открой снова и запусти это ещё раз.' ;;
        de) fmt='macOS erlaubt diesem Terminal nicht, Apps zu ändern. Öffne Systemeinstellungen > Datenschutz & Sicherheit > App-Verwaltung, aktiviere deine Terminal-App, beende das Terminal vollständig, öffne es wieder und starte das hier erneut.' ;;
        *) fmt='macOS does not let this terminal change apps. Open System Settings > Privacy & Security > App Management, switch on your terminal app, quit the terminal completely, open it again and run this again.' ;;
      esac ;;
    store_1)
      case "${UI_LANG}" in
        uk) fmt='Spotify з Microsoft Store змінювати не можна. Його треба замінити звичайним Spotify; акаунт і плейлисти не зачіпаються.' ;;
        ru) fmt='Spotify из Microsoft Store изменять нельзя. Его нужно заменить обычным Spotify; аккаунт и плейлисты не затрагиваются.' ;;
        de) fmt='Spotify aus dem Microsoft Store kann nicht verändert werden. Es muss durch das normale Spotify ersetzt werden; Konto und Playlists bleiben unberührt.' ;;
        *) fmt='Spotify from the Microsoft Store cannot be modified. It has to be replaced by the normal Spotify; your account and playlists are not touched.' ;;
      esac ;;
    store_ask)
      case "${UI_LANG}" in
        uk) fmt='Видалити версію з Store зараз?' ;;
        ru) fmt='Удалить версию из Store сейчас?' ;;
        de) fmt='Die Store-Version jetzt entfernen?' ;;
        *) fmt='Remove the Store version now?' ;;
      esac ;;
    store_stop)
      case "${UI_LANG}" in
        uk) fmt='Видали Spotify у Параметри Windows > Програми і запусти це ще раз.' ;;
        ru) fmt='Удали Spotify в Параметры Windows > Приложения и запусти это ещё раз.' ;;
        de) fmt='Deinstalliere Spotify unter Windows-Einstellungen > Apps und starte das hier erneut.' ;;
        *) fmt='Uninstall Spotify in Windows Settings > Apps, then run this again.' ;;
      esac ;;
    finished)
      case "${UI_LANG}" in
        uk) fmt='Готово. Кнопка AI Playlists — у верхній панелі Spotify, зліва від «Головна».' ;;
        ru) fmt='Готово. Кнопка AI Playlists — в верхней панели Spotify, слева от «Главная».' ;;
        de) fmt='Fertig. Der Button AI Playlists ist in der oberen Leiste von Spotify, links von Start.' ;;
        *) fmt='Done. The AI Playlists button is in the top bar of Spotify, left of Home.' ;;
      esac ;;
    finished_un)
      case "${UI_LANG}" in
        uk) fmt='Готово. Spotify повернуто до початкового стану.' ;;
        ru) fmt='Готово. Spotify возвращён в исходное состояние.' ;;
        de) fmt='Fertig. Spotify ist wieder im Originalzustand.' ;;
        *) fmt='Done. Spotify is back to its original state.' ;;
      esac ;;
    titlebar_relogin)
      case "${UI_LANG}" in
        uk) fmt='Смуга заголовка зміниться після того, як вийдеш із сесії і зайдеш знову.' ;;
        ru) fmt='Полоса заголовка изменится после того, как выйдешь из сеанса и зайдёшь снова.' ;;
        de) fmt='Die Titelleiste ändert sich, nachdem du dich ab- und wieder angemeldet hast.' ;;
        *) fmt='The title bar changes after you log out and back in.' ;;
      esac ;;
    *) fmt="$1" ;;
  esac
  # <<< texts
  shift
  # shellcheck disable=SC2059
  printf "${fmt}" "$@"
}

detect_os() {
  case "$(uname -s)-$(uname -m)" in
    Linux-x86_64)
      OS="linux"; ARCH="amd64"
      SPOTIFY_DIR="/usr/share/spotify"
      PREFS="${HOME}/.config/spotify/prefs"
      PROCESS="spotify"
      REINSTALL_HINT="sudo apt install --reinstall spotify-client"
      ;;
    Darwin-arm64|Darwin-x86_64)
      OS="macos"; ARCH="arm64"
      [[ "$(uname -m)" == "x86_64" ]] && ARCH="amd64"
      SPOTIFY_DIR="${SPOTIFY_APP}/Contents/Resources"
      PREFS="${HOME}/Library/Application Support/Spotify/prefs"
      PROCESS="Spotify"
      REINSTALL_HINT="delete Spotify from Applications and install it again from https://www.spotify.com/download"
      ;;
    *) die "this system ($(uname -s) $(uname -m)) is not supported. Linux x86_64 and macOS only; Windows uses install.cmd." ;;
  esac
}

# The files of this repository: next to this script, or downloaded from GitHub.
load_sources() {
  if [[ -n "${HERE}" && -f "${HERE}/versions" && -f "${HERE}/agent/release/${AGENT_APP}/index.js" ]]; then
    AGENT_SOURCE="${HERE}/agent/release/${AGENT_APP}"
    CORE_SOURCE="${HERE}/agent/release/${CORE_EXTENSION}"
    THEME_SOURCE="${HERE}/agent/release/theme"
  else
    say "Downloading spotify-ai"
    need curl
    AGENT_SOURCE="${WORK}/${AGENT_APP}"
    mkdir -p "${AGENT_SOURCE}"
    local file
    curl -fsSL -o "${WORK}/versions" "${BASE_URL}/versions" || die "could not download from ${BASE_URL}. Check the internet connection."
    for file in index.js manifest.json; do
      curl -fsSL -o "${AGENT_SOURCE}/${file}" "${BASE_URL}/agent/release/${AGENT_APP}/${file}" \
        || die "could not download ${file} from ${BASE_URL}."
    done
    CORE_SOURCE="${WORK}/${CORE_EXTENSION}"
    THEME_SOURCE="${WORK}/theme"
    mkdir -p "${THEME_SOURCE}"
    curl -fsSL -o "${CORE_SOURCE}" "${BASE_URL}/agent/release/${CORE_EXTENSION}" \
      || die "could not download ${CORE_EXTENSION} from ${BASE_URL}."
    for file in color.ini user.css; do
      curl -fsSL -o "${THEME_SOURCE}/${file}" "${BASE_URL}/agent/release/theme/${file}" \
        || die "could not download theme/${file} from ${BASE_URL}."
    done
    HERE="${WORK}"
    info "ok"
  fi
  # shellcheck source=versions
  source "${HERE}/versions"
}

sha256_of() {
  if command -v sha256sum >/dev/null; then sha256sum "$1" | cut -d' ' -f1; else shasum -a 256 "$1" | cut -d' ' -f1; fi
}

# True when version $1 is newer than $2 (only the first three numbers count).
version_gt() {
  awk -v a="$1" -v b="$2" 'BEGIN { split(a, x, "."); split(b, y, ".");
    for (i = 1; i <= 3; i++) { if (x[i] + 0 > y[i] + 0) exit 0; if (x[i] + 0 < y[i] + 0) exit 1 }
    exit 1 }'
}

check_sha256() { # file expected
  local actual
  actual="$(sha256_of "$1")"
  [[ "${actual}" == "$2" ]] || die "checksum mismatch for $(basename "$1") — refusing to continue."
}

stop_spotify() {
  pgrep -x "${PROCESS}" >/dev/null || return 0
  info "closing Spotify"
  if [[ "${OS}" == "macos" ]]; then
    osascript -e 'quit app "Spotify"' >/dev/null 2>&1 || pkill -x "${PROCESS}" || true
  else
    # Spotify ignores SIGTERM for a long time; its own Quit command works at once.
    busctl --user call "${MPRIS}" /org/mpris/MediaPlayer2 org.mpris.MediaPlayer2 Quit >/dev/null 2>&1 \
      || pkill -x "${PROCESS}" || true
  fi
  local i
  for i in $(seq 1 50); do
    pgrep -x "${PROCESS}" >/dev/null || return 0
    # macOS: the polite request can be ignored (a dialog is open); insist after 4 seconds.
    [[ "${OS}" == "macos" && "${i}" == 20 ]] && { pkill -x "${PROCESS}" || true; }
    sleep 0.2
  done
  die "Spotify is still running. Close it and run the installer again."
}

prefs_ready() { grep -q 'app.last-launched-version' "${PREFS}" 2>/dev/null; }

wait_prefs() { # seconds
  local i
  for i in $(seq 1 "$1"); do
    prefs_ready && return 0
    sleep 1
  done
  return 1
}

# NOTE for this whole file: never write "command | grep -q" — the script runs with
# pipefail, grep -q stops reading at the first match, the command before it is then
# killed by the closed pipe, and the whole test counts as FAILED on some machines.
# Read the output into a variable, or let grep read to the end (>/dev/null).

# macOS marks files that came from the internet ("quarantine") and checks such an
# app's signature when it is opened. A patched Spotify no longer matches its
# signature, so with the mark macOS says "Spotify is damaged" and refuses to open
# it. The mark is removed; the copy we install ourselves was verified before that.
clear_quarantine() {
  [[ "${OS}" == "macos" ]] || return 0
  xattr -dr com.apple.quarantine "${SPOTIFY_APP}" 2>/dev/null || true
}

# True when the app carries Spotify's own developer signature.
signed_by_spotify() { # path to Spotify.app
  local details
  details="$(codesign -dv --verbose=2 "$1" 2>&1 || true)"
  [[ "${details}" == *"Authority=Developer ID Application: Spotify"* ]]
}

# Puts a fresh Spotify from Spotify's server into Applications. An existing copy is
# replaced only after the new one has been downloaded, checked and copied.
install_spotify_macos() {
  say "Installing Spotify"
  local name="Spotify.dmg"
  [[ "${ARCH}" == "arm64" ]] && name="SpotifyARM64.dmg"
  local dmg="${WORK}/Spotify.dmg" mount="${WORK}/spotify-dmg" fresh="/Applications/Spotify.spotify-ai-new.app"
  info "downloading https://download.scdn.co/${name}"
  curl -fSL --progress-bar -o "${dmg}" "https://download.scdn.co/${name}" || die "could not download Spotify. Nothing was changed."
  hdiutil attach "${dmg}" -nobrowse -readonly -quiet -mountpoint "${mount}" || die "could not open the Spotify disk image. Nothing was changed."
  local problem=""
  problem="$(codesign --verify --deep --strict "${mount}/Spotify.app" 2>&1)" || problem="${problem:-signature check failed}"
  if [[ -z "${problem}" ]] && ! signed_by_spotify "${mount}/Spotify.app"; then
    problem="it is not signed with Spotify's developer certificate"
  fi
  if [[ -z "${problem}" ]]; then
    rm -rf "${fresh}"
    ditto "${mount}/Spotify.app" "${fresh}" || problem="copy"
  fi
  hdiutil detach "${mount}" -quiet || true
  if [[ "${problem}" == "copy" ]]; then
    rm -rf "${fresh}"
    die "could not copy Spotify into Applications. Nothing was changed. Install it from https://www.spotify.com/download and run this again."
  fi
  [[ -z "${problem}" ]] || die "the downloaded Spotify did not pass the signature check, so it was not installed and nothing was changed. Reason: ${problem}"
  rm -rf "${SPOTIFY_APP}"
  mv "${fresh}" "${SPOTIFY_APP}" || die "could not put the new Spotify in place. It is in ${fresh}: rename it to Spotify.app."
  clear_quarantine
  info "Spotify installed"
}

check_macos() {
  for tool in curl tar shasum defaults awk osascript chflags xattr; do need "${tool}"; done
  if [[ ! -d "${SPOTIFY_APP}" ]]; then
    [[ ! -d "${HOME}/Applications/Spotify.app" ]] \
      || die "Spotify is in your personal Applications folder. Move it to the main Applications folder and run this again."
    [[ "${1}" == "install" ]] || die "Spotify is not installed: nothing to uninstall."
    for tool in hdiutil codesign ditto; do need "${tool}"; done
    install_spotify_macos
  fi
  if [[ "${1}" == "install" ]] && ! prefs_ready; then
    info "Spotify has not been opened yet: opening it once"
    open "${SPOTIFY_APP}" || true
    wait_prefs 90 || die "$(T open_once)"
  fi
  [[ "${1}" == "install" ]] || return 0
  check_version_macos
}

check_version_macos() {
  local installed
  installed="$(defaults read "${SPOTIFY_APP}/Contents/Info" CFBundleShortVersionString 2>/dev/null || true)"
  if [[ -z "${installed}" ]]; then
    info "WARNING: cannot read the Spotify version. Continuing."
  elif ! version_gt "${installed}" "${SPOTIFY_MAX}"; then
    info "Spotify ${installed} (supported)"
  elif [[ "${FORCE}" == 1 ]]; then
    info "$(T newer_force "${installed}" "${SPOTIFY_MAX}")"
  else
    # Spotify publishes a new version nearly every week; most of them work.
    info "$(T newer_1 "${installed}" "${SPOTIFY_MAX}")"
    ask_yes "$(T newer_ask)" "" || die "$(T newer_stop "${installed}" "${SPOTIFY_MAX}")"
  fi
}

# True when the app is exactly what Spotify shipped: signed by Spotify, nothing changed inside.
spotify_is_original() {
  codesign --verify --deep --strict "${SPOTIFY_APP}" >/dev/null 2>&1 && signed_by_spotify "${SPOTIFY_APP}"
}

# ask_yes question preset: a yes/no question in the terminal (Enter = yes). A preset
# of "yes" or "no" answers it without asking; with nobody to ask, the answer is no.
ask_yes() {
  if [[ -n "${2:-}" ]]; then
    [[ "$2" == "yes" ]]
    return
  fi
  local answer=""
  # The script itself may be arriving on standard input (curl | bash), so the
  # question is written to, and the answer read from, the terminal directly.
  { printf '    %s [Y/n] ' "$1" > /dev/tty; } 2>/dev/null || return 1
  { read -r answer < /dev/tty; } 2>/dev/null || return 1
  case "${answer}" in
    n|N|no|No|NO) return 1 ;;
    *) return 0 ;;
  esac
}

# macOS, first install only: a Spotify changed by another mod (SpotX, a "cracked"
# copy …) is a bad base. Offer to put Spotify's own copy in its place.
ensure_clean_spotify() {
  [[ "${OS}" == "macos" ]] || return 0
  # Already patched by Spicetify (ours or the user's): the backup is the base, nothing to check here.
  [[ ! -d "${SPOTIFY_DIR}/Apps/xpui" ]] || return 0
  say "Checking that Spotify is original"
  need codesign
  if spotify_is_original; then
    info "ok: signed by Spotify, nothing changed"
    return 0
  fi
  local why
  why="$(codesign --verify --deep --strict "${SPOTIFY_APP}" 2>&1 | head -n 2 | tr '\n' ' ' || true)"
  info "$(T mod_1) ${why:+[${why}]}"
  info "$(T mod_2)"
  info "$(T mod_3)"
  if ! ask_yes "$(T mod_ask)" "${CLEAN_SPOTIFY}"; then
    info "$(T mod_keep)"
    return 0
  fi
  local tool
  for tool in hdiutil codesign ditto; do need "${tool}"; done
  stop_spotify
  install_spotify_macos
  # Let the new copy start once, so that it records its own version.
  open "${SPOTIFY_APP}" || true
  sleep 12
  stop_spotify
  check_version_macos
}

check_system() { # install | uninstall
  say "Checking the system"
  [[ "${EUID}" -ne 0 ]] || die "run as your normal user, not as root (the password is asked for when needed)."
  local tool
  if [[ "${OS}" == "macos" ]]; then
    check_macos "$1"
    return
  fi
  for tool in curl tar sha256sum dpkg-query sudo; do need "${tool}"; done
  [[ -x "${SPOTIFY_DIR}/spotify" ]] \
    || die "Spotify not found in ${SPOTIFY_DIR}. On Linux only the official apt package is supported (not snap/flatpak)."
  [[ -f "${PREFS}" ]] \
    || die "open Spotify once and log in, then run the installer again."
  local installed
  installed="$(dpkg-query -W -f='${Version}' spotify-client 2>/dev/null | sed 's/^[0-9]*://')"
  if [[ "${installed}" == "${SPOTIFY_LINUX}" ]]; then
    info "Spotify ${installed} (tested version)"
  else
    info "WARNING: Spotify ${installed:-unknown} is installed; tested version is ${SPOTIFY_LINUX}."
    info "It may still work, but it was not tested."
  fi
}

hold_updates() {
  say "Blocking Spotify auto-updates"
  if [[ "${OS}" == "macos" ]]; then
    stop_spotify
    # The updater downloads into this folder. Locked, it cannot (the same thing
    # "spicetify spotify-updates block" does).
    if [[ -d "${UPDATE_DIR}" && "$(stat -f %Sf "${UPDATE_DIR}" 2>/dev/null)" == *uchg* ]]; then
      info "already blocked"
    else
      chflags nouchg "${UPDATE_DIR}" 2>/dev/null || true
      rm -rf "${UPDATE_DIR}"
      mkdir -p "${UPDATE_DIR}"
      chflags uchg "${UPDATE_DIR}" && info "blocked (the uninstaller undoes this)" \
        || info "WARNING: could not lock the updater folder. After a Spotify update just run the installer again."
    fi
    return
  fi
  if apt-mark showhold | grep -x spotify-client >/dev/null; then
    info "already on hold"
  else
    sudo apt-mark hold spotify-client >/dev/null
    info "spotify-client is now on hold (undo: sudo apt-mark unhold spotify-client)"
  fi
}

fix_permissions() {
  say "Folder permissions"
  if [[ "${OS}" == "macos" ]]; then
    local probe="${SPOTIFY_DIR}/.spotify-ai-write-test"
    if ( : > "${probe}" ) 2>/dev/null; then
      rm -f "${probe}"
      info "this terminal may change Spotify"
      return
    fi
    die "$(T app_mgmt)"
  fi
  if [[ -w "${SPOTIFY_DIR}" && -w "${SPOTIFY_DIR}/Apps" ]] \
     && [[ -z "$(find "${SPOTIFY_DIR}/Apps" ! -writable -print -quit)" ]]; then
    info "already writable by ${ME}"
  else
    # Only this user gets write access (narrower than the usual 'chmod a+wr').
    sudo chown "${ME}" "${SPOTIFY_DIR}"
    sudo chown -R "${ME}" "${SPOTIFY_DIR}/Apps"
    info "${ME} now owns ${SPOTIFY_DIR} and ${SPOTIFY_DIR}/Apps"
  fi
}

install_spicetify() {
  say "Spicetify ${SPICETIFY_CLI}"
  if [[ -x "${SPICETIFY}" && "$("${SPICETIFY}" -v 2>/dev/null)" == "${SPICETIFY_CLI}" ]]; then
    info "already installed"
    return
  fi
  local fresh=1
  [[ -e "${SPICETIFY_HOME}" || -e "${SPICETIFY_CONFIG_DIR}" ]] && fresh=0
  local tmp
  tmp="$(mktemp -d)"
  local asset expected
  case "${OS}-${ARCH}" in
    linux-amd64) asset="linux-amd64";  expected="${SPICETIFY_CLI_SHA256_LINUX_AMD64}" ;;
    macos-arm64) asset="darwin-arm64"; expected="${SPICETIFY_CLI_SHA256_DARWIN_ARM64}" ;;
    macos-amd64) asset="darwin-amd64"; expected="${SPICETIFY_CLI_SHA256_DARWIN_AMD64}" ;;
  esac
  curl -fsSL -o "${tmp}/spicetify.tar.gz" \
    "https://github.com/spicetify/cli/releases/download/v${SPICETIFY_CLI}/spicetify-${SPICETIFY_CLI}-${asset}.tar.gz"
  check_sha256 "${tmp}/spicetify.tar.gz" "${expected}"
  mkdir -p "${SPICETIFY_HOME}"
  tar -xzf "${tmp}/spicetify.tar.gz" -C "${SPICETIFY_HOME}"
  rm -rf "${tmp}"
  [[ "${fresh}" == 1 ]] && : > "${OURS_MARKER}"
  info "installed into ${SPICETIFY_HOME}"
}

install_adblockify() {
  say "adblockify (${ADBLOCKIFY_COMMIT:0:7})"
  local target="${SPICETIFY_CONFIG_DIR}/Extensions/${EXTENSION}"
  local marker="adblockify ${ADBLOCKIFY_COMMIT} sha256:${ADBLOCKIFY_SHA256} wrapper:2"
  if [[ -f "${target}" ]] && grep -qF "${marker}" "${target}"; then
    info "already installed"
    return
  fi
  local tmp
  tmp="$(mktemp)"
  curl -fsSL -o "${tmp}" \
    "https://raw.githubusercontent.com/rxri/spicetify-extensions/${ADBLOCKIFY_COMMIT}/adblock/adblock.js"
  check_sha256 "${tmp}" "${ADBLOCKIFY_SHA256}"
  mkdir -p "$(dirname "${target}")"
  # The verified, unchanged file is wrapped in a check, so ad blocking can be
  # switched off in AI Playlists -> Settings (takes effect when Spotify restarts).
  {
    printf '// %s\n' "${marker}"
    printf '// adblockify by rxri (MIT): https://github.com/rxri/spicetify-extensions\n'
    printf '(function () {\n'
    printf '  try { if (localStorage.getItem("spotify-ai:adblock") === "off") return; } catch (e) {}\n'
    printf '  window.__spotifyAiAdblock = true;\n'
    # The original file goes into its own function, unchanged, so that its
    # leading "use strict" is still the first statement of a function body.
    printf '  (function () {\n'
    cat "${tmp}"
    printf '\n  })();\n'
    printf '})();\n'
  } > "${target}"
  rm -f "${tmp}" "${SPICETIFY_CONFIG_DIR}/Extensions/${OLD_EXTENSION}"
  info "installed"
}

install_agent() {
  say "AI Playlists app"
  [[ -f "${AGENT_SOURCE}/index.js" && -f "${AGENT_SOURCE}/manifest.json" ]] \
    || die "the app bundle is missing (${AGENT_SOURCE}). Re-download the repository."
  local target="${SPICETIFY_CONFIG_DIR}/CustomApps/${AGENT_APP}"
  if [[ -d "${target}" ]] && diff -rq "${AGENT_SOURCE}" "${target}" >/dev/null 2>&1; then
    info "already installed"
    return
  fi
  rm -rf "${target}"
  mkdir -p "$(dirname "${target}")"
  cp -r "${AGENT_SOURCE}" "${target}"
  info "installed"
}

# Looks (colours, gradients, themes) and the first-start hint: a small startup
# extension plus a theme folder with Spotify's stock colours and the looks' styles.
install_looks() {
  say "Looks"
  [[ -f "${CORE_SOURCE}" && -f "${THEME_SOURCE}/color.ini" && -f "${THEME_SOURCE}/user.css" ]] \
    || die "the looks files are missing (${THEME_SOURCE}). Re-download the repository."
  mkdir -p "${SPICETIFY_CONFIG_DIR}/Extensions" "${SPICETIFY_CONFIG_DIR}/Themes/${THEME}"
  cp "${CORE_SOURCE}" "${SPICETIFY_CONFIG_DIR}/Extensions/${CORE_EXTENSION}"
  cp "${THEME_SOURCE}/color.ini" "${THEME_SOURCE}/user.css" "${SPICETIFY_CONFIG_DIR}/Themes/${THEME}/"
  info "installed"
}

ini_value() { # ini key
  { grep -E "^$2[[:space:]]*=" "$1" || true; } | head -n1 | sed -E 's/^[^=]*=[[:space:]]*//; s/[[:space:]]*$//'
}

load_options() {
  [[ -f "${OPTIONS_FILE}" ]] || return 0
  local key value
  while IFS='=' read -r key value; do
    case "${key}=${value}" in
      ADBLOCK=on|ADBLOCK=off) ADBLOCK="${value}" ;;
      BLOCK_REPORTS=on|BLOCK_REPORTS=off) BLOCK_REPORTS="${value}" ;;
      TITLEBAR=slim|TITLEBAR=system) TITLEBAR="${value}" ;;
    esac
  done < "${OPTIONS_FILE}"
}

save_options() {
  mkdir -p "$(dirname "${OPTIONS_FILE}")"
  printf 'ADBLOCK=%s\nBLOCK_REPORTS=%s\nTITLEBAR=%s\n' "${ADBLOCK}" "${BLOCK_REPORTS}" "${TITLEBAR}" > "${OPTIONS_FILE}"
}

# ---- Linux: the slim title bar (decision 41) ----
# Spotify runs as an X11 app; GNOME 44+ draws its title bar with a small GTK 4 program,
# mutter-x11-frames, which reads the user's ~/.config/gtk-4.0/gtk.css. Our rules sit
# between two marker lines there and match only that program's windows (window.ssd-frame),
# so other GTK 4 apps keep their look. Everything else in the file is left as it is.
GTK4_CSS="${XDG_CONFIG_HOME:-${HOME}/.config}/gtk-4.0/gtk.css"
TITLEBAR_BEGIN="/* spotify-ai titlebar (begin): written by the spotify-ai installer; ./install.sh --titlebar system removes it */"
TITLEBAR_END="/* spotify-ai titlebar (end) */"

gnome_frames() { # true when this GNOME draws X11 title bars with GTK 4
  local f
  for f in /usr/libexec/mutter-x11-frames /usr/lib/mutter-x11-frames /usr/lib/mutter/mutter-x11-frames; do
    [[ -x "${f}" ]] && return 0
  done
  return 1
}

titlebar_css() {
  cat <<'CSS'
window.ssd-frame headerbar, window.ssd-frame headerbar.default-decoration {
  min-height: 0; padding: 0 2px; margin: 0; border: 0; box-shadow: none; background: #121212; color: #ffffffcc; }
window.ssd-frame headerbar:backdrop { background: #121212; color: #ffffff80; }
window.ssd-frame headerbar windowhandle, window.ssd-frame headerbar box { min-height: 0; padding: 0; margin: 0; border-spacing: 0; }
window.ssd-frame headerbar label { font-size: 1px; min-height: 0; margin: 0; padding: 0; color: transparent; }
window.ssd-frame headerbar windowcontrols { margin: 0; padding: 0; border-spacing: 0; }
window.ssd-frame headerbar windowcontrols button { min-height: 16px; min-width: 26px; padding: 0; margin: 2px 0; border-radius: 6px; background: none; box-shadow: none; color: inherit; }
window.ssd-frame headerbar windowcontrols button image { -gtk-icon-size: 10px; min-height: 0; min-width: 0; padding: 0; margin: 0; background: none; box-shadow: none; }
window.ssd-frame headerbar windowcontrols button:hover { background: #ffffff1c; color: #fff; }
window.ssd-frame headerbar windowcontrols button.close:hover { background: #c42b1c; color: #fff; }
CSS
}

# Takes our block out of the file (and the file itself when nothing else is left).
remove_titlebar() {
  [[ -f "${GTK4_CSS}" ]] || return 0
  grep -qF "${TITLEBAR_BEGIN}" "${GTK4_CSS}" || return 0
  local tmp="${GTK4_CSS}.spotify-ai.tmp"
  awk -v b="${TITLEBAR_BEGIN}" -v e="${TITLEBAR_END}" '$0 == b { skip = 1; next } skip && $0 == e { skip = 0; next } !skip' "${GTK4_CSS}" > "${tmp}"
  if grep -q '[^[:space:]]' "${tmp}"; then mv "${tmp}" "${GTK4_CSS}"; else rm -f "${tmp}" "${GTK4_CSS}"; fi
  return 0
}

apply_titlebar() {
  [[ "${OS}" == "linux" ]] || return 0
  local had=0
  [[ -f "${GTK4_CSS}" ]] && grep -qF "${TITLEBAR_BEGIN}" "${GTK4_CSS}" && had=1
  if [[ "${TITLEBAR}" == "slim" ]] && ! gnome_frames; then
    info "slim title bar: not available here (it needs GNOME 44 or newer); the title bar is left as it is"
    remove_titlebar
    return 0
  fi
  remove_titlebar
  if [[ "${TITLEBAR}" == "slim" ]]; then
    mkdir -p "$(dirname "${GTK4_CSS}")"
    # A file that does not end with a new line would glue our first line to its last.
    if [[ -s "${GTK4_CSS}" && -n "$(tail -c1 "${GTK4_CSS}")" ]]; then printf '\n' >> "${GTK4_CSS}"; fi
    { printf '%s\n' "${TITLEBAR_BEGIN}"; titlebar_css; printf '%s\n' "${TITLEBAR_END}"; } >> "${GTK4_CSS}"
  fi
  local now=0
  [[ "${TITLEBAR}" == "slim" ]] && now=1
  info "title bar: ${TITLEBAR}"
  # GNOME reads the file only when it starts its title bar program, and does not
  # start it again when it is stopped: so nothing is restarted here.
  [[ "${had}" != "${now}" ]] && info "$(T titlebar_relogin)"
  return 0
}

on_off() { # value flag-name
  [[ "$1" == "on" || "$1" == "off" ]] || die "$2 needs 'on' or 'off'."
}

configure() {
  say "Configuring Spicetify"
  "${SPICETIFY}" config >/dev/null 2>&1 || true            # creates the config on first run
  local ini="${SPICETIFY_CONFIG_DIR}/config-xpui.ini"
  [[ -f "${ini}" ]] || die "Spicetify did not create its config (${ini})."
  # A Spicetify that was here before us may have its own theme: remember it, so
  # uninstalling can put it back.
  local theme_now
  theme_now="$(ini_value "${ini}" current_theme)"
  if [[ "${theme_now}" != "${THEME}" && ! -f "${OURS_MARKER}" && ! -f "${THEME_BEFORE_FILE}" ]]; then
    mkdir -p "$(dirname "${THEME_BEFORE_FILE}")"
    printf '%s\n' "${theme_now}" "$(ini_value "${ini}" color_scheme)" "$(ini_value "${ini}" inject_css)" "$(ini_value "${ini}" replace_colors)" > "${THEME_BEFORE_FILE}"
  fi
  # Our theme: Spotify's own colours until a look is chosen in AI Playlists > Appearance.
  "${SPICETIFY}" config current_theme "${THEME}" color_scheme base inject_css 1 replace_colors 1 inject_theme_js 0 >/dev/null
  if ! grep -E '^extensions' "${ini}" | grep -F "${CORE_EXTENSION}" >/dev/null; then
    "${SPICETIFY}" config extensions "${CORE_EXTENSION}" >/dev/null
  fi
  # We ship pinned versions, so Spicetify's own update check would only add a request at startup.
  "${SPICETIFY}" config check_spicetify_update 0 >/dev/null
  if grep -E '^extensions' "${ini}" | tr '|=' '  ' | grep -w "${OLD_EXTENSION}" >/dev/null; then
    "${SPICETIFY}" config extensions "${OLD_EXTENSION}-" >/dev/null   # replaced by the switchable one
  fi
  local has_ext=0
  grep -E '^extensions' "${ini}" | grep -F "${EXTENSION}" >/dev/null && has_ext=1
  if [[ "${ADBLOCK}" == "on" && "${has_ext}" == 0 ]]; then
    "${SPICETIFY}" config extensions "${EXTENSION}" >/dev/null
  elif [[ "${ADBLOCK}" == "off" && "${has_ext}" == 1 ]]; then
    "${SPICETIFY}" config extensions "${EXTENSION}-" >/dev/null
  fi
  local reports=1
  [[ "${BLOCK_REPORTS}" == "off" ]] && reports=0
  "${SPICETIFY}" config disable_sentry "${reports}" disable_ui_logging "${reports}" >/dev/null
  info "ad blocking: ${ADBLOCK}; crash reports and interface logs to Spotify blocked: ${BLOCK_REPORTS}"
  if ! grep -E '^custom_apps' "${ini}" | grep -w "${AGENT_APP}" >/dev/null; then
    "${SPICETIFY}" config custom_apps "${AGENT_APP}" >/dev/null
  fi
  info "ok"
}

installed_version() {
  if [[ "${OS}" == "macos" ]]; then
    defaults read "${SPOTIFY_APP}/Contents/Info" CFBundleShortVersionString 2>/dev/null || true
  else
    dpkg-query -W -f='${Version}' spotify-client 2>/dev/null || true
  fi
}

keep_original_file() {
  local file="${SPOTIFY_DIR}/Apps/${KEEP_FILE}"
  [[ -f "${file}" ]] || return 0
  mkdir -p "${KEEP_DIR}"
  cp "${file}" "${KEEP_DIR}/${KEEP_FILE}"
  installed_version > "${KEEP_DIR}/version"
}

return_original_file() {
  local file="${SPOTIFY_DIR}/Apps/${KEEP_FILE}"
  [[ -f "${KEEP_DIR}/${KEEP_FILE}" && ! -e "${file}" ]] || return 0
  # Only into the Spotify version it was taken from.
  [[ "$(cat "${KEEP_DIR}/version" 2>/dev/null)" == "$(installed_version)" ]] || return 0
  cp "${KEEP_DIR}/${KEEP_FILE}" "${file}" 2>/dev/null || true
}

apply() {
  say "Applying to Spotify"
  stop_spotify
  keep_original_file
  # Start from Spotify's own files every time: this is what makes a re-run a repair.
  if [[ -d "${SPOTIFY_DIR}/Apps/xpui" ]]; then
    "${SPICETIFY}" restore >/dev/null 2>&1 \
      || die "Spotify files are modified but Spicetify has no backup. Reinstall Spotify (${REINSTALL_HINT}) and run again."
  fi
  "${SPICETIFY}" clear >/dev/null 2>&1 || true
  "${SPICETIFY}" backup apply >/dev/null 2>&1 || die "Spicetify could not patch this Spotify version."
  if [[ "${ADBLOCK}" == "on" ]]; then
    [[ -f "${SPOTIFY_DIR}/Apps/xpui/extensions/${EXTENSION}" ]] || die "the ad-blocking extension was not applied."
  else
    [[ ! -f "${SPOTIFY_DIR}/Apps/xpui/extensions/${EXTENSION}" ]] || die "the ad-blocking extension is still applied."
  fi
  compgen -G "${SPOTIFY_DIR}/Apps/xpui/spicetify-routes-${AGENT_APP}*" >/dev/null || die "the AI Playlists app was not applied."
  [[ -f "${SPOTIFY_DIR}/Apps/xpui/extensions/${CORE_EXTENSION}" && -f "${SPOTIFY_DIR}/Apps/xpui/user.css" ]] \
    || die "the looks were not applied."
  clear_quarantine
  info "done"
}

uninstall() {
  say "Uninstalling"
  stop_spotify
  local restored=1
  if [[ -x "${SPICETIFY}" && -d "${SPOTIFY_DIR}/Apps/xpui" ]]; then
    if "${SPICETIFY}" restore >/dev/null 2>&1; then
      return_original_file
      info "Spotify files restored"
    else
      restored=0
    fi
  fi
  if [[ "${restored}" == 0 ]]; then
    # Nothing is deleted: the backup Spicetify holds may still be needed.
    die "could not restore Spotify's files. Nothing was removed. To reset Spotify: ${REINSTALL_HINT} — and then run this again."
  fi

  local ours=0
  [[ -f "${OURS_MARKER}" ]] && ours=1
  if [[ "${ours}" == 1 ]]; then
    rm -rf "${SPICETIFY_HOME}" "${SPICETIFY_CONFIG_DIR}"
    info "Spicetify removed"
  elif [[ -x "${SPICETIFY}" ]]; then
    # Spicetify was here before us: remove only what this installer added.
    rm -f "${SPICETIFY_CONFIG_DIR}/Extensions/${EXTENSION}" "${SPICETIFY_CONFIG_DIR}/Extensions/${CORE_EXTENSION}"
    rm -rf "${SPICETIFY_CONFIG_DIR}/CustomApps/${AGENT_APP}" "${SPICETIFY_CONFIG_DIR}/Themes/${THEME}"
    "${SPICETIFY}" config extensions "${EXTENSION}-" extensions "${CORE_EXTENSION}-" custom_apps "${AGENT_APP}-" >/dev/null 2>&1 || true
    # Their own theme back, as it was before us (or none).
    local before=("" "" "0" "0")
    if [[ -f "${THEME_BEFORE_FILE}" ]]; then   # (no mapfile: macOS has bash 3.2)
      local i=0 line
      while IFS= read -r line && [[ ${i} -lt 4 ]]; do before[i]="${line}"; i=$((i + 1)); done < "${THEME_BEFORE_FILE}"
    fi
    "${SPICETIFY}" config current_theme "${before[0]:-}" color_scheme "${before[1]:-}" \
      inject_css "${before[2]:-0}" replace_colors "${before[3]:-0}" >/dev/null 2>&1 || true
    "${SPICETIFY}" backup apply >/dev/null 2>&1 || true
    info "our extension and app removed; your own Spicetify setup was kept"
  fi
  rm -rf "$(dirname "${OPTIONS_FILE}")"
  if [[ "${OS}" == "linux" ]] && grep -qsF "${TITLEBAR_BEGIN}" "${GTK4_CSS}"; then
    remove_titlebar
    info "slim title bar removed (GNOME's own is back after logging out and back in)"
  fi

  if [[ "${OS}" == "macos" ]]; then
    if [[ "${ours}" == 1 || ! -x "${SPICETIFY}" ]]; then
      if [[ -d "${UPDATE_DIR}" ]]; then
        chflags nouchg "${UPDATE_DIR}" 2>/dev/null || true
        rm -rf "${UPDATE_DIR}" && info "updates allowed again"
      fi
      rm -rf "${HOME}/.local/state/spicetify"
      say "$(T finished_un)"
    else
      say "Done. Our parts are removed; Spicetify itself and the update block were left as they are."
    fi
  elif [[ "${ours}" == 1 || ! -x "${SPICETIFY}" ]]; then
    info "asking for sudo to give the Spotify folder back to root and allow updates"
    sudo chown -R root "${SPOTIFY_DIR}/Apps" && sudo chown root "${SPOTIFY_DIR}" && info "folder owner restored"
    sudo apt-mark unhold spotify-client >/dev/null && info "updates allowed again"
    say "$(T finished_un)"
  else
    say "Done. Our parts are removed; Spicetify itself, the folder permissions and the update hold were left as they are."
  fi
  info "Note: settings saved inside Spotify (including an API key you entered) are not removed."
  info "To clear them: AI Playlists > Settings before uninstalling, or delete Spotify's local data."
}

main() {
  detect_os
  detect_language
  WORK="$(mktemp -d)"
  trap cleanup EXIT
  load_options
  local action="install"
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --uninstall) action="uninstall" ;;
      --force) FORCE=1 ;;
      --clean-spotify) [[ "${2:-}" == "yes" || "${2:-}" == "no" ]] || die "--clean-spotify needs 'yes' or 'no'."; CLEAN_SPOTIFY="$2"; shift ;;
      --adblock) on_off "${2:-}" "--adblock"; ADBLOCK="$2"; shift ;;
      --block-reports) on_off "${2:-}" "--block-reports"; BLOCK_REPORTS="$2"; shift ;;
      --titlebar) [[ "${2:-}" == "slim" || "${2:-}" == "system" ]] || die "--titlebar needs 'slim' or 'system'."; TITLEBAR="$2"; shift ;;
      *) die "unknown option '$1'. See the top of install.sh for the options." ;;
    esac
    shift
  done

  load_sources
  check_system "${action}"
  if [[ "${action}" == "uninstall" ]]; then
    uninstall
    return
  fi
  save_options
  hold_updates
  fix_permissions
  ensure_clean_spotify
  install_spicetify
  install_adblockify
  install_agent
  install_looks
  configure
  apply
  apply_titlebar
  say "$(T finished)"
  if [[ "${OS}" == "macos" ]]; then
    info "starting Spotify"
    open "${SPOTIFY_APP}" || true
  fi
}

main "$@"
