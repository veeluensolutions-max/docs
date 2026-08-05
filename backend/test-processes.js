const { execSync } = require('child_process');

try {
    const sanitizedClientId = 'admin_admin_ai';
    const psCommand = `Get-CimInstance Win32_Process -Filter "Name = 'chrome.exe' or Name = 'chromium.exe'" | Where-Object { $_.CommandLine -like '*wwebjs_auth*' -and $_.CommandLine -like '*session-${sanitizedClientId}*' } | Select-Object ProcessId, CommandLine`;
    const base64Command = Buffer.from(psCommand, 'utf16le').toString('base64');
    
    console.log("Executing encoded PowerShell command targeting session:", sanitizedClientId);
    const output = execSync(`powershell -EncodedCommand ${base64Command}`, { encoding: 'utf8' });
    console.log("Output from PowerShell:");
    console.log(output);
} catch (err) {
    console.error("Error executing encoded powershell command:", err);
}
