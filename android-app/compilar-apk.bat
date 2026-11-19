@echo off
rem Vuelve a generar CREDIBARRIO.apk (APK de prueba) con la version actual de ..\sitio-web
rem Doble clic para usarlo. No modifica nada de sitio-web: solo lo copia a www.
set "JAVA_HOME=C:\Android\jdk\jdk-21.0.13+9"
set "ANDROID_HOME=C:\Android\Sdk"
set "PATH=%JAVA_HOME%\bin;%PATH%"
set "JAVA_TOOL_OPTIONS=-Djdk.net.unixdomain.tmpdir=C:\Android\tmp -Djava.io.tmpdir=C:\Android\tmp"
cd /d "%~dp0"
rem Copia del sitio (sin las cosas propias de Netlify ni el service worker, que dentro de la app dejaria versiones viejas guardadas)
robocopy "..\sitio-web" "www" /MIR /XD netlify /XF netlify.toml _headers sw.js sin-conexion.html icono.png /NFL /NDL /NJH /NJS
call npx cap sync android
rem OneDrive marca los archivos de un modo que Gradle no puede leer, asi que se compila en una copia fuera de OneDrive
set "OBRA=C:\Android\credibarrio-build"
robocopy "%~dp0." "%OBRA%" /MIR /XD build .gradle /XF CREDIBARRIO.apk /NFL /NDL /NJH /NJS
call "%OBRA%\android\gradlew.bat" -p "%OBRA%\android" assembleDebug --console=plain -q
if errorlevel 1 (
  echo ERROR: la compilacion fallo. El APK anterior no se cambio.
  if not "%1"=="nopause" pause
  exit /b 1
)
copy /Y "%OBRA%\android\app\build\outputs\apk\debug\app-debug.apk" "%~dp0CREDIBARRIO.apk"
echo Listo: CREDIBARRIO.apk
if not "%1"=="nopause" pause
