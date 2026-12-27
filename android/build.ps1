# Packs build/web-mobile into an Android app with the SDK tools only (no Gradle).
#   $env:KEYSTORE = 'path\key.jks'; $env:KEYSTORE_PASS_FILE = 'path\password.txt'
#   .\android\build.ps1          -> build\android\PopPop-<version>.apk
#   .\android\build.ps1 -Debug   -> build\android\PopPop-debug.apk (page can be inspected, do not ship)
param([switch]$Debug)
$ErrorActionPreference = 'Stop'
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { "$env:LOCALAPPDATA\Android\Sdk" }
$bt = "$sdk\build-tools\36.0.0"; $jar = "$sdk\platforms\android-36\android.jar"
if (-not $env:JAVA_HOME) { $env:JAVA_HOME = 'C:\Program Files\Java\jdk-17' }
$jdk = "$env:JAVA_HOME\bin"
$root = Split-Path $PSScriptRoot; $web = "$root\build\web-mobile"; $out = "$root\build\android"; $tmp = "$out\tmp"
function Check { if ($LASTEXITCODE) { throw "Command failed (exit $LASTEXITCODE)" } }

if (-not $env:KEYSTORE -or -not $env:KEYSTORE_PASS_FILE) { throw 'Set KEYSTORE and KEYSTORE_PASS_FILE first' }
if (-not (Test-Path "$web\404.html")) { throw 'Run "sh tools/build.sh" first' }
$version = [regex]::Match((Get-Content "$PSScriptRoot\AndroidManifest.xml" -Raw), 'versionName="([^"]+)"').Groups[1].Value
if ($version -ne (Get-Content "$root\package.json" -Raw | ConvertFrom-Json).version) { throw "package.json has another version than AndroidManifest.xml ($version)" }

if (Test-Path $tmp) { Remove-Item $tmp -Recurse -Force }
New-Item -ItemType Directory -Force "$tmp\classes", "$tmp\dex", "$tmp\assets" | Out-Null
Copy-Item $web "$tmp\assets\web" -Recurse
Remove-Item "$tmp\assets\web\404.html", "$tmp\assets\web\.nojekyll", "$tmp\assets\web\cover.png" -Force

& "$jdk\javac.exe" -encoding utf8 --release 11 -Xlint:-deprecation -classpath $jar -d "$tmp\classes" (Get-ChildItem "$PSScriptRoot\src" -Recurse -Filter *.java).FullName; Check
& "$bt\d8.bat" --release --min-api 26 --lib $jar --output "$tmp\dex" (Get-ChildItem "$tmp\classes" -Recurse -Filter *.class).FullName; Check
& "$bt\aapt2.exe" compile --dir "$PSScriptRoot\res" -o "$tmp\res.zip"; Check
$extra = @(); if ($Debug) { $extra = @('--debug-mode') }
& "$bt\aapt2.exe" link -I $jar --manifest "$PSScriptRoot\AndroidManifest.xml" -o "$tmp\unsigned.apk" $extra "$tmp\res.zip"; Check
# "aapt2 link -A" writes backslashes into file names on Windows and Android cannot open those files, so jar adds them.
& "$jdk\jar.exe" uf "$tmp\unsigned.apk" -C "$tmp\dex" classes.dex -C "$tmp" assets; Check
& "$bt\zipalign.exe" -f 4 "$tmp\unsigned.apk" "$tmp\aligned.apk"; Check
$apk = if ($Debug) { "$out\PopPop-debug.apk" } else { "$out\PopPop-$version.apk" }
& "$bt\apksigner.bat" sign --ks $env:KEYSTORE --ks-pass "file:$env:KEYSTORE_PASS_FILE" --v4-signing-enabled false --out $apk "$tmp\aligned.apk"; Check
& "$bt\apksigner.bat" verify $apk; Check
Write-Host "Done: $apk"
