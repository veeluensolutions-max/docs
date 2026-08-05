/**
 * kill-chrome-sessions.js
 * Limpa processos Chrome zumbis do wwebjs_auth usando PowerShell com EncodedCommand
 * para evitar problemas de encoding com paths contendo caracteres não-ASCII (ex: USUÁRIO).
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const AUTH_DIR = path.join(__dirname, '.wwebjs_auth');
const SESSION_PATTERN = 'wwebjs_auth';

console.log('[cleanup] Encerrando processos Chrome zumbis do Puppeteer...');

const psScript = [
    `Get-CimInstance Win32_Process -Filter "Name = 'chrome.exe' or Name = 'chromium.exe'"`,
    `| Where-Object { $_.CommandLine -like '*${SESSION_PATTERN}*' }`,
    `| ForEach-Object { Write-Host "Encerrando PID: $($_.ProcessId)"; Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`
].join(' ');

const encoded = Buffer.from(psScript, 'utf16le').toString('base64');
const result = spawnSync('powershell', ['-EncodedCommand', encoded], {
    encoding: 'utf8',
    timeout: 15000,
    stdio: ['ignore', 'pipe', 'pipe']
});

if (result.stdout) console.log('[cleanup] stdout:', result.stdout);
if (result.stderr && result.stderr.length > 0) console.warn('[cleanup] stderr:', result.stderr);
console.log('[cleanup] Código de saída PowerShell:', result.status);

// Aguarda 2 segundos para o SO liberar locks
console.log('[cleanup] Aguardando SO liberar locks de arquivo...');
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function cleanLocks() {
    await sleep(2000);
    if (!fs.existsSync(AUTH_DIR)) {
        console.log('[cleanup] Pasta .wwebjs_auth não encontrada, nada a limpar.');
        return;
    }

    const sessions = fs.readdirSync(AUTH_DIR).filter(d => d.startsWith('session-'));
    console.log(`[cleanup] Sessões encontradas: ${sessions.join(', ') || 'nenhuma'}`);

    for (const session of sessions) {
        const sessionDir = path.join(AUTH_DIR, session);
        const lockFiles = [
            path.join(sessionDir, 'lockfile'),
            path.join(sessionDir, 'SingletonLock'),
            path.join(sessionDir, 'Default', 'Lockfile'),
            path.join(sessionDir, 'Default', 'SingletonLock'),
            path.join(sessionDir, 'Default', 'lockfile'),
        ];

        for (const lf of lockFiles) {
            if (fs.existsSync(lf)) {
                try {
                    fs.rmSync(lf, { force: true });
                    console.log(`[cleanup] Lock removido: ${lf}`);
                } catch (e) {
                    console.warn(`[cleanup] Não foi possível remover ${lf}: ${e.message}`);
                }
            }
        }
    }

    console.log('[cleanup] Limpeza concluída.');
}

cleanLocks();
