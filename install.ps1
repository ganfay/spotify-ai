# spotify-ai installer for Windows.
#
# Easiest way: double-click install.cmd (it runs this file).
# Or paste this into PowerShell:
#   irm https://raw.githubusercontent.com/ganfay/spotify-ai/main/install.ps1 | iex
#
# Pasted that way, options are given before it as variables (ready commands are in the README):
#   $env:SPOTIFY_AI_UNINSTALL='1'   $env:SPOTIFY_AI_FORCE='1'   $env:SPOTIFY_AI_CLEAN='yes'
#   $env:SPOTIFY_AI_ADBLOCK='off'   $env:SPOTIFY_AI_BLOCK_REPORTS='off'
#
# Options (when run as a file, or through install.cmd):
#   -Uninstall           return Spotify to its original state
#   -Adblock off         do not install the ad blocker at all (default: on; when installed
#                        it can also be switched in the app's Settings)
#   -BlockReports off    let Spotify send crash reports and interface logs to its developers
#   -Force               do not ask when Spotify is newer than the tested version
#   -NoLaunch            do not start Spotify at the end
#   -CleanSpotify yes    when the installed Spotify was changed by another mod, replace it
#                        with a clean copy without asking (no = keep it)
#
# Choices are remembered, so a later plain run keeps them.
# Listening statistics (Recently played, Wrapped) are never blocked.
#
# What it does (the same as install.sh on Linux, see docs/DECISIONS.md):
#   1. installs Spotify from Spotify's own server if it is missing;
#   2. stops Spotify auto-updates (a locked file where the updater keeps its downloads);
#   3. installs Spicetify at a pinned version into %LOCALAPPDATA%\spicetify;
#   4. installs the adblockify extension at a pinned commit;
#   5. installs the AI Playlists app and the looks (a theme folder with Spotify's own
#      colours, and a small startup extension that applies a chosen look);
#   6. applies everything to Spotify.
# Downloads are checked by SHA-256 (Spotify's own installer: by its digital signature).
# Nothing needs administrator rights. This file must stay plain ASCII.

param(
  [switch]$Uninstall,
  [ValidateSet('', 'on', 'off')][string]$Adblock = '',
  [ValidateSet('', 'on', 'off')][string]$BlockReports = '',
  [switch]$Force,
  [switch]$NoLaunch,
  [ValidateSet('', 'yes', 'no')][string]$CleanSpotify = ''
)

# Options for the "irm | iex" way, where parameters cannot be passed. (Running a
# downloaded script block with parameters is a form Windows Defender blocks.)
if ($env:SPOTIFY_AI_UNINSTALL -eq '1') { $Uninstall = $true }
if ($env:SPOTIFY_AI_FORCE -eq '1') { $Force = $true }
if ($env:SPOTIFY_AI_ADBLOCK -eq 'on' -or $env:SPOTIFY_AI_ADBLOCK -eq 'off') { $Adblock = $env:SPOTIFY_AI_ADBLOCK }
if ($env:SPOTIFY_AI_BLOCK_REPORTS -eq 'on' -or $env:SPOTIFY_AI_BLOCK_REPORTS -eq 'off') { $BlockReports = $env:SPOTIFY_AI_BLOCK_REPORTS }
if ($env:SPOTIFY_AI_CLEAN -eq 'yes' -or $env:SPOTIFY_AI_CLEAN -eq 'no') { $CleanSpotify = $env:SPOTIFY_AI_CLEAN }

