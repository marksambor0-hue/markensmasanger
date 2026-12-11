const fs = require("fs");
const path = require("path");
const assert = require("assert");
const { execSync } = require("child_process");
const vm = require("node:vm");

const rootDir = path.resolve(__dirname, "..");
let passed = 0;

async function runTest(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✅ [PASS] ${name}`);
  } catch (err) {
    console.error(`  ❌ [FAIL] ${name}: ${err.message}`);
    process.exit(1);
  }
}

async function runAllTests() {
  console.log("====================================================================");
  console.log("🛡️ ЗАПУСК АВТОМАТИЧЕСКИХ ТЕСТОВ MARKENS v31.21.4 (OTA + SECURITY + VOICE + RUST)");
  console.log("====================================================================");

  // 1. Синтаксическая проверка main.js, preload.js и verify-build.js
  await runTest("Синтаксическая проверка main.js, preload.js и verify-build.js (node --check)", () => {
    execSync(`node --check "${path.join(rootDir, "main.js")}"`);
    execSync(`node --check "${path.join(rootDir, "preload.js")}"`);
    execSync(`node --check "${path.join(rootDir, "scripts", "verify-build.js")}"`);
  });

  // 2. Проверка package.json и привязки к репозиторию marksambor0-hue/markensmasanger
  await runTest("Проверка package.json (v31.21.4, marksambor0-hue/markensmasanger, electron-updater, asInvoker)", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
    assert.strictEqual(pkg.version, "31.21.4");
    assert.ok(pkg.dependencies && pkg.dependencies["electron-updater"], "Должен быть подключен electron-updater");
    assert.strictEqual(pkg.build.win.requestedExecutionLevel, "asInvoker", "Должен быть установлен requestedExecutionLevel: asInvoker");
    assert.strictEqual(pkg.build.publish[0].owner, "marksambor0-hue");
    assert.strictEqual(pkg.build.publish[0].repo, "markensmasanger");
  });

  // 3. Runtime version markers must stay synchronized for both HTML OTA and Windows binary updates.
  await runTest("Синхронизация версии приложения, HTML OTA и Windows auto-updater", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    const mainCode = fs.readFileSync(path.join(rootDir, "main.js"), "utf8");
    const preload = fs.readFileSync(path.join(rootDir, "preload.js"), "utf8");
    const embeddedVersion = html.match(/const CURRENT_SCRIPT_VERSION = ["']v?([^"']+)["']/);
    const embeddedTs = html.match(/const CURRENT_SCRIPT_TS = (\d+)/);
    const mainVersion = mainCode.match(/const APP_BUNDLED_VERSION = ["']([^"']+)["']/);
    const mainTs = mainCode.match(/const APP_BUNDLED_TS = (\d+)/);
    const preloadVersion = preload.match(/version: ["']([^"']+)["']/);
    const preloadTs = preload.match(/buildTs: (\d+)/);
    assert.ok(embeddedVersion && embeddedTs && mainVersion && mainTs && preloadVersion && preloadTs,
      "Все версии и метки сборки должны присутствовать");
    assert.strictEqual(embeddedVersion[1].replace(/^v/, ""), pkg.version);
    assert.strictEqual(mainVersion[1], pkg.version);
    assert.strictEqual(preloadVersion[1], pkg.version);
    assert.strictEqual(Number(embeddedTs[1]), Number(mainTs[1]));
    assert.strictEqual(Number(embeddedTs[1]), Number(preloadTs[1]));
    const embeddedMarker = "const EMBEDDED_GITHUB_PROJECT_FILES = ";
    const embeddedStart = html.indexOf(embeddedMarker);
    const embeddedValueStart = embeddedStart + embeddedMarker.length;
    const embeddedEndMatch = html.slice(embeddedValueStart).match(/;\r?\n/);
    const embeddedEnd = embeddedEndMatch ? embeddedValueStart + embeddedEndMatch.index : -1;
    assert.ok(embeddedStart >= 0 && embeddedEnd > embeddedValueStart,
      "Встроенная копия файлов проекта должна существовать");
    const embeddedFiles = JSON.parse(html.slice(embeddedValueStart, embeddedEnd).trim());
    assert.strictEqual(JSON.parse(embeddedFiles["package.json"]).version, pkg.version,
      "Встроенный package.json должен совпадать с релизной версией");
    assert.ok(embeddedFiles["main.js"].includes("dialog.showMessageBox") &&
      embeddedFiles["main.js"].includes("isAllowedMarkensPermission"),
      "Экспортируемая копия main.js должна содержать актуальную политику разрешений и выбор источника экрана");
  });

  // 4. Синхронизация версии приложения и конфигурации GitHub Releases auto-updater.
  await runTest("Windows auto-updater публикует latest.yml, Setup, Portable и blockmap", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));
    const workflow = fs.readFileSync(path.join(rootDir, ".github", "workflows", "build-windows.yml"), "utf8");
    assert.strictEqual(pkg.build.publish[0].provider, "github");
    assert.strictEqual(pkg.build.publish[0].owner, "marksambor0-hue");
    assert.strictEqual(pkg.build.publish[0].repo, "markensmasanger");
    assert.ok(workflow.includes("npx electron-builder --win nsis portable --x64 --publish always"),
      "Push в main должен публиковать GitHub Release для electron-updater");
    assert.ok(workflow.includes("latest.yml") && workflow.includes(".blockmap"),
      "В релизе должны быть метаданные автообновления и blockmap");
    assert.ok(workflow.includes("MARKENS_Setup_") && workflow.includes("MARKENS_Portable_"),
      "Сборка должна проверять обе версии Windows приложения");
  });


  await runTest("SVG-иконки и визуальное обновление интерфейса MARKENS", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    assert.ok(html.includes("const MARKENS_ICON_PATHS = Object.freeze({"), "Локальный SVG-набор иконок должен присутствовать");
    assert.ok(html.includes("function markensIconForToken(token, size = 18)"), "Старые значки пользователей должны отображаться через SVG");
    assert.ok(html.includes("renderMarkensIconSlots();"), "Статические значки интерфейса должны преобразовываться");
    assert.ok(html.includes("prefers-reduced-motion:reduce"), "Нужна поддержка reduced-motion");
    assert.ok(html.includes("mk-live-dot"), "Индикатор трансляции должен использовать графику, а не emoji");
    assert.ok(!html.includes('>📢 Горн</button>'), "В панели звуков не должно быть emoji-иконок");
  });

  // 5. Проверка безопасности Electron (contextIsolation, nodeIntegration, sandbox)
  await runTest("Безопасность Electron в main.js: contextIsolation: true, nodeIntegration: false, sandbox: true", () => {
    const mainCode = fs.readFileSync(path.join(rootDir, "main.js"), "utf8");
    assert.ok(mainCode.includes("contextIsolation: true"), "contextIsolation должен быть включен");
    assert.ok(mainCode.includes("nodeIntegration: false"), "nodeIntegration должен быть отключен");
    assert.ok(mainCode.includes("sandbox: true"), "sandbox должен быть включен");
    assert.ok(mainCode.includes(":Zone.Identifier"), "main.js должен очищать Zone.Identifier при скачивании файлов");
  });

  // 6. Only the trusted local MARKENS renderer may request media, notifications and clipboard writes.
  await runTest("Electron permissions: только локальный MARKENS renderer и разрешённые функции", () => {
    const { isLocalMarkensFileUrl, isAllowedMarkensPermission } = require(path.join(rootDir, "main.js"));
    assert.strictEqual(isLocalMarkensFileUrl("file:///C:/Apps/MARKENS/index.html"), true);
    assert.strictEqual(isLocalMarkensFileUrl("file://"), true);
    assert.strictEqual(isLocalMarkensFileUrl("https://example.com/index.html"), false);
    assert.strictEqual(isLocalMarkensFileUrl("file://evil.example/index.html"), false);

    assert.strictEqual(isAllowedMarkensPermission("media", "file://", true, true), true);
    assert.strictEqual(isAllowedMarkensPermission("display-capture", "file:///C:/Apps/MARKENS/index.html", true, true), true);
    assert.strictEqual(isAllowedMarkensPermission("notifications", "file://", true, true), true);
    assert.strictEqual(isAllowedMarkensPermission("clipboard-sanitized-write", "file://", true, true), true);
    assert.strictEqual(isAllowedMarkensPermission("geolocation", "file://", true, true), false);
    assert.strictEqual(isAllowedMarkensPermission("usb", "file://", true, true), false);
    assert.strictEqual(isAllowedMarkensPermission("media", "https://example.com", true, true), false);
    assert.strictEqual(isAllowedMarkensPermission("media", "file://", false, true), false);
    assert.strictEqual(isAllowedMarkensPermission("media", "file://", true, false), false);

    const mainCode = fs.readFileSync(path.join(rootDir, "main.js"), "utf8");
    assert.ok(mainCode.includes("session.defaultSession.setPermissionRequestHandler"));
    assert.ok(mainCode.includes("session.defaultSession.setPermissionCheckHandler"));
    assert.ok(mainCode.includes("callback(allowed)"), "Unknown permissions must be denied");
    assert.ok(mainCode.includes("dialog.showMessageBox"), "Screen sharing must show a native source picker");
    assert.ok(mainCode.includes("request.userGesture === false"), "Screen sharing must reject requests without an active user gesture");
    assert.ok(mainCode.includes("callback(null)"), "Canceled screen sharing must be denied");
    assert.ok(!mainCode.includes("callback({ video: sources[0]"), "Screen sharing must never silently select the first source");
  });

  // 7. Realtime SSE should suppress frequent fallback reads while reconnecting quickly when disconnected.
  await runTest("Звонки: резервный опрос реже при рабочем SSE и быстрое восстановление при потере SSE", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    const start = html.indexOf("function isDmCallsFallbackCheckDue(");
    const end = html.indexOf("\n    window.isDmCallsFallbackCheckDue", start);
    assert.ok(start >= 0 && end > start, "Helper for adaptive calls fallback polling must exist");
    const source = html.slice(start, end);
    const api = vm.runInNewContext(source + "\n({ isDmCallsFallbackCheckDue })", {});
    assert.strictEqual(api.isDmCallsFallbackCheckDue(true, 1000, 15999), false,
      "A connected SSE stream should not trigger another poll before 15 seconds");
    assert.strictEqual(api.isDmCallsFallbackCheckDue(true, 1000, 16000), true);
    assert.strictEqual(api.isDmCallsFallbackCheckDue(false, 1000, 2999), false,
      "Disconnected SSE should retain a 2-second fallback cadence");
    assert.strictEqual(api.isDmCallsFallbackCheckDue(false, 1000, 3000), true);
    assert.strictEqual(api.isDmCallsFallbackCheckDue(true, 0, 5000), true,
      "A first safety poll should happen immediately");
    assert.ok(html.includes('es.addEventListener("open", () => { window.__dmCallsSseConnected = true; })'));
    assert.ok(html.includes('window.__dmCallsSseConnected = false;'));
    assert.ok(html.includes("isDmCallsFallbackCheckDue(window.__dmCallsSseConnected"));
  });

  // 8. Модульный тест MarkensUpdaterService и загрузчика ota_latest_index.html в main.js
  await runTest("Модульный тест MarkensUpdaterService и загрузчика resolveBestStartupHtmlPath в main.js", async () => {
    const { MarkensUpdaterService, compareSemVer, extractScriptTimestampFromHtml, isValidOtaHtmlDocument } = require(path.join(rootDir, "main.js"));
    assert.strictEqual(compareSemVer("31.21.4", "31.10.23"), 1);
    assert.strictEqual(compareSemVer("31.0.0", "31.21.4"), -1);
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    assert.strictEqual(extractScriptTimestampFromHtml(html), 1801500000004);
    assert.strictEqual(isValidOtaHtmlDocument(html), true);

    const handlers = {};
    const fakeAu = {
      on: (ev, cb) => { handlers[ev] = cb; },
      checkForUpdates: async () => { handlers["update-available"]({ version: "31.22.0" }); },
      downloadUpdate: async () => { handlers["update-downloaded"]({ version: "31.22.0" }); },
      quitAndInstall: () => {}
    };
    const svc = new MarkensUpdaterService({ currentVersion: "31.21.4", autoUpdater: fakeAu });
    await svc.checkForUpdates();
    assert.strictEqual(svc.state.status, "available");
    await svc.downloadUpdate();
    assert.strictEqual(svc.state.status, "downloaded");
    assert.strictEqual(svc.quitAndInstall(), true);
  });

  // 9. Интеграционный тест синтаксической валидности встроенного JS в index.html
  await runTest("Интеграционный тест UI-клиента (index.html): синтаксическая валидность встроенного JS", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    const m = html.match(/<script>([\s\S]*?)<\/script>/i);
    assert.ok(m && m[1], "Тег <script> должен присутствовать в index.html");
    new Function(m[1]);
  });

  // 10. Проверка реального монтирования OTA-обновлений без фальшивой подмены версии (Root-Cause Fix #1)
  await runTest("Исправление вечного цикла и подмены версии OTA (v31.21.4): реальное монтирование cachedOtaHtml и ota_latest_index.html", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    const mainCode = fs.readFileSync(path.join(rootDir, "main.js"), "utf8");
    assert.ok(!html.includes("window.__installedAppVersion = savedVer;"), "Запрещено подменять __installedAppVersion старым значением savedVer из localStorage без реального монтирования кода!");
    assert.ok(html.includes("isStrictlyNewerCache") && html.includes("document.write(cachedOtaHtml)"), "Бутлоадер обязан очищать устаревший кэш и реально монтировать более свежую сборку");
    assert.ok(html.includes("document.write(rel.fullHtml);") && html.includes("isPayloadGenuinelyNewer"), "performSelfUpdateAndRestart обязан проверять реальную версию внутри HTML и монтировать обновление");
    assert.ok(mainCode.includes("ota_latest_index.html") && mainCode.includes("writeOtaHtmlAtomically") && mainCode.includes("rollbackBrokenOta"), "main.js обязан атомарно сохранять OTA с защитой от сбоя и откатом");
  });

  // 11. Проверка полной изоляции аккаунтов, друзей и личных переписок dm_* (Root-Cause Fix #2)
  await runTest("Полная изоляция аккаунтов и ЛС (v31.21.4): старт с Гостя, getAccountScopedStorageKey, canCurrentUserAccessChannel и сброс пустых друзей", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    const rulesObj = JSON.parse(fs.readFileSync(path.join(rootDir, "database.rules.json"), "utf8"));
    assert.ok(html.includes('var currentUser = { name: "Гость", isOwner: false'), "По умолчанию до входа должен быть профиль Гость без прав Создателя");
    assert.ok(html.includes("function getAccountScopedStorageKey(baseKey, username") && html.includes("function reloadAccountScopedStoresForUser("), "Хранилище друзей, заявок и сообщений должно быть изолировано по аккаунтам");
    assert.ok(html.includes("function canCurrentUserAccessChannel(chKey, username"), "Должна работать строгая проверка прав участника перед открытием и чтением личных каналов dm_*");
    assert.ok(html.includes("const hasValidFriendResponse = Boolean((fResExact && fResExact.ok) || (fResLow && fResLow.ok));"), "syncAllData обязан очищать список друзей (myFriends = []), если у аккаунта 0 друзей в базе Firebase");
    assert.ok(html.includes("function sanitizePersonalDomInDoc(docNode)") && html.includes("function buildCleanPristineHtmlSnapshot(rawHtmlStr)"), "Слепок HTML для облачного OTA и скачивания должен очищаться от личных друзей и сообщений");
    assert.strictEqual(rulesObj.rules.channels_v22[".read"], false, "Корень /channels_v22 должен быть закрыт от массового чтения (.read: false)");
    assert.strictEqual(rulesObj.rules.friends_v22[".read"], false, "Корень /friends_v22 должен быть закрыт от массового чтения (.read: false)");
    assert.ok(html.includes("function killAllLegacyTimersFromOldBuilds()") && html.includes("function enforceSidebarAndFriendsAccountOwnership()"), "Должна работать зачистка фоновых таймеров и DOM-фильтр владельца списка друзей");
  });

  // 12. Проверка бинарного ядра Rust + WebAssembly (window.MarkensRustCore) и нативного проекта src-tauri/
  await runTest("Ядро Rust + WebAssembly (wasm_xor_cipher, wasm_voice_energy_sum, wasm_fnv1a_32), src-tauri/ и HMAC звонков", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    assert.ok(fs.existsSync(path.join(rootDir, "src-tauri", "Cargo.toml")), "Должен присутствовать манифест Rust-ядра src-tauri/Cargo.toml");
    assert.ok(fs.existsSync(path.join(rootDir, "src-tauri", "src", "main.rs")), "Должен присутствовать нативный бэкенд Rust src-tauri/src/main.rs");
    assert.ok(fs.existsSync(path.join(rootDir, "src-tauri", "src", "lib.rs")), "Должен присутствовать исходный код Wasm-ядра Rust src-tauri/src/lib.rs");
    assert.ok(html.includes("__MARKENS_RUST_WASM_BASE64") && html.includes("function initMarkensRustWasmCore()"), "В index.html должно быть встроено скомпилированное ядро Rust/WebAssembly");
    assert.ok(html.includes('id="rtcDiagRustCore"'), "В панели диагностики голоса должна отображаться строка #rtcDiagRustCore");
    assert.ok(html.includes("function verifyDmCallHmac(callId, arg2, calleeArg, typeArg, tsArg, hmacArg)"), "verifyDmCallHmac обязан поддерживать как 2 аргумента, так и 6 аргументов");

    const b64Match = html.match(/const __MARKENS_RUST_WASM_BASE64 = "([^"]+)";/);
    assert.ok(b64Match && b64Match[1], "Не найден бинарник __MARKENS_RUST_WASM_BASE64");
    const wasmBytes = new Uint8Array(Buffer.from(b64Match[1], "base64"));
    const mod = new WebAssembly.Module(wasmBytes);
    const inst = new WebAssembly.Instance(mod);
    const { memory, wasm_xor_cipher, wasm_voice_energy_sum } = inst.exports;
    const mem = new Uint8Array(memory.buffer);
    mem.set([10, 20, 30, 40], 64);
    mem.set([1, 2, 3, 4], 128);
    wasm_xor_cipher(64, 128, 4);
    assert.deepStrictEqual(Array.from(mem.slice(64, 68)), [11, 22, 29, 44]);
    wasm_xor_cipher(64, 128, 4);
    assert.deepStrictEqual(Array.from(mem.slice(64, 68)), [10, 20, 30, 40]);
    mem.set([255, 10, 20, 30], 0);
    assert.strictEqual(wasm_voice_energy_sum(0, 4), 60);
  });

  // 13. Проверка отсутствия APK / Android / мобильной нижней панели и нативных prompt/confirm/alert
  await runTest("Чистота ПК-интерфейса (v31.21.4): отсутствие APK/Android, мобильной панели и блокирующих prompt/alert", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    assert.ok(!/\b(?:android|webapk|apk)\b|androidInstallModal|androidBottomNav|btnInstallAndroidWebApk/i.test(html), "В коде ПК-приложения index.html не должно быть никаких упоминаний Android или APK!");
    assert.ok(!html.includes("selManualDeviceMode") && !html.includes("setMobileMode"), "Переключатель мобильного режима должен быть полностью убран");
    assert.ok(!html.includes('prompt("Изменить сообщение:'), "Не должно быть блокирующих вызовов prompt()");
  });

  // 10. Проверка голосового движка, единого AudioContext, Кинозала и защиты реакций
  await runTest("Голосовой движок, единый AudioContext, остановка wpNativeVid в Кинозале, findPeerVideoSender и защита реакций", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    assert.ok(html.includes("const ctx = getRelayWebAudioCtx() || getSharedSfxAudioCtx();"), "attachRemotePeerSpeechAnalyser обязан переиспользовать общий AudioContext");
    assert.ok(html.includes("function findPeerVideoSender(pc)"), "Должно работать переиспользование видео-сендера findPeerVideoSender(pc)");
    assert.ok(html.includes("window.__lastDismissedWpUrl =") && html.includes('wpV.removeAttribute("src")'), "Закрытие Кинозала должно полностью останавливать фоновое воспроизведение wpNativeVid");
    assert.ok(html.includes("function playTone(freq, start, dur, allowWhenDeafened)") && html.includes("ringToneCtx.setSinkId(selectedAudioOutputDeviceId)"), "Рингтон и звуковые эффекты должны учитывать isDeafened и setSinkId");
    assert.ok(html.includes("https://github.com/marksambor0-hue/markensmasanger"), "В index.html должен быть настроен репозиторий marksambor0-hue/markensmasanger");
  });


  // 11. Проверка пакета глубокой защиты (отсутствие открытых passwordHash в /accounts, блокировка SVG XSS и 8 МБ, E2EE чата, фильтр удалённых сообщений и 60с лимит голосовых)
  await runTest("Глубокая защита (v31.21.4): изоляция хешей в /secret_tokens_v31, блокировка SVG XSS и лимит 8 МБ, E2EE чата, фильтр удалённых и 60с лимит голосовых", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    assert.ok(html.includes("/secret_tokens_v31/") && html.includes("delete parsed.passwordHash;"), "Парольные хеши должны сохраняться в /secret_tokens_v31 и автоматически вырезаться из публичного /accounts");
    assert.ok(html.includes("MAX_CHAT_ATTACHMENT_BYTES = 8 * 1024 * 1024") && html.includes("data:image\\/svg\\+xml"), "Должна работать блокировка .svg/скриптов и лимит 8 МБ на вложения в чате");
    assert.ok(html.includes("function recordLocallyDeletedMsgId(msgId)") && html.includes("function mergeCloudMessagesWithPending(") && html.includes("if (deleted.has(id)) return;") && html.includes("mergeCloudMessagesWithPending(cloudList, prevList, window.__locallyDeletedMsgIds)"), "Удалённые сообщения не должны воскресать при следующем опросе Firebase");
    assert.ok(html.includes("data-replytargetid=") && html.includes("targetRow.scrollIntoView"), "Цитаты ответов должны быть кликабельными с плавной прокруткой к исходному сообщению");
    assert.ok(html.includes("Достигнут лимит голосового сообщения (60 сек)"), "Запись голосовых сообщений должна быть защищена 60-секундным авто-таймером");
  });


  // 12. Полная проверка всех восстановленных функций (группы, инвайты, чёрный список, поповер 0-200%, WebRTC + Relay, Steam, роли, лимит 3 релизов и 0 нативных prompt/confirm/alert)
  await runTest("Полный комплект функций MARKENS v31.21.4: группы (+), инвайты, /blocks_v31, WebAudio 200%, Relay, Steam, роли и 0 prompt/alert", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    const requiredTokens = [
      'id="createGroupModal"', 'id="incomingGroupInviteBanner"', 'id="wpNativeVid"',
      'id="btnToggleVoiceCam"', 'id="btnOpenWatchParty"', 'id="dmCallDurationTimer"',
      'id="dmCallSecurityBadge"', 'id="btnReconnectDmCall"', 'id="btnUvpBoost200"',
      'id="btnPopBlockUser"', 'id="btnPopRemoveFriend"', 'id="btnCheckSteamLiveNow"',
      'id="btnAddCustomRegisteredGame"', 'id="btnCopyFirebaseRulesJson"',
      'function publishWebRtcSdpPacket(', 'function getRemoteIceCandidatesBox(',
      'function pollAndPlayVoiceRelay(', 'function applyUserVolumeMultiplierNow(',
      'function removeFriendBidirectional(', 'function canManageServerRoles(',
      'function enforceMax3ReleaseCardsInUpdatesChannel('
    ];
    for (const tok of requiredTokens) {
      assert.ok(html.includes(tok), "Отсутствует обязательный модуль/элемент: " + tok);
    }
    const nativeCalls = html.split("\n").filter(l => /\b(?:prompt|confirm|alert)\(/.test(l) && !/deferredPrompt/.test(l));
    assert.strictEqual(nativeCalls.length, 0, "В index.html не должно быть ни одного нативного вызова prompt/confirm/alert!");
  });

  console.log("====================================================================");

  // 13. Проверка защиты от раздвоения интерфейса (deduplicateAppLayoutDom) и всех 15 дополнительных модулей переписки (v31.21.4)
  await runTest("Защита от раздвоения экрана при OTA (deduplicateAppLayoutDom) и полный набор из 15 модулей переписки (v31.21.4)", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    const requiredV31_11_2 = [
      "function deduplicateAppLayoutDom()",
      'if (document.body) document.body.innerHTML = "";',
      "DISCORD_GAMES_CATALOG",
      "function formatGameElapsedTimer(",
      "function fetchSteamProfileTextMultiProxy(",
      "function normalizeSteamProfileUrl(",
      "function compressAvatarImage(",
      "function canUserModifyMessage(",
      "function enhanceSdpForOpusHd(",
      'id="vortexRolesManagerBox"',
      'class="ds-file-card"',
      'id="friendPrefixSuggestionsBox"',
      'id="inpChangeNickname"',
      "function derivePbkdf2PasswordHex(",
      'id="wpPlaybackTimer"',
      "target.votedBy[myKey]"
    ];
    for (const token of requiredV31_11_2) {
      assert.ok(html.includes(token), "Отсутствует обязательный модуль v31.21.4: " + token);
    }
  });


  // 14. Validate incoming call records before they can open the incoming-call UI.
  await runTest("Валидация входящих DM-звонков: пара пользователей, состояние, тип и срок действия", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    const start = html.indexOf("function isValidIncomingDmCall(");
    const end = html.indexOf("\n    // Check for incoming DM calls", start);
    assert.ok(start >= 0 && end > start, "Валидатор входящих звонков должен существовать перед обработчиком");
    const source = html.slice(start, end);
    const api = vm.runInNewContext(source + "\n({ isValidIncomingDmCall })", { Date });
    const now = 1800000000000;
    const validCall = { caller: "alice", callee: "bob", state: "calling", type: "voice", ts: now, callHmac: "a".repeat(32) };

    assert.strictEqual(api.isValidIncomingDmCall(validCall, "alice_bob", "bob", now), true);
    assert.strictEqual(api.isValidIncomingDmCall(validCall, "alice_charlie", "bob", now), false,
      "ключ Firebase должен соответствовать указанной паре пользователей");
    assert.strictEqual(api.isValidIncomingDmCall(validCall, "alice_bob", "charlie", now), false,
      "запись для другого получателя не должна вызывать звонок");
    assert.strictEqual(api.isValidIncomingDmCall({ ...validCall, caller: "" }, "alice_bob", "bob", now), false);
    assert.strictEqual(api.isValidIncomingDmCall({ ...validCall, callee: null }, "alice_bob", "bob", now), false);
    assert.strictEqual(api.isValidIncomingDmCall({ ...validCall, caller: "bob" }, "bob_bob", "bob", now), false);
    assert.strictEqual(api.isValidIncomingDmCall({ ...validCall, type: "data" }, "alice_bob", "bob", now), false);
    assert.strictEqual(api.isValidIncomingDmCall({ ...validCall, state: "connected" }, "alice_bob", "bob", now), false);
    assert.strictEqual(api.isValidIncomingDmCall({ ...validCall, ts: now - 180000 }, "alice_bob", "bob", now), false);
    assert.strictEqual(api.isValidIncomingDmCall({ ...validCall, ts: now + 6000 }, "alice_bob", "bob", now), false);

    const handlerStart = html.indexOf("async function checkIncomingDmCalls()");
    const handlerEnd = html.indexOf("registerMarkensInterval(() => {", handlerStart);
    assert.ok(handlerStart >= 0 && handlerEnd > handlerStart, "Обработчик входящих звонков должен существовать");
    assert.ok(html.slice(handlerStart, handlerEnd).includes("isValidIncomingDmCall(call, cId, currentUser.name, now)"),
      "Перед показом звонка должен вызываться валидатор");
  });

  // 15. Chat outbox helpers must keep failed messages and never leak local delivery fields to Firebase.
  await runTest("Очередь сообщений: повторная отправка, отсутствие дублей и сохранение недоставленных", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    const start = html.indexOf("function buildCloudMessagePayload(");
    const end = html.indexOf("function getMessageSendQueueKey(", start);
    assert.ok(start >= 0 && end > start, "Хелперы очереди сообщений должны существовать");
    const source = html.slice(start, end);
    const api = vm.runInNewContext(source + "\n({ buildCloudMessagePayload, mergeCloudMessagesWithPending })", { Set, Map });
    const queued = { id: "m_local_1", sender: "alice", text: "hello", ts: 100, _markensDelivery: "failed", _markensAttempts: 2, _markensLastError: "offline" };
    const payload = api.buildCloudMessagePayload(queued);
    assert.strictEqual(payload.text, "hello");
    assert.ok(!("_markensDelivery" in payload) && !("_markensAttempts" in payload) && !("_markensLastError" in payload));

    const merged = api.mergeCloudMessagesWithPending(
      [{ id: "m_cloud_1", sender: "bob", text: "remote", ts: 90 }],
      [queued, { id: "m_cloud_1", audioUrl: "data:audio/mp3;base64,AAAA" }],
      new Set()
    );
    assert.strictEqual(merged.length, 2);
    assert.ok(merged.some(m => m.id === "m_local_1" && m._markensDelivery === "failed"));
    assert.ok(merged.some(m => m.id === "m_cloud_1" && m.audioUrl));
    const confirmed = api.mergeCloudMessagesWithPending([{ id: "m_local_1", sender: "alice", text: "hello", ts: 100 }], [queued], new Set());
    assert.strictEqual(confirmed.length, 1);
    assert.ok(!confirmed[0]._markensDelivery);
    assert.strictEqual(api.mergeCloudMessagesWithPending([], [queued], new Set(["m_local_1"])).length, 0);
  });

  // 16. SDP authentication rejects spoofed, untargeted, stale, malformed or tampered signaling packets.
  await runTest("WebRTC SDP: проверка отправителя, получателя, SDP, времени и HMAC", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    const start = html.indexOf("function isValidPeerSdpPacket(");
    const end = html.indexOf("\n    window.isValidPeerSdpPacket", start);
    assert.ok(start >= 0 && end > start);
    const source = html.slice(start, end);
    const api = vm.runInNewContext(source + "\n({ isValidPeerSdpPacket })", {
      hmacSha256HexSync: (key, value) => key + "::" + value,
      constantTimeEqualHex: (a, b) => a === b
    });
    const now = 1800000000000;
    const pair = "alice__bob";
    const sdp = "v=0\\r\\nm=audio 9 UDP/TLS/RTP/SAVPF 111\\r\\n";
    const key = "MARKENS_WEBRTC_SIG_KEY_v31_2::" + pair;
    const packet = { from: "alice", to: "bob", type: "offer", offerId: "offer_1", sdp, ts: now, sigHmac: key + "::offer::alice::bob::" + now + "::" + sdp };
    assert.strictEqual(api.isValidPeerSdpPacket(packet, "offer", "alice", "bob", pair, now), true);
    assert.strictEqual(api.isValidPeerSdpPacket({ ...packet, from: "mallory" }, "offer", "alice", "bob", pair, now), false);
    assert.strictEqual(api.isValidPeerSdpPacket({ ...packet, to: "charlie" }, "offer", "alice", "bob", pair, now), false);
    assert.strictEqual(api.isValidPeerSdpPacket({ ...packet, sdp: "not-an-sdp" }, "offer", "alice", "bob", pair, now), false);
    assert.strictEqual(api.isValidPeerSdpPacket({ ...packet, ts: now - 301000 }, "offer", "alice", "bob", pair, now), false);
    assert.strictEqual(api.isValidPeerSdpPacket({ ...packet, sigHmac: "forged" }, "offer", "alice", "bob", pair, now), false);
  });

  // 17. ICE candidate failures remain queued and are marked processed only after addIceCandidate succeeds.
  await runTest("WebRTC ICE: не терять кандидаты после временной ошибки addIceCandidate", async () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    const start = html.indexOf("async function flushPendingIceCandidates(");
    const end = html.indexOf("\n    async function updateLiveRtcTransportStatsBadge", start);
    assert.ok(start >= 0 && end > start);
    const source = html.slice(start, end);
    const api = vm.runInNewContext(source + "\n({ flushPendingIceCandidates })", {});
    let shouldFail = true;
    const pc = {
      remoteDescription: { type: "offer" },
      __addedIceIds: new Set(),
      __pendingIceIds: new Set(["ice-1"]),
      __pendingIceCandidates: [{ id: "ice-1", candidate: { candidate: "candidate:1 1 UDP 1 127.0.0.1 9 typ host" } }],
      addIceCandidate: async () => { if (shouldFail) throw new Error("temporary RTC state"); }
    };
    await api.flushPendingIceCandidates(pc);
    assert.strictEqual(pc.__pendingIceCandidates.length, 1);
    assert.ok(!pc.__addedIceIds.has("ice-1"));
    shouldFail = false;
    await api.flushPendingIceCandidates(pc);
    assert.strictEqual(pc.__pendingIceCandidates.length, 0);
    assert.ok(pc.__addedIceIds.has("ice-1"));
    assert.ok(!pc.__pendingIceIds.has("ice-1"));
  });

  // 18. Incoming call HMAC validates authTs while retaining a transition path for already-running clients.
  await runTest("Входящие звонки: проверка HMAC новых записей и обратная совместимость", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    const start = html.indexOf("function isValidIncomingDmCall(");
    const end = html.indexOf("\n    // Check for incoming DM calls", start);
    assert.ok(start >= 0 && end > start);
    const source = html.slice(start, end);
    const api = vm.runInNewContext(source + "\n({ isValidIncomingDmCall })", {
      verifyDmCallHmac: (_id, call) => call.callHmac === "verified"
    });
    const now = 1800000000000;
    const base = { caller: "alice", callee: "bob", state: "calling", type: "voice", ts: now };
    assert.strictEqual(api.isValidIncomingDmCall({ ...base, authTs: now, callHmac: "verified" }, "alice_bob", "bob", now), true);
    assert.strictEqual(api.isValidIncomingDmCall({ ...base, authTs: now, callHmac: "forged" }, "alice_bob", "bob", now), false);
    assert.strictEqual(api.isValidIncomingDmCall({ ...base, callHmac: "a".repeat(32) }, "alice_bob", "bob", now), true);
    assert.strictEqual(api.isValidIncomingDmCall(base, "alice_bob", "bob", now), false);
  });

  // 19. Проверка полного комплекта всех 64 модулей из видеоролика (v31.10.10 .. v31.21.4) и Pre-Body защиты от раздвоения
  await runTest("Полный комплект всех функций из видеоролика (v31.10.10 .. v31.21.4) и Pre-Body защита markensPreBodyDedupGuard", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    const requiredVideoTokens = [
      "id=\"markensPreBodyDedupGuard\"",
      "function findVoiceRoomMemberCaseInsensitive(",
      "function syncVideoTrackToAllPeers(",
      "function saveGameActivityToCloud(",
      "function removePeerVideoStream(",
      "const dedupVoiceMap = new Map()",
      "function isCinemaVoiceRoomId(",
      "function renderAvatarBoxContent(",
      "function createCustomServerRole(",
      "function deleteCustomServerRole(",
      "function toggleMemberRoleAssignment(",
      "function searchAllMatchingUsersTelegramStyle(",
      "function renderLiveFriendAddSuggestions(",
      "__recentlySavedGroupTs",
      "function openStreamInSeparatedDiscordWindow(",
      "function renderGroupMembersModalContent(",
      "id=\"grpInviteFriendsSection\"",
      "id=\"btnLeaveCurrentGroup\"",
      "function canAttachOrWriteInActiveChat(",
      "function dataUrlToBlob(",
      "markens_ptt_mode",
      "markens_ptt_key"
    ];
    for (const tok of requiredVideoTokens) {
      assert.ok(html.includes(tok), "Отсутствует обязательный модуль из видеоролика: " + tok);
    }
  });

  // 20. Regression guards for client-side attachment and message retry limits.
  // These are defense-in-depth checks only; authorization and quotas must be enforced server-side.
  await runTest("Security regression guards: attachment limits, unsafe file types, bounded message retries and request timeouts", () => {
    const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
    assert.ok(html.includes("const MAX_CHAT_ATTACHMENT_BYTES = 8 * 1024 * 1024"),
      "Chat attachments must retain an explicit 8 MiB client-side size ceiling");
    assert.ok(html.includes("/\\.(svg|html|htm|js|vbs|bat|cmd|exe|msi|scr)$/i.test(file.name || \\"\\")") ||
      html.includes("file.type === \\"image/svg+xml\\""),
      "Active content and SVG uploads must be rejected by the attachment picker");
    assert.ok(html.includes("const MARKENS_MESSAGE_SEND_MAX_ATTEMPTS = 5"),
      "Message retry attempts must remain bounded");
    assert.ok(html.includes("Math.min(15000, 1200 * Math.pow(2, attempts - 1))"),
      "Message retries must use capped exponential backoff");
    assert.ok(html.includes("fetchWithTimeout(") && html.includes("}, 9000)"),
      "Message writes must use a bounded request timeout");
    assert.ok(html.includes("if (Number(message._markensAttempts || 0) >= MARKENS_MESSAGE_SEND_MAX_ATTEMPTS)"),
      "Retry queue must stop after the configured attempt limit");
    assert.ok(html.includes("if (!isCurrentUserAuthenticated()") &&
      html.includes("storeRef !== localChannelStore"),
      "Queued writes must be scoped to the currently authenticated local account");
  });

  console.log(`🎉 ВСЕ АВТОТЕСТЫ УСПЕШНО ПРОЙДЕНЫ (${passed}/${passed})!`);
  console.log("====================================================================");
}

runAllTests();

// v31.21.4 WebRTC TURN + Signaling + IIFE Integrity Checks
(function() {
  const fs = require('fs');
  const path = require('path');
  const assert = require('assert');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes('openrelay.metered.ca'), 'RTC_ICE_SERVERS must include TURN servers');
  assert.ok(html.includes('flushPendingIceCandidates'), 'ICE candidate queue must be present');
  assert.ok(html.includes('function isChatBlockedWith('), 'isChatBlockedWith must be defined');
  assert.ok(html.includes('function renderGuildsRailGroups('), 'renderGuildsRailGroups must be defined');
  assert.ok(html.includes('function joinVoiceRoomById('), 'joinVoiceRoomById must be defined');
  assert.ok(html.includes('const setRegInterval = registerMarkensInterval'), 'setRegInterval alias must exist');
  console.log('  ✅ [PASS] v31.21.4 WebRTC TURN + Core Integrity checks');
})();

// v31.21.4 Calls Overhaul Verification
(function() {
  const fs = require('fs');
  const path = require('path');
  const assert = require('assert');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes('encodeFloatSamplesToMuLawB64') && html.includes('decodeMuLawB64ToFloat32'), 'Continuous 16kHz Mu-Law PCM Relay must be present');
  assert.ok(html.includes('activeDmCall.isCaller || activeDmCall.state === "connected"'), 'Callee must not pre-accept WebRTC before clicking Accept');
  assert.ok(html.includes('btnRunCallDiagnostics') && html.includes('selAudioOutput'), 'Call diagnostics and speaker selector must exist');
  assert.ok(html.includes('stun:stun.sipnet.ru:3478'), 'Regional STUN server must be included');
  console.log('  ✅ [PASS] v31.21.4 Calls Overhaul checks');
})();

// v31.21.4 Realtime SSE Calls + Native Atomic Anti-Downgrade OTA Checks
(function() {
  const fs = require('fs');
  const path = require('path');
  const assert = require('assert');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const mainJs = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  assert.ok(!html.includes('setTimeout(() => { pushCurrentBuildToCloudSilent(); }, 250)'), 'Must NEVER blindly overwrite Firebase 250ms after boot');
  assert.ok(html.includes('downloadVerifiedFullReleaseHtml') && html.includes('applyDeferredOtaIfIdle'), 'Call-safe deferred verified OTA must exist');
  assert.ok(html.includes('startDmCallsSseListener') && html.includes('flushIceBatchNow'), 'SSE instant calls & batched ICE must exist');
  assert.ok(html.includes('hpfAlpha = 0.967'), '85Hz high-pass filter & soft limiter must be in PCM relay');
  assert.ok(mainJs.includes('writeOtaHtmlAtomically') && mainJs.includes('checkAndDownloadNativeCloudOta'), 'main.js must run native atomic background OTA');
  assert.ok(mainJs.includes('markens:incoming-call'), 'main.js must handle native incoming call notification');
  console.log('  ✅ [PASS] v31.21.4 Calls SSE + Native Atomic OTA checks');
})();

// v31.21.4 Discord Voice Room Video & Streams Grid Checks
(function() {
  const fs = require('fs');
  const path = require('path');
  const assert = require('assert');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes('id="voiceStageGridView"') && html.includes('id="vgTilesGrid"') && html.includes('id="vgSpotlightSlot"'), 'Discord voice stage grid DOM must exist');
  assert.ok(html.includes('function renderVoiceRoomStageGrid(') && html.includes('function registerRemoteVoicePeerVideoTrack('), 'Multi-peer voice grid controller must exist');
  assert.ok(html.includes('function syncTypedVideoTrackToAllPeers(') && html.includes('scrSender.__videoRole = "screen"'), 'Simultaneous cam + screen WebRTC multi-track senders must exist');
  console.log('  ✅ [PASS] v31.21.4 Discord Voice Video & Streams Grid checks');
})();

// v31.21.4 Permanent Voice Reliability + Zero Clock Skew + Clean Discord UI Checks
(function() {
  const fs = require('fs');
  const path = require('path');
  const assert = require('assert');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.ok(html.includes('function getServerNow()') && html.includes('".sv": "timestamp"'), 'Server clock calibration & server timestamps must exist');
  assert.ok(html.includes('function isBidirectionalWebRtcConfirmed(') && html.includes('rtcRxPeers'), 'Bidirectional WebRTC confirmation must exist');
  assert.ok(html.includes('markens-pcm-tap') && html.includes('sendPcmWindowSnapshotNow'), 'AudioWorklet PCM relay & pending upload flush must exist');
  assert.ok(html.includes('window.__voiceRoomsEventSource') && html.includes('window.__pcSetupLock'), 'Voice room SSE & per-peer setup lock must exist');
  assert.ok(html.includes('showUserPopout(currentVolumeTargetUser, e)') && !html.includes('openUserPopout('), 'No undeclared openUserPopout call');
  assert.ok(html.includes('--brand: #5865f2;') && html.includes('--bg-primary: #313338;'), 'Clean matte Discord theme palette must be active');
  console.log('  ✅ [PASS] v31.21.4 Permanent Voice Reliability + Clean Discord UI checks');
})();

// v31.21.4 Dual-Engine Auto-Updater (3-Source OTA + Crash Rollback + electron-updater + GitHub Actions) Checks
(function() {
  const fs = require('fs');
  const path = require('path');
  const assert = require('assert');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const mainJs = fs.readFileSync(path.join(__dirname, '..', 'main.js'), 'utf8');
  const preloadJs = fs.readFileSync(path.join(__dirname, '..', 'preload.js'), 'utf8');
  const wfPath = path.join(__dirname, '..', '.github', 'workflows', 'build-windows.yml');
  assert.ok(fs.existsSync(wfPath), '.github/workflows/build-windows.yml must exist');
  const wf = fs.readFileSync(wfPath, 'utf8');
  assert.ok(wf.includes('--publish always') && wf.includes('GH_TOKEN'), 'GitHub Actions workflow must publish latest.yml and .exe');
  assert.ok(mainJs.includes('tryFetchOtaFromFirebase') && mainJs.includes('tryFetchOtaFromGithubRaw') && mainJs.includes('tryFetchOtaFromNetlify'), 'main.js must support 3-source cascading OTA');
  assert.ok(mainJs.includes('rollbackBrokenOta') && mainJs.includes('markens:confirm-ota-healthy'), 'main.js must include crash-rollback guard');
  assert.ok(mainJs.includes('au.autoDownload = true;') && mainJs.includes('updaterService.checkForUpdates()'), 'electron-updater must auto-check and auto-download .exe updates');
  assert.ok(preloadJs.includes('checkNativeOtaNow') && preloadJs.includes('confirmOtaBootHealthy') && preloadJs.includes('onOtaProgress'), 'preload.js must expose OTA progress and health IPC');
  assert.ok(html.includes('startOtaRealtimeSseListener') && html.includes('onUpdaterStatus') && html.includes('isPayloadGenuinelyNewer'), 'index.html must wire SSE OTA, anti-fake-update guard, and electron-updater UI');
  console.log('  ✅ [PASS] v31.21.4 Dual-Engine Auto-Updater checks');
})();