function Install-SpotifyAi {
  param([bool]$Uninstall, [string]$Adblock, [string]$BlockReports, [bool]$Force, [bool]$NoLaunch, [string]$Here, [string]$CleanSpotify)

  $ErrorActionPreference = 'Stop'
  $ProgressPreference = 'SilentlyContinue'   # the progress bar makes downloads very slow
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

  $BaseUrl = 'https://raw.githubusercontent.com/ganfay/spotify-ai/main'
  if ($env:SPOTIFY_AI_BASE_URL) { $BaseUrl = $env:SPOTIFY_AI_BASE_URL.TrimEnd('/') }

  $SpotifyDir = Join-Path $env:APPDATA 'Spotify'
  $SpotifyExe = Join-Path $SpotifyDir 'Spotify.exe'
  $Prefs = Join-Path $SpotifyDir 'prefs'
  $SpicetifyHome = Join-Path $env:LOCALAPPDATA 'spicetify'
  $Spicetify = Join-Path $SpicetifyHome 'spicetify.exe'
  $ConfigDir = Join-Path $env:APPDATA 'spicetify'
  $UpdateBlock = Join-Path $env:LOCALAPPDATA 'Spotify\Update'
  $OptionsFile = Join-Path $env:APPDATA 'spotify-ai\options'
  # Written when THIS installer put Spicetify there. Without it, uninstall leaves a
  # Spicetify the user set up themselves alone and removes only our parts.
  $OursMarker = Join-Path $SpicetifyHome '.installed-by-spotify-ai'
  # Spicetify's "restore" deletes this file of Spotify and never brings it back. A copy
  # is kept and returned on uninstall, so that Spotify really is as it was.
  $KeepDir = Join-Path $env:APPDATA 'spotify-ai\originals'
  $KeepFile = 'native-licenses.html'
  $Extension = 'spotify-ai-adblock.js'
  $AgentApp = 'ai-playlists'
  $CoreExtension = 'spotify-ai-core.js'   # applies the saved look; first-start hint
  $Theme = 'spotify-ai'                   # theme folder: stock colours + the looks' styles
  $ThemeBeforeFile = Join-Path $env:APPDATA 'spotify-ai\theme-before'
  $Utf8 = New-Object System.Text.UTF8Encoding($false)
  $Work = Join-Path ([IO.Path]::GetTempPath()) ('spotify-ai-' + [Guid]::NewGuid().ToString('N'))
  $Local = [bool]$Here -and (Test-Path -LiteralPath (Join-Path $Here 'versions'))
  $SpicetifyFlags = @()

  # The language for the messages a person has to understand (questions, errors, the
  # last line). Progress lines stay English. $env:SPOTIFY_AI_LANG = uk|ru|de|en overrides.
  $UiLang = "$env:SPOTIFY_AI_LANG"
  if (-not $UiLang) { try { $UiLang = (Get-UICulture).TwoLetterISOLanguageName } catch { $UiLang = 'en' } }
  # >>> texts (generated by scripts/dev/gen-installer-texts.py; do not edit by hand)
  $Texts = @{
    en = @{
      newer_1 = 'Spotify {0} is newer than the tested {1}. It usually works; if it does not, uninstalling brings Spotify back.'
      newer_ask = 'Try anyway?'
      newer_stop = 'Spotify {0} is newer than the newest tested version ({1}). Nothing was changed. Run this again and answer yes, or wait for an update of this installer.'
      newer_force = 'Spotify {0} is newer than the tested {1}. Trying anyway.'
      mod_1 = 'This Spotify was modified (another mod, or a cracked copy).'
      mod_2 = 'A clean one from Spotify can replace it: you stay logged in, playlists are safe.'
      mod_3 = '(Keeping it: ads may stay, AI Playlists may not appear, Spotify may open empty.)'
      mod_ask = 'Replace it with a clean Spotify?'
      mod_keep = 'Keeping the modified Spotify. If something does not work, run this again and answer yes.'
      open_once = 'Open Spotify, log in, close it, then run this again.'
      app_mgmt = 'macOS does not let this terminal change apps. Open System Settings > Privacy & Security > App Management, switch on your terminal app, quit the terminal completely, open it again and run this again.'
      store_1 = 'Spotify from the Microsoft Store cannot be modified. It has to be replaced by the normal Spotify; your account and playlists are not touched.'
      store_ask = 'Remove the Store version now?'
      store_stop = 'Uninstall Spotify in Windows Settings > Apps, then run this again.'
      finished = 'Done. The AI Playlists button is in the top bar of Spotify, left of Home.'
      finished_un = 'Done. Spotify is back to its original state.'
      titlebar_relogin = 'The title bar changes after you log out and back in.'
    }
    uk = @{
      newer_1 = [regex]::Unescape('Spotify {0} \u043d\u043e\u0432\u0456\u0448\u0438\u0439 \u0437\u0430 \u043f\u0435\u0440\u0435\u0432\u0456\u0440\u0435\u043d\u0443 \u0432\u0435\u0440\u0441\u0456\u044e {1}. \u0417\u0430\u0437\u0432\u0438\u0447\u0430\u0439 \u0443\u0441\u0435 \u043f\u0440\u0430\u0446\u044e\u0454; \u044f\u043a\u0449\u043e \u043d\u0456 \u2014 \u0432\u0438\u0434\u0430\u043b\u0435\u043d\u043d\u044f \u043f\u043e\u0432\u0435\u0440\u043d\u0435 Spotify \u044f\u043a \u0431\u0443\u0432.')
      newer_ask = [regex]::Unescape('\u0421\u043f\u0440\u043e\u0431\u0443\u0432\u0430\u0442\u0438?')
      newer_stop = [regex]::Unescape('Spotify {0} \u043d\u043e\u0432\u0456\u0448\u0438\u0439 \u0437\u0430 \u043e\u0441\u0442\u0430\u043d\u043d\u044e \u043f\u0435\u0440\u0435\u0432\u0456\u0440\u0435\u043d\u0443 \u0432\u0435\u0440\u0441\u0456\u044e ({1}). \u041d\u0456\u0447\u043e\u0433\u043e \u043d\u0435 \u0437\u043c\u0456\u043d\u0435\u043d\u043e. \u0417\u0430\u043f\u0443\u0441\u0442\u0438 \u0449\u0435 \u0440\u0430\u0437 \u0456 \u0432\u0456\u0434\u043f\u043e\u0432\u0456\u0434\u0430\u0439 \u00ab\u0442\u0430\u043a\u00bb, \u0430\u0431\u043e \u0434\u043e\u0447\u0435\u043a\u0430\u0439\u0441\u044f \u043e\u043d\u043e\u0432\u043b\u0435\u043d\u043d\u044f \u0456\u043d\u0441\u0442\u0430\u043b\u044f\u0442\u043e\u0440\u0430.')
      newer_force = [regex]::Unescape('Spotify {0} \u043d\u043e\u0432\u0456\u0448\u0438\u0439 \u0437\u0430 \u043f\u0435\u0440\u0435\u0432\u0456\u0440\u0435\u043d\u0443 \u0432\u0435\u0440\u0441\u0456\u044e {1}. \u041f\u0440\u043e\u0431\u0443\u044e \u0432\u0441\u0435 \u043e\u0434\u043d\u043e.')
      mod_1 = [regex]::Unescape('\u0426\u0435\u0439 Spotify \u043a\u0438\u043c\u043e\u0441\u044c \u0437\u043c\u0456\u043d\u0435\u043d\u043e (\u0456\u043d\u0448\u0438\u0439 \u043c\u043e\u0434 \u0430\u0431\u043e \u0437\u043b\u0430\u043c\u0430\u043d\u0430 \u043a\u043e\u043f\u0456\u044f).')
      mod_2 = [regex]::Unescape('\u0419\u043e\u0433\u043e \u043c\u043e\u0436\u043d\u0430 \u0437\u0430\u043c\u0456\u043d\u0438\u0442\u0438 \u0447\u0438\u0441\u0442\u0438\u043c \u0432\u0456\u0434 Spotify: \u0432\u0445\u0456\u0434 \u0432 \u0430\u043a\u0430\u0443\u043d\u0442 \u0437\u0431\u0435\u0440\u0435\u0436\u0435\u0442\u044c\u0441\u044f, \u043f\u043b\u0435\u0439\u043b\u0438\u0441\u0442\u0438 \u0432 \u0431\u0435\u0437\u043f\u0435\u0446\u0456.')
      mod_3 = [regex]::Unescape('(\u042f\u043a\u0449\u043e \u043b\u0438\u0448\u0438\u0442\u0438: \u0440\u0435\u043a\u043b\u0430\u043c\u0430 \u043c\u043e\u0436\u0435 \u043b\u0438\u0448\u0438\u0442\u0438\u0441\u044c, AI Playlists \u043c\u043e\u0436\u0435 \u043d\u0435 \u0437\u0027\u044f\u0432\u0438\u0442\u0438\u0441\u044c, Spotify \u043c\u043e\u0436\u0435 \u0432\u0456\u0434\u043a\u0440\u0438\u0442\u0438\u0441\u044c \u043f\u043e\u0440\u043e\u0436\u043d\u0456\u043c.)')
      mod_ask = [regex]::Unescape('\u0417\u0430\u043c\u0456\u043d\u0438\u0442\u0438 \u043d\u0430 \u0447\u0438\u0441\u0442\u0438\u0439 Spotify?')
      mod_keep = [regex]::Unescape('\u041b\u0438\u0448\u0430\u044e \u0437\u043c\u0456\u043d\u0435\u043d\u0438\u0439 Spotify. \u042f\u043a\u0449\u043e \u0449\u043e\u0441\u044c \u043d\u0435 \u043f\u0440\u0430\u0446\u044e\u0432\u0430\u0442\u0438\u043c\u0435 \u2014 \u0437\u0430\u043f\u0443\u0441\u0442\u0438 \u0449\u0435 \u0440\u0430\u0437 \u0456 \u0432\u0456\u0434\u043f\u043e\u0432\u0456\u0434\u0430\u0439 \u00ab\u0442\u0430\u043a\u00bb.')
      open_once = [regex]::Unescape('\u0412\u0456\u0434\u043a\u0440\u0438\u0439 Spotify, \u0443\u0432\u0456\u0439\u0434\u0438 \u0432 \u0430\u043a\u0430\u0443\u043d\u0442, \u0437\u0430\u043a\u0440\u0438\u0439 \u0439\u043e\u0433\u043e \u0456 \u0437\u0430\u043f\u0443\u0441\u0442\u0438 \u0446\u0435 \u0449\u0435 \u0440\u0430\u0437.')
      app_mgmt = [regex]::Unescape('macOS \u043d\u0435 \u0434\u043e\u0437\u0432\u043e\u043b\u044f\u0454 \u0446\u044c\u043e\u043c\u0443 \u0442\u0435\u0440\u043c\u0456\u043d\u0430\u043b\u0443 \u0437\u043c\u0456\u043d\u044e\u0432\u0430\u0442\u0438 \u043f\u0440\u043e\u0433\u0440\u0430\u043c\u0438. \u0412\u0456\u0434\u043a\u0440\u0438\u0439 \u0421\u0438\u0441\u0442\u0435\u043c\u043d\u0456 \u043d\u0430\u043b\u0430\u0448\u0442\u0443\u0432\u0430\u043d\u043d\u044f > \u041a\u043e\u043d\u0444\u0456\u0434\u0435\u043d\u0446\u0456\u0439\u043d\u0456\u0441\u0442\u044c \u0456 \u0431\u0435\u0437\u043f\u0435\u043a\u0430 > \u041a\u0435\u0440\u0443\u0432\u0430\u043d\u043d\u044f \u043f\u0440\u043e\u0433\u0440\u0430\u043c\u0430\u043c\u0438, \u0443\u0432\u0456\u043c\u043a\u043d\u0438 \u0441\u0432\u0456\u0439 \u0442\u0435\u0440\u043c\u0456\u043d\u0430\u043b, \u043f\u043e\u0432\u043d\u0456\u0441\u0442\u044e \u0437\u0430\u043a\u0440\u0438\u0439 \u0439\u043e\u0433\u043e, \u0432\u0456\u0434\u043a\u0440\u0438\u0439 \u0437\u043d\u043e\u0432\u0443 \u0456 \u0437\u0430\u043f\u0443\u0441\u0442\u0438 \u0446\u0435 \u0449\u0435 \u0440\u0430\u0437.')
      store_1 = [regex]::Unescape('Spotify \u0437 Microsoft Store \u0437\u043c\u0456\u043d\u044e\u0432\u0430\u0442\u0438 \u043d\u0435 \u043c\u043e\u0436\u043d\u0430. \u0419\u043e\u0433\u043e \u0442\u0440\u0435\u0431\u0430 \u0437\u0430\u043c\u0456\u043d\u0438\u0442\u0438 \u0437\u0432\u0438\u0447\u0430\u0439\u043d\u0438\u043c Spotify; \u0430\u043a\u0430\u0443\u043d\u0442 \u0456 \u043f\u043b\u0435\u0439\u043b\u0438\u0441\u0442\u0438 \u043d\u0435 \u0437\u0430\u0447\u0456\u043f\u0430\u044e\u0442\u044c\u0441\u044f.')
      store_ask = [regex]::Unescape('\u0412\u0438\u0434\u0430\u043b\u0438\u0442\u0438 \u0432\u0435\u0440\u0441\u0456\u044e \u0437 Store \u0437\u0430\u0440\u0430\u0437?')
      store_stop = [regex]::Unescape('\u0412\u0438\u0434\u0430\u043b\u0438 Spotify \u0443 \u041f\u0430\u0440\u0430\u043c\u0435\u0442\u0440\u0438 Windows > \u041f\u0440\u043e\u0433\u0440\u0430\u043c\u0438 \u0456 \u0437\u0430\u043f\u0443\u0441\u0442\u0438 \u0446\u0435 \u0449\u0435 \u0440\u0430\u0437.')
      finished = [regex]::Unescape('\u0413\u043e\u0442\u043e\u0432\u043e. \u041a\u043d\u043e\u043f\u043a\u0430 AI Playlists \u2014 \u0443 \u0432\u0435\u0440\u0445\u043d\u0456\u0439 \u043f\u0430\u043d\u0435\u043b\u0456 Spotify, \u0437\u043b\u0456\u0432\u0430 \u0432\u0456\u0434 \u00ab\u0413\u043e\u043b\u043e\u0432\u043d\u0430\u00bb.')
      finished_un = [regex]::Unescape('\u0413\u043e\u0442\u043e\u0432\u043e. Spotify \u043f\u043e\u0432\u0435\u0440\u043d\u0443\u0442\u043e \u0434\u043e \u043f\u043e\u0447\u0430\u0442\u043a\u043e\u0432\u043e\u0433\u043e \u0441\u0442\u0430\u043d\u0443.')
      titlebar_relogin = [regex]::Unescape('\u0421\u043c\u0443\u0433\u0430 \u0437\u0430\u0433\u043e\u043b\u043e\u0432\u043a\u0430 \u0437\u043c\u0456\u043d\u0438\u0442\u044c\u0441\u044f \u043f\u0456\u0441\u043b\u044f \u0442\u043e\u0433\u043e, \u044f\u043a \u0432\u0438\u0439\u0434\u0435\u0448 \u0456\u0437 \u0441\u0435\u0441\u0456\u0457 \u0456 \u0437\u0430\u0439\u0434\u0435\u0448 \u0437\u043d\u043e\u0432\u0443.')
    }
    ru = @{
      newer_1 = [regex]::Unescape('Spotify {0} \u043d\u043e\u0432\u0435\u0435 \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u043d\u043e\u0439 \u0432\u0435\u0440\u0441\u0438\u0438 {1}. \u041e\u0431\u044b\u0447\u043d\u043e \u0432\u0441\u0451 \u0440\u0430\u0431\u043e\u0442\u0430\u0435\u0442; \u0435\u0441\u043b\u0438 \u043d\u0435\u0442 \u2014 \u0443\u0434\u0430\u043b\u0435\u043d\u0438\u0435 \u0432\u0435\u0440\u043d\u0451\u0442 Spotify \u043a\u0430\u043a \u0431\u044b\u043b.')
      newer_ask = [regex]::Unescape('\u041f\u043e\u043f\u0440\u043e\u0431\u043e\u0432\u0430\u0442\u044c?')
      newer_stop = [regex]::Unescape('Spotify {0} \u043d\u043e\u0432\u0435\u0435 \u043f\u043e\u0441\u043b\u0435\u0434\u043d\u0435\u0439 \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u043d\u043e\u0439 \u0432\u0435\u0440\u0441\u0438\u0438 ({1}). \u041d\u0438\u0447\u0435\u0433\u043e \u043d\u0435 \u0438\u0437\u043c\u0435\u043d\u0435\u043d\u043e. \u0417\u0430\u043f\u0443\u0441\u0442\u0438 \u0435\u0449\u0451 \u0440\u0430\u0437 \u0438 \u043e\u0442\u0432\u0435\u0442\u044c \u00ab\u0434\u0430\u00bb, \u0438\u043b\u0438 \u0434\u043e\u0436\u0434\u0438\u0441\u044c \u043e\u0431\u043d\u043e\u0432\u043b\u0435\u043d\u0438\u044f \u0443\u0441\u0442\u0430\u043d\u043e\u0432\u0449\u0438\u043a\u0430.')
      newer_force = [regex]::Unescape('Spotify {0} \u043d\u043e\u0432\u0435\u0435 \u043f\u0440\u043e\u0432\u0435\u0440\u0435\u043d\u043d\u043e\u0439 \u0432\u0435\u0440\u0441\u0438\u0438 {1}. \u041f\u0440\u043e\u0431\u0443\u044e \u0432\u0441\u0451 \u0440\u0430\u0432\u043d\u043e.')
      mod_1 = [regex]::Unescape('\u042d\u0442\u043e\u0442 Spotify \u043a\u0435\u043c-\u0442\u043e \u0438\u0437\u043c\u0435\u043d\u0451\u043d (\u0434\u0440\u0443\u0433\u043e\u0439 \u043c\u043e\u0434 \u0438\u043b\u0438 \u0432\u0437\u043b\u043e\u043c\u0430\u043d\u043d\u0430\u044f \u043a\u043e\u043f\u0438\u044f).')
      mod_2 = [regex]::Unescape('\u0415\u0433\u043e \u043c\u043e\u0436\u043d\u043e \u0437\u0430\u043c\u0435\u043d\u0438\u0442\u044c \u0447\u0438\u0441\u0442\u044b\u043c \u043e\u0442 Spotify: \u0432\u0445\u043e\u0434 \u0432 \u0430\u043a\u043a\u0430\u0443\u043d\u0442 \u0441\u043e\u0445\u0440\u0430\u043d\u0438\u0442\u0441\u044f, \u043f\u043b\u0435\u0439\u043b\u0438\u0441\u0442\u044b \u0432 \u0431\u0435\u0437\u043e\u043f\u0430\u0441\u043d\u043e\u0441\u0442\u0438.')
      mod_3 = [regex]::Unescape('(\u0415\u0441\u043b\u0438 \u043e\u0441\u0442\u0430\u0432\u0438\u0442\u044c: \u0440\u0435\u043a\u043b\u0430\u043c\u0430 \u043c\u043e\u0436\u0435\u0442 \u043e\u0441\u0442\u0430\u0442\u044c\u0441\u044f, AI Playlists \u043c\u043e\u0436\u0435\u0442 \u043d\u0435 \u043f\u043e\u044f\u0432\u0438\u0442\u044c\u0441\u044f, Spotify \u043c\u043e\u0436\u0435\u0442 \u043e\u0442\u043a\u0440\u044b\u0442\u044c\u0441\u044f \u043f\u0443\u0441\u0442\u044b\u043c.)')
      mod_ask = [regex]::Unescape('\u0417\u0430\u043c\u0435\u043d\u0438\u0442\u044c \u043d\u0430 \u0447\u0438\u0441\u0442\u044b\u0439 Spotify?')
      mod_keep = [regex]::Unescape('\u041e\u0441\u0442\u0430\u0432\u043b\u044f\u044e \u0438\u0437\u043c\u0435\u043d\u0451\u043d\u043d\u044b\u0439 Spotify. \u0415\u0441\u043b\u0438 \u0447\u0442\u043e-\u0442\u043e \u043d\u0435 \u0431\u0443\u0434\u0435\u0442 \u0440\u0430\u0431\u043e\u0442\u0430\u0442\u044c \u2014 \u0437\u0430\u043f\u0443\u0441\u0442\u0438 \u0435\u0449\u0451 \u0440\u0430\u0437 \u0438 \u043e\u0442\u0432\u0435\u0442\u044c \u00ab\u0434\u0430\u00bb.')
      open_once = [regex]::Unescape('\u041e\u0442\u043a\u0440\u043e\u0439 Spotify, \u0432\u043e\u0439\u0434\u0438 \u0432 \u0430\u043a\u043a\u0430\u0443\u043d\u0442, \u0437\u0430\u043a\u0440\u043e\u0439 \u0435\u0433\u043e \u0438 \u0437\u0430\u043f\u0443\u0441\u0442\u0438 \u044d\u0442\u043e \u0435\u0449\u0451 \u0440\u0430\u0437.')
      app_mgmt = [regex]::Unescape('macOS \u043d\u0435 \u0440\u0430\u0437\u0440\u0435\u0448\u0430\u0435\u0442 \u044d\u0442\u043e\u043c\u0443 \u0442\u0435\u0440\u043c\u0438\u043d\u0430\u043b\u0443 \u0438\u0437\u043c\u0435\u043d\u044f\u0442\u044c \u043f\u0440\u043e\u0433\u0440\u0430\u043c\u043c\u044b. \u041e\u0442\u043a\u0440\u043e\u0439 \u0421\u0438\u0441\u0442\u0435\u043c\u043d\u044b\u0435 \u043d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0438 > \u041a\u043e\u043d\u0444\u0438\u0434\u0435\u043d\u0446\u0438\u0430\u043b\u044c\u043d\u043e\u0441\u0442\u044c \u0438 \u0431\u0435\u0437\u043e\u043f\u0430\u0441\u043d\u043e\u0441\u0442\u044c > \u0423\u043f\u0440\u0430\u0432\u043b\u0435\u043d\u0438\u0435 \u043f\u0440\u0438\u043b\u043e\u0436\u0435\u043d\u0438\u044f\u043c\u0438, \u0432\u043a\u043b\u044e\u0447\u0438 \u0441\u0432\u043e\u0439 \u0442\u0435\u0440\u043c\u0438\u043d\u0430\u043b, \u043f\u043e\u043b\u043d\u043e\u0441\u0442\u044c\u044e \u0437\u0430\u043a\u0440\u043e\u0439 \u0435\u0433\u043e, \u043e\u0442\u043a\u0440\u043e\u0439 \u0441\u043d\u043e\u0432\u0430 \u0438 \u0437\u0430\u043f\u0443\u0441\u0442\u0438 \u044d\u0442\u043e \u0435\u0449\u0451 \u0440\u0430\u0437.')
      store_1 = [regex]::Unescape('Spotify \u0438\u0437 Microsoft Store \u0438\u0437\u043c\u0435\u043d\u044f\u0442\u044c \u043d\u0435\u043b\u044c\u0437\u044f. \u0415\u0433\u043e \u043d\u0443\u0436\u043d\u043e \u0437\u0430\u043c\u0435\u043d\u0438\u0442\u044c \u043e\u0431\u044b\u0447\u043d\u044b\u043c Spotify; \u0430\u043a\u043a\u0430\u0443\u043d\u0442 \u0438 \u043f\u043b\u0435\u0439\u043b\u0438\u0441\u0442\u044b \u043d\u0435 \u0437\u0430\u0442\u0440\u0430\u0433\u0438\u0432\u0430\u044e\u0442\u0441\u044f.')
      store_ask = [regex]::Unescape('\u0423\u0434\u0430\u043b\u0438\u0442\u044c \u0432\u0435\u0440\u0441\u0438\u044e \u0438\u0437 Store \u0441\u0435\u0439\u0447\u0430\u0441?')
      store_stop = [regex]::Unescape('\u0423\u0434\u0430\u043b\u0438 Spotify \u0432 \u041f\u0430\u0440\u0430\u043c\u0435\u0442\u0440\u044b Windows > \u041f\u0440\u0438\u043b\u043e\u0436\u0435\u043d\u0438\u044f \u0438 \u0437\u0430\u043f\u0443\u0441\u0442\u0438 \u044d\u0442\u043e \u0435\u0449\u0451 \u0440\u0430\u0437.')
      finished = [regex]::Unescape('\u0413\u043e\u0442\u043e\u0432\u043e. \u041a\u043d\u043e\u043f\u043a\u0430 AI Playlists \u2014 \u0432 \u0432\u0435\u0440\u0445\u043d\u0435\u0439 \u043f\u0430\u043d\u0435\u043b\u0438 Spotify, \u0441\u043b\u0435\u0432\u0430 \u043e\u0442 \u00ab\u0413\u043b\u0430\u0432\u043d\u0430\u044f\u00bb.')
      finished_un = [regex]::Unescape('\u0413\u043e\u0442\u043e\u0432\u043e. Spotify \u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0451\u043d \u0432 \u0438\u0441\u0445\u043e\u0434\u043d\u043e\u0435 \u0441\u043e\u0441\u0442\u043e\u044f\u043d\u0438\u0435.')
      titlebar_relogin = [regex]::Unescape('\u041f\u043e\u043b\u043e\u0441\u0430 \u0437\u0430\u0433\u043e\u043b\u043e\u0432\u043a\u0430 \u0438\u0437\u043c\u0435\u043d\u0438\u0442\u0441\u044f \u043f\u043e\u0441\u043b\u0435 \u0442\u043e\u0433\u043e, \u043a\u0430\u043a \u0432\u044b\u0439\u0434\u0435\u0448\u044c \u0438\u0437 \u0441\u0435\u0430\u043d\u0441\u0430 \u0438 \u0437\u0430\u0439\u0434\u0451\u0448\u044c \u0441\u043d\u043e\u0432\u0430.')
    }
    de = @{
      newer_1 = 'Spotify {0} ist neuer als die getestete Version {1}. Meist funktioniert es; wenn nicht, stellt die Deinstallation Spotify wieder her.'
      newer_ask = 'Trotzdem versuchen?'
      newer_stop = [regex]::Unescape('Spotify {0} ist neuer als die neueste getestete Version ({1}). Nichts wurde ge\u00e4ndert. Starte es erneut und antworte mit Ja, oder warte auf ein Update dieses Installers.')
      newer_force = 'Spotify {0} ist neuer als die getestete Version {1}. Versuche es trotzdem.'
      mod_1 = [regex]::Unescape('Dieses Spotify wurde ver\u00e4ndert (eine andere Mod oder eine gecrackte Kopie).')
      mod_2 = 'Ein sauberes von Spotify kann es ersetzen: Du bleibst angemeldet, Playlists sind sicher.'
      mod_3 = [regex]::Unescape('(Wenn du es beh\u00e4ltst: Werbung kann bleiben, AI Playlists erscheint vielleicht nicht, Spotify \u00f6ffnet sich vielleicht leer.)')
      mod_ask = 'Durch ein sauberes Spotify ersetzen?'
      mod_keep = [regex]::Unescape('Das ver\u00e4nderte Spotify bleibt. Wenn etwas nicht funktioniert, starte erneut und antworte mit Ja.')
      open_once = [regex]::Unescape('\u00d6ffne Spotify, melde dich an, schlie\u00dfe es und starte das hier erneut.')
      app_mgmt = [regex]::Unescape('macOS erlaubt diesem Terminal nicht, Apps zu \u00e4ndern. \u00d6ffne Systemeinstellungen > Datenschutz & Sicherheit > App-Verwaltung, aktiviere deine Terminal-App, beende das Terminal vollst\u00e4ndig, \u00f6ffne es wieder und starte das hier erneut.')
      store_1 = [regex]::Unescape('Spotify aus dem Microsoft Store kann nicht ver\u00e4ndert werden. Es muss durch das normale Spotify ersetzt werden; Konto und Playlists bleiben unber\u00fchrt.')
      store_ask = 'Die Store-Version jetzt entfernen?'
      store_stop = 'Deinstalliere Spotify unter Windows-Einstellungen > Apps und starte das hier erneut.'
      finished = 'Fertig. Der Button AI Playlists ist in der oberen Leiste von Spotify, links von Start.'
      finished_un = 'Fertig. Spotify ist wieder im Originalzustand.'
      titlebar_relogin = [regex]::Unescape('Die Titelleiste \u00e4ndert sich, nachdem du dich ab- und wieder angemeldet hast.')
    }
  }
  # <<< texts
  if (-not $Texts.ContainsKey($UiLang)) { $UiLang = 'en' }
  # T key [values...] gives a message in the user's language.
  function T {
    $format = $Texts[$UiLang][$args[0]]
    if ($args.Count -le 1) { return $format }
    return ($format -f @($args | Select-Object -Skip 1))
  }

  function Say($text) { Write-Host ''; Write-Host "==> $text" -ForegroundColor Cyan }
  function Info($text) { Write-Host "    $text" }

  function Get-Download($url, $dest) {
    try {
      Invoke-WebRequest -Uri $url -OutFile $dest -UseBasicParsing
    } catch {
      throw "could not download $url ($($_.Exception.Message)). Check the internet connection and run again."
    }
  }

  # A file of this repository: from the folder next to this script, or from GitHub.
  function Get-RepoFile($relative, $dest) {
    if ($Local) {
      $source = Join-Path $Here ($relative -replace '/', '\')
      if (-not (Test-Path -LiteralPath $source)) { throw "$relative is missing. Download the repository again." }
      Copy-Item -LiteralPath $source -Destination $dest -Force
    } else {
      Get-Download "$BaseUrl/$relative" $dest
    }
  }

  function Test-Sha256($file, $expected) {
    $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash.ToLower()
    if ($actual -ne $expected) { throw "checksum mismatch for $(Split-Path $file -Leaf) - refusing to continue." }
  }

  # Runs Spicetify quietly; returns $true when it succeeded. (In Windows PowerShell 5.1
  # anything a program writes to its error stream stops a script unless handled like this.)
  function Invoke-Spicetify {
    $ErrorActionPreference = 'Continue'
    $all = @($SpicetifyFlags) + @($args)
    & $Spicetify @all 2>&1 | Out-Null
    return ($LASTEXITCODE -eq 0)
  }

  function Set-SpicetifyConfig {
    $all = @('config') + @($args)
    if (-not (Invoke-Spicetify @all)) { throw "Spicetify refused the setting: $($args -join ' ')" }
  }

  function Get-SpicetifyVersion {
    if (-not (Test-Path -LiteralPath $Spicetify)) { return '' }
    $ErrorActionPreference = 'Continue'
    $all = @($SpicetifyFlags) + @('-v')
    $out = (& $Spicetify @all 2>&1 | Out-String).Trim()
    return $out
  }

  function Get-Arch {
    $cpu = $env:PROCESSOR_ARCHITECTURE
    if ($env:PROCESSOR_ARCHITEW6432) { $cpu = $env:PROCESSOR_ARCHITEW6432 }
    switch ($cpu) {
      'AMD64' { return 'x64' }
      'ARM64' { return 'arm64' }
      default { throw "this processor type ($cpu) is not supported: Spotify has no current 32-bit version." }
    }
  }

  function Stop-Spotify {
    $running = @(Get-Process -Name Spotify -ErrorAction SilentlyContinue)
    if ($running.Count -eq 0) { return }
    Info 'closing Spotify'
    $running | Stop-Process -Force -ErrorAction SilentlyContinue
    for ($i = 0; $i -lt 50; $i++) {
      if (@(Get-Process -Name Spotify -ErrorAction SilentlyContinue).Count -eq 0) { return }
      Start-Sleep -Milliseconds 200
    }
    throw 'Spotify is still running. Close it and run the installer again.'
  }

  function Test-PrefsReady {
    if (-not (Test-Path -LiteralPath $Prefs)) { return $false }
    return [bool](Select-String -LiteralPath $Prefs -SimpleMatch -Pattern 'app.last-launched-version' -Quiet)
  }

  function Wait-PrefsReady($seconds) {
    for ($i = 0; $i -lt $seconds; $i++) {
      # The program files, the interface package and the first-run settings must all be there.
      if ((Test-Path -LiteralPath $SpotifyExe) -and (Test-Path -LiteralPath (Join-Path $SpotifyDir 'Apps\xpui.spa')) -and (Test-PrefsReady)) { return $true }
      Start-Sleep -Seconds 1
    }
    return $false
  }

  function Remove-StoreSpotify {
    $store = $null
    try { $store = Get-AppxPackage -Name 'SpotifyAB.SpotifyMusic' -ErrorAction SilentlyContinue } catch { }
    if (-not $store) { return }
    Info (T store_1)
    if (-not (Confirm-Yes (T store_ask) '')) { throw (T store_stop) }
    Stop-Spotify
    Remove-AppxPackage -Package $store.PackageFullName
    Info 'Store version removed'
  }

  function Install-Spotify {
    Say 'Installing Spotify'
    $name = if ((Get-Arch) -eq 'arm64') { 'SpotifyFullSetupARM64.exe' } else { 'SpotifyFullSetupX64.exe' }
    $setup = Join-Path $Work $name
    Info "downloading https://download.scdn.co/$name"
    Get-Download "https://download.scdn.co/$name" $setup
    $signature = Get-AuthenticodeSignature -LiteralPath $setup
    if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'Spotify') {
      throw 'the downloaded Spotify installer is not signed by Spotify - refusing to run it.'
    }
    Info 'running the Spotify installer (Spotify opens when it is ready)'
    Start-Process -FilePath $setup
    if (-not (Wait-PrefsReady 300)) {
      throw 'Spotify did not finish installing. Install it from https://www.spotify.com/download , open it once, then run this again.'
    }
    Info 'Spotify installed'
  }

  # Signs that this Spotify was changed by something else. Returns a list of findings (empty = looks original).
  function Get-ModSigns {
    $signs = @()
    foreach ($name in 'Spotify.exe', 'Spotify.dll', 'chrome_elf.dll') {
      $file = Join-Path $SpotifyDir $name
      if (-not (Test-Path -LiteralPath $file)) { continue }
      $signature = Get-AuthenticodeSignature -LiteralPath $file
      if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notmatch 'Spotify') { $signs += "$name is not signed by Spotify (patched)" }
    }
    # Files that ad-blocking mods put next to Spotify.exe (BlockTheSpot and similar), and backups left by patchers (SpotX).
    foreach ($name in 'dpapi.dll', 'version.dll', 'config.ini', 'Spotify.bak', 'Spotify.dll.bak', 'chrome_elf.dll.bak', 'Apps\xpui.bak') {
      if (Test-Path -LiteralPath (Join-Path $SpotifyDir $name)) { $signs += "extra file $name" }
    }
    if (-not (Test-Path -LiteralPath (Join-Path $SpotifyDir 'Apps\xpui.spa'))) { $signs += 'the interface package Apps\xpui.spa is missing' }
    return $signs
  }

  # A yes/no question (Enter = yes). A preset of 'yes' or 'no' answers it without asking.
  function Confirm-Yes($question, $preset) {
    if ($preset) { return ($preset -eq 'yes') }
    $answer = $null
    try { $answer = Read-Host "    $question [Y/n]" } catch { return $false }   # nobody to ask: keep what is there
    return ($answer -notmatch '^(n|no)$')
  }

  # First install only: a Spotify changed by another mod is a bad base. Offer Spotify's own copy.
  function Repair-ModifiedSpotify {
    # Already patched by Spicetify (ours or the user's): its backup is the base, nothing to check here.
    if (Test-Path -LiteralPath (Join-Path $SpotifyDir 'Apps\xpui') -PathType Container) { return }
    Say 'Checking that Spotify is original'
    $signs = @(Get-ModSigns)
    if ($signs.Count -eq 0) { Info 'ok: signed by Spotify, no traces of other mods'; return }
    Info (T mod_1)
    foreach ($sign in $signs) { Info "  - $sign" }
    Info (T mod_2)
    Info (T mod_3)
    if (-not (Confirm-Yes (T mod_ask) $CleanSpotify)) {
      Info (T mod_keep)
      return
    }
    Stop-Spotify
    # Everything of the program goes; the login and the settings ("prefs", "Users") stay.
    foreach ($item in Get-ChildItem -LiteralPath $SpotifyDir -Force) {
      if ($item.Name -eq 'prefs' -or $item.Name -eq 'Users') { continue }
      Remove-Item -LiteralPath $item.FullName -Recurse -Force
    }
    Install-Spotify
    Start-Sleep -Seconds 8   # the fresh copy starts once and records its own version
    Stop-Spotify
  }

  function Test-System {
    Say 'Checking the system'
    if ($PSVersionTable.PSVersion -lt [version]'5.1') { throw 'PowerShell 5.1 or newer is required (Windows 10 and 11 have it).' }
    [void](Get-Arch)
    $me = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = New-Object Security.Principal.WindowsPrincipal($me)
    if ($principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
      # Spicetify refuses to run as administrator unless told so.
      Info "NOTE: running as administrator. Installing for the Windows user '$($me.Name)'."
      Set-Variable -Name SpicetifyFlags -Value @('--bypass-admin') -Scope 1
    }
  }

  function Test-Spotify {
    Remove-StoreSpotify
    if (-not (Test-Path -LiteralPath $SpotifyExe)) { Install-Spotify } else { Repair-ModifiedSpotify }
    if (-not (Test-PrefsReady)) {
      Info 'Spotify has not been opened yet: opening it once'
      Start-Process -FilePath $SpotifyExe
      if (-not (Wait-PrefsReady 90)) { throw (T open_once) }
    }
    $raw = (Get-Item -LiteralPath $SpotifyExe).VersionInfo.FileVersion
    if ("$raw" -notmatch '(\d+)[.,]\s*(\d+)[.,]\s*(\d+)') {
      Info "WARNING: cannot read the Spotify version ('$raw'). Continuing."
      return
    }
    $installed = [version]"$($Matches[1]).$($Matches[2]).$($Matches[3])"
    $newest = [version]$V['SPOTIFY_MAX']
    if ($installed -le $newest) {
      Info "Spotify $raw (supported)"
    } elseif ($Force) {
      Info (T newer_force $raw $newest)
    } else {
      # Spotify publishes a new version nearly every week; most of them work.
      Info (T newer_1 $raw $newest)
      if (-not (Confirm-Yes (T newer_ask) '')) { throw (T newer_stop $raw $newest) }
    }
  }

  function Block-Updates {
    Say 'Blocking Spotify auto-updates'
    try {
      if ((Test-Path -LiteralPath $UpdateBlock -PathType Leaf) -and (Get-Item -LiteralPath $UpdateBlock -Force).IsReadOnly) {
        Info 'already blocked'
        return
      }
      $parent = Split-Path $UpdateBlock -Parent
      if (-not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
      if (Test-Path -LiteralPath $UpdateBlock) { Remove-Item -LiteralPath $UpdateBlock -Recurse -Force }
      # The updater downloads into a folder with this name. A locked file in its place stops it.
      [IO.File]::WriteAllText($UpdateBlock, 'Created by spotify-ai to block Spotify auto-updates. The uninstaller removes it.')
      $acl = Get-Acl -LiteralPath $UpdateBlock
      $rule = New-Object Security.AccessControl.FileSystemAccessRule(
        [Security.Principal.WindowsIdentity]::GetCurrent().User, 'Write, Delete', 'Deny')
      $acl.AddAccessRule($rule)
      Set-ItemProperty -LiteralPath $UpdateBlock -Name IsReadOnly -Value $true
      Set-Acl -LiteralPath $UpdateBlock -AclObject $acl
      Info 'blocked (the uninstaller undoes this)'
    } catch {
      Info "WARNING: could not block updates ($($_.Exception.Message))."
      Info 'Everything else still works; after a Spotify update just run the installer again.'
    }
  }

  function Unblock-Updates {
    if (-not (Test-Path -LiteralPath $UpdateBlock -PathType Leaf)) { return }
    try {
      $acl = Get-Acl -LiteralPath $UpdateBlock
      foreach ($rule in @($acl.Access)) {
        if ($rule.AccessControlType -eq 'Deny' -and -not $rule.IsInherited) { [void]$acl.RemoveAccessRule($rule) }
      }
      Set-Acl -LiteralPath $UpdateBlock -AclObject $acl
      Set-ItemProperty -LiteralPath $UpdateBlock -Name IsReadOnly -Value $false
      Remove-Item -LiteralPath $UpdateBlock -Force
      Info 'updates allowed again'
    } catch {
      Info "WARNING: could not remove $UpdateBlock ($($_.Exception.Message)). Delete it by hand to allow updates."
    }
  }

  function Install-Spicetify {
    $wanted = $V['SPICETIFY_CLI']
    Say "Spicetify $wanted"
    if ((Get-SpicetifyVersion) -eq $wanted) { Info 'already installed'; return }
    $fresh = -not ((Test-Path -LiteralPath $SpicetifyHome) -or (Test-Path -LiteralPath $ConfigDir))
    $arch = Get-Arch
    $zip = Join-Path $Work 'spicetify.zip'
    Get-Download "https://github.com/spicetify/cli/releases/download/v$wanted/spicetify-$wanted-windows-$arch.zip" $zip
    Test-Sha256 $zip $V["SPICETIFY_CLI_SHA256_WINDOWS_$($arch.ToUpper())"]
    New-Item -ItemType Directory -Path $SpicetifyHome -Force | Out-Null
    Expand-Archive -LiteralPath $zip -DestinationPath $SpicetifyHome -Force
    if ($fresh) { [IO.File]::WriteAllText($OursMarker, '') }
    Info "installed into $SpicetifyHome"
  }

  function Install-Adblockify {
    $commit = $V['ADBLOCKIFY_COMMIT']
    $sha = $V['ADBLOCKIFY_SHA256']
    Say "adblockify ($($commit.Substring(0, 7)))"
    $target = Join-Path $ConfigDir "Extensions\$Extension"
    $marker = "adblockify $commit sha256:$sha wrapper:2"
    if ((Test-Path -LiteralPath $target) -and (Select-String -LiteralPath $target -SimpleMatch -Pattern $marker -Quiet)) {
      Info 'already installed'
      return
    }
    $tmp = Join-Path $Work 'adblock.js'
    Get-Download "https://raw.githubusercontent.com/rxri/spicetify-extensions/$commit/adblock/adblock.js" $tmp
    Test-Sha256 $tmp $sha
    # The verified, unchanged file is wrapped in a check, so ad blocking can be
    # switched off in AI Playlists -> Settings (takes effect when Spotify restarts).
    # The original goes into its own function, so that its leading "use strict"
    # is still the first statement of a function body.
    $head = @(
      "// $marker",
      '// adblockify by rxri (MIT): https://github.com/rxri/spicetify-extensions',
      '(function () {',
      '  try { if (localStorage.getItem("spotify-ai:adblock") === "off") return; } catch (e) {}',
      '  window.__spotifyAiAdblock = true;',
      '  (function () {'
    ) -join "`n"
    $original = [IO.File]::ReadAllText($tmp, $Utf8)
    New-Item -ItemType Directory -Path (Split-Path $target -Parent) -Force | Out-Null
    [IO.File]::WriteAllText($target, $head + "`n" + $original + "`n  })();`n})();`n", $Utf8)
    Info 'installed'
  }

  function Install-Agent {
    Say 'AI Playlists app'
    $source = Join-Path $Work $AgentApp
    New-Item -ItemType Directory -Path $source -Force | Out-Null
    $files = @('index.js', 'manifest.json')
    foreach ($file in $files) { Get-RepoFile "agent/release/$AgentApp/$file" (Join-Path $source $file) }
    $target = Join-Path $ConfigDir "CustomApps\$AgentApp"
    $same = $true
    foreach ($file in $files) {
      $there = Join-Path $target $file
      if (-not (Test-Path -LiteralPath $there)) { $same = $false; break }
      if ((Get-FileHash -LiteralPath $there).Hash -ne (Get-FileHash -LiteralPath (Join-Path $source $file)).Hash) { $same = $false; break }
    }
    if ($same) { Info 'already installed'; return }
    if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Recurse -Force }
    New-Item -ItemType Directory -Path $target -Force | Out-Null
    foreach ($file in $files) { Copy-Item -LiteralPath (Join-Path $source $file) -Destination (Join-Path $target $file) }
    Info 'installed'
  }

  # Looks (colours, gradients, themes) and the first-start hint: a small startup
  # extension plus a theme folder with Spotify's stock colours and the looks' styles.
  function Install-Looks {
    Say 'Looks'
    $extensions = Join-Path $ConfigDir 'Extensions'
    $themeDir = Join-Path $ConfigDir "Themes\$Theme"
    New-Item -ItemType Directory -Path $extensions -Force | Out-Null
    New-Item -ItemType Directory -Path $themeDir -Force | Out-Null
    Get-RepoFile "agent/release/$CoreExtension" (Join-Path $extensions $CoreExtension)
    foreach ($file in 'color.ini', 'user.css') { Get-RepoFile "agent/release/theme/$file" (Join-Path $themeDir $file) }
    Info 'installed'
  }

  function Get-IniValue($ini, $key) {
    $line = Get-IniLine $ini $key
    if ($line -match '^[^=]*=\s*(.*?)\s*$') { return $Matches[1] }
    return ''
  }

  function Read-Options {
    $options = @{ ADBLOCK = 'on'; BLOCK_REPORTS = 'on' }
    if (Test-Path -LiteralPath $OptionsFile) {
      foreach ($line in Get-Content -LiteralPath $OptionsFile) {
        if ($line -match '^(ADBLOCK|BLOCK_REPORTS)=(on|off)$') { $options[$Matches[1]] = $Matches[2] }
      }
    }
    return $options
  }

  function Save-Options($options) {
    New-Item -ItemType Directory -Path (Split-Path $OptionsFile -Parent) -Force | Out-Null
    [IO.File]::WriteAllText($OptionsFile, "ADBLOCK=$($options.ADBLOCK)`nBLOCK_REPORTS=$($options.BLOCK_REPORTS)`n")
  }

  function Get-IniLine($ini, $key) {
    $line = Get-Content -LiteralPath $ini | Where-Object { $_ -match "^$key\b" } | Select-Object -First 1
    return "$line"
  }

  function Set-Configuration($options) {
    Say 'Configuring Spicetify'
    [void](Invoke-Spicetify config)                       # creates the config on first run
    $ini = Join-Path $ConfigDir 'config-xpui.ini'
    if (-not (Test-Path -LiteralPath $ini)) { throw "Spicetify did not create its config ($ini)." }
    # A Spicetify that was here before us may have its own theme: remember it, so
    # uninstalling can put it back.
    $themeNow = Get-IniValue $ini 'current_theme'
    if ($themeNow -ne $Theme -and -not (Test-Path -LiteralPath $OursMarker) -and -not (Test-Path -LiteralPath $ThemeBeforeFile)) {
      New-Item -ItemType Directory -Path (Split-Path $ThemeBeforeFile -Parent) -Force | Out-Null
      $lines = @($themeNow, (Get-IniValue $ini 'color_scheme'), (Get-IniValue $ini 'inject_css'), (Get-IniValue $ini 'replace_colors'))
      [IO.File]::WriteAllText($ThemeBeforeFile, ($lines -join "`n") + "`n")
    }
    # Our theme: Spotify's own colours until a look is chosen in AI Playlists > Appearance.
    Set-SpicetifyConfig current_theme $Theme color_scheme base inject_css 1 replace_colors 1 inject_theme_js 0
    if (-not (Get-IniLine $ini 'extensions').Contains($CoreExtension)) {
      Set-SpicetifyConfig extensions $CoreExtension
    }
    # We ship pinned versions, so Spicetify's own update check would only add a request at startup.
    Set-SpicetifyConfig check_spicetify_update 0
    $hasExtension = (Get-IniLine $ini 'extensions').Contains($Extension)
    if ($options.ADBLOCK -eq 'on' -and -not $hasExtension) {
      Set-SpicetifyConfig extensions $Extension
    } elseif ($options.ADBLOCK -eq 'off' -and $hasExtension) {
      Set-SpicetifyConfig extensions "$Extension-"
    }
    $reports = if ($options.BLOCK_REPORTS -eq 'off') { '0' } else { '1' }
    Set-SpicetifyConfig disable_sentry $reports disable_ui_logging $reports
    Info "ad blocking: $($options.ADBLOCK); crash reports and interface logs to Spotify blocked: $($options.BLOCK_REPORTS)"
    if ((Get-IniLine $ini 'custom_apps') -notmatch "\b$AgentApp\b") {
      Set-SpicetifyConfig custom_apps $AgentApp
    }
    Info 'ok'
  }

  function Get-InstalledVersion {
    if (-not (Test-Path -LiteralPath $SpotifyExe)) { return '' }
    return "$((Get-Item -LiteralPath $SpotifyExe).VersionInfo.FileVersion)"
  }

  function Save-OriginalFile {
    $file = Join-Path $SpotifyDir "Apps\$KeepFile"
    if (-not (Test-Path -LiteralPath $file)) { return }
    New-Item -ItemType Directory -Path $KeepDir -Force | Out-Null
    Copy-Item -LiteralPath $file -Destination (Join-Path $KeepDir $KeepFile) -Force
    [IO.File]::WriteAllText((Join-Path $KeepDir 'version'), (Get-InstalledVersion))
  }

  function Restore-OriginalFile {
    $file = Join-Path $SpotifyDir "Apps\$KeepFile"
    $kept = Join-Path $KeepDir $KeepFile
    $version = Join-Path $KeepDir 'version'
    if (-not (Test-Path -LiteralPath $kept) -or (Test-Path -LiteralPath $file)) { return }
    # Only into the Spotify version it was taken from.
    if (-not (Test-Path -LiteralPath $version) -or ([IO.File]::ReadAllText($version) -ne (Get-InstalledVersion))) { return }
    Copy-Item -LiteralPath $kept -Destination $file -Force -ErrorAction SilentlyContinue
  }

  function Invoke-Apply($options) {
    Say 'Applying to Spotify'
    Stop-Spotify
    Save-OriginalFile
    $xpui = Join-Path $SpotifyDir 'Apps\xpui'
    # Start from Spotify's own files every time: this is what makes a re-run a repair.
    if (Test-Path -LiteralPath $xpui -PathType Container) {
      if (-not (Invoke-Spicetify restore)) {
        throw 'Spotify files are modified but Spicetify has no backup. Reinstall Spotify from https://www.spotify.com/download and run this again.'
      }
    }
    [void](Invoke-Spicetify clear)
    if (-not (Invoke-Spicetify backup apply)) { throw 'Spicetify could not patch this Spotify version.' }
    $applied = Test-Path -LiteralPath (Join-Path $xpui "extensions\$Extension")
    if ($options.ADBLOCK -eq 'on' -and -not $applied) { throw 'the ad-blocking extension was not applied.' }
    if ($options.ADBLOCK -eq 'off' -and $applied) { throw 'the ad-blocking extension is still applied.' }
    if (-not (Test-Path -Path (Join-Path $xpui "spicetify-routes-$AgentApp*"))) { throw 'the AI Playlists app was not applied.' }
    if (-not (Test-Path -LiteralPath (Join-Path $xpui "extensions\$CoreExtension")) -or -not (Test-Path -LiteralPath (Join-Path $xpui 'user.css'))) {
      throw 'the looks were not applied.'
    }
    Info 'done'
  }

  function Invoke-Uninstall {
    Say 'Uninstalling'
    Stop-Spotify
    $hasSpicetify = Test-Path -LiteralPath $Spicetify
    if ($hasSpicetify -and (Test-Path -LiteralPath (Join-Path $SpotifyDir 'Apps\xpui') -PathType Container)) {
      if (-not (Invoke-Spicetify restore)) {
        # Nothing is deleted: the backup Spicetify holds may still be needed.
        throw 'could not restore the Spotify files. Nothing was removed. To reset Spotify, reinstall it from https://www.spotify.com/download and run this again.'
      }
      Restore-OriginalFile
      Info 'Spotify files restored'
    }
    $ours = Test-Path -LiteralPath $OursMarker
    if ($ours) {
      Remove-Item -LiteralPath $SpicetifyHome -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -LiteralPath $ConfigDir -Recurse -Force -ErrorAction SilentlyContinue
      Info 'Spicetify removed'
    } elseif ($hasSpicetify) {
      # Spicetify was here before us: remove only what this installer added.
      Remove-Item -LiteralPath (Join-Path $ConfigDir "Extensions\$Extension") -Force -ErrorAction SilentlyContinue
      Remove-Item -LiteralPath (Join-Path $ConfigDir "Extensions\$CoreExtension") -Force -ErrorAction SilentlyContinue
      Remove-Item -LiteralPath (Join-Path $ConfigDir "CustomApps\$AgentApp") -Recurse -Force -ErrorAction SilentlyContinue
      Remove-Item -LiteralPath (Join-Path $ConfigDir "Themes\$Theme") -Recurse -Force -ErrorAction SilentlyContinue
      [void](Invoke-Spicetify config extensions "$Extension-" extensions "$CoreExtension-" custom_apps "$AgentApp-")
      # Their own theme back, as it was before us (or none).
      $before = @('', '', '0', '0')
      if (Test-Path -LiteralPath $ThemeBeforeFile) {
        $saved = @(Get-Content -LiteralPath $ThemeBeforeFile)
        for ($i = 0; $i -lt [Math]::Min(4, $saved.Count); $i++) { $before[$i] = "$($saved[$i])" }
      }
      if (-not $before[2]) { $before[2] = '0' }
      if (-not $before[3]) { $before[3] = '0' }
      # Written straight into the config: Windows PowerShell drops empty arguments to
      # programs, and "no theme" is an empty value.
      $ini = Join-Path $ConfigDir 'config-xpui.ini'
      if (Test-Path -LiteralPath $ini) {
        $values = @{ current_theme = $before[0]; color_scheme = $before[1]; inject_css = $before[2]; replace_colors = $before[3] }
        $text = foreach ($line in Get-Content -LiteralPath $ini) {
          if ($line -match '^(current_theme|color_scheme|inject_css|replace_colors)(\s*=)') { "$($Matches[1])$($Matches[2]) $($values[$Matches[1]])".TrimEnd() } else { $line }
        }
        [IO.File]::WriteAllText($ini, (($text -join "`r`n") + "`r`n"), $Utf8)
      }
      [void](Invoke-Spicetify backup apply)
      Info 'our extension and app removed; your own Spicetify setup was kept'
    }
    Remove-Item -LiteralPath (Split-Path $OptionsFile -Parent) -Recurse -Force -ErrorAction SilentlyContinue
    if ($ours -or -not $hasSpicetify) {
      Unblock-Updates
      Say (T finished_un)
    } else {
      Say 'Done. Our parts are removed; Spicetify itself and the update block were left as they are.'
    }
    Info 'Note: settings saved inside Spotify (including an API key you entered) are not removed.'
    Info 'To clear them: AI Playlists > Settings before uninstalling, or delete the Spotify local data.'
  }

  # ---- main ----------------------------------------------------------------
  New-Item -ItemType Directory -Path $Work -Force | Out-Null
  try {
    Test-System
    if ($Uninstall) {
      Invoke-Uninstall
      return
    }

    $versionsFile = Join-Path $Work 'versions'
    Get-RepoFile 'versions' $versionsFile
    $V = @{}
    foreach ($line in Get-Content -LiteralPath $versionsFile) {
      if ($line -match '^([A-Z0-9_]+)=(.+)$') { $V[$Matches[1]] = $Matches[2].Trim() }
    }
    foreach ($key in 'SPOTIFY_MAX', 'SPICETIFY_CLI', 'ADBLOCKIFY_COMMIT', 'ADBLOCKIFY_SHA256') {
      if (-not $V[$key]) { throw "the versions file has no $key. Download the repository again." }
    }

    $options = Read-Options
    if ($Adblock) { $options.ADBLOCK = $Adblock }
    if ($BlockReports) { $options.BLOCK_REPORTS = $BlockReports }

    Test-Spotify
    Save-Options $options
    Stop-Spotify
    Block-Updates
    Install-Spicetify
    Install-Adblockify
    Install-Agent
    Install-Looks
    Set-Configuration $options
    Invoke-Apply $options
    Say (T finished)
    if (-not $NoLaunch) {
      Info 'starting Spotify'
      Start-Process -FilePath $SpotifyExe
    }
  } finally {
    Remove-Item -LiteralPath $Work -Recurse -Force -ErrorAction SilentlyContinue
  }
}

$spotifyAiFailed = $false
try {
  Install-SpotifyAi -Uninstall ([bool]$Uninstall) -Adblock $Adblock -BlockReports $BlockReports `
    -Force ([bool]$Force) -NoLaunch ([bool]$NoLaunch) -Here "$PSScriptRoot" -CleanSpotify $CleanSpotify
} catch {
  Write-Host ''
  Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
  $spotifyAiFailed = $true
}
# Only when run as a file: under "irm | iex" an exit would close the user's window.
if ($PSCommandPath) {
  if ($spotifyAiFailed) { exit 1 } else { exit 0 }
}
