const { ipcMain } = require('electron')
const { execFile } = require('child_process')
const os = require('os')
const { isAdmin } = require('./admin')

// Liberación real de memoria mediante la API de Windows (lo mismo que hace RAMMap):
//  1. EmptyWorkingSet en cada proceso accesible: Windows saca de la RAM las páginas
//     que el proceso no está usando. Sin admin solo alcanza a los procesos del usuario.
//  2. Con admin, además se vacía la "lista en espera" (caché de archivos del sistema).
const SCRIPT = `
$ErrorActionPreference = 'Stop'
Add-Type -TypeDefinition @'
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;

public static class SbMemory {
  [DllImport("psapi.dll")] static extern bool EmptyWorkingSet(IntPtr hProcess);
  [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr OpenProcess(uint access, bool inherit, int pid);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
  [DllImport("kernel32.dll")] static extern IntPtr GetCurrentProcess();
  [DllImport("ntdll.dll")] static extern int NtSetSystemInformation(int infoClass, ref int info, int length);
  [DllImport("advapi32.dll", SetLastError = true)] static extern bool OpenProcessToken(IntPtr process, uint access, out IntPtr token);
  [DllImport("advapi32.dll", SetLastError = true, CharSet = CharSet.Unicode)] static extern bool LookupPrivilegeValue(string system, string name, out long luid);
  [DllImport("advapi32.dll", SetLastError = true)] static extern bool AdjustTokenPrivileges(IntPtr token, bool disableAll, ref TokenPrivilege state, int length, IntPtr previous, IntPtr returnLength);

  [StructLayout(LayoutKind.Sequential, Pack = 4)]
  struct TokenPrivilege { public int Count; public long Luid; public int Attributes; }

  static bool EnablePrivilege(string name) {
    IntPtr token;
    if (!OpenProcessToken(GetCurrentProcess(), 0x0028, out token)) return false;
    try {
      TokenPrivilege tp = new TokenPrivilege();
      tp.Count = 1; tp.Attributes = 2;
      if (!LookupPrivilegeValue(null, name, out tp.Luid)) return false;
      if (!AdjustTokenPrivileges(token, false, ref tp, 0, IntPtr.Zero, IntPtr.Zero)) return false;
      return Marshal.GetLastWin32Error() == 0;
    } finally { CloseHandle(token); }
  }

  public static int TrimWorkingSets() {
    EnablePrivilege("SeDebugPrivilege");
    int trimmed = 0;
    foreach (Process p in Process.GetProcesses()) {
      try {
        IntPtr h = OpenProcess(0x1000 | 0x0100, false, p.Id); // QUERY_LIMITED_INFORMATION | SET_QUOTA
        if (h != IntPtr.Zero) {
          if (EmptyWorkingSet(h)) trimmed++;
          CloseHandle(h);
        }
      } catch { } finally { p.Dispose(); }
    }
    return trimmed;
  }

  public static bool PurgeStandbyList() {
    if (!EnablePrivilege("SeProfileSingleProcessPrivilege")) return false;
    int command = 4; // MemoryPurgeStandbyList
    return NtSetSystemInformation(80, ref command, 4) == 0; // SystemMemoryListInformation
  }
}
'@
$total = (Get-Process).Count
$trimmed = [SbMemory]::TrimWorkingSets()
$purged = $false
if ($env:SB_ADMIN -eq '1') { $purged = [SbMemory]::PurgeStandbyList() }
@{ trimmed = $trimmed; total = $total; purged = $purged } | ConvertTo-Json -Compress
`

// -EncodedCommand evita cualquier problema de comillas (UTF-16LE en base64)
const ENCODED = Buffer.from(SCRIPT, 'utf16le').toString('base64')

let running = false

ipcMain.handle('flush-ram', async () => {
  if (running) return { success: false, message: 'Ya hay una liberación de memoria en curso.' }
  running = true
  const admin = await isAdmin()
  const before = os.freemem()

  try {
    const result = await new Promise((resolve, reject) => {
      execFile(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', ENCODED],
        { encoding: 'utf8', timeout: 90000, windowsHide: true, env: { ...process.env, SB_ADMIN: admin ? '1' : '0' } },
        (error, stdout, stderr) => {
          if (error) return reject(new Error(stderr || error.message))
          try { resolve(JSON.parse(stdout.trim().split(/\r?\n/).pop())) } catch { reject(new Error('Respuesta inesperada de PowerShell')) }
        }
      )
    })

    // Dar un momento a Windows para mover las páginas recortadas
    await new Promise(r => setTimeout(r, 800))
    const freedMB = Math.max(0, Math.round((os.freemem() - before) / 1024 / 1024))

    let message = freedMB > 0
      ? `Se liberaron ${freedMB} MB de RAM recortando ${result.trimmed} de ${result.total} procesos.`
      : `Se recortaron ${result.trimmed} de ${result.total} procesos; la memoria ya estaba optimizada.`
    if (result.purged) message += ' También se vació la caché en espera del sistema.'
    if (!admin) message += ' Ejecuta como administrador para incluir los procesos del sistema.'

    return { success: true, freedMB, trimmed: result.trimmed, total: result.total, purged: result.purged, admin, message }
  } catch (error) {
    console.error('[memory] flush-ram:', error.message)
    return { success: false, message: 'No se pudo liberar la memoria.' }
  } finally {
    running = false
  }
})
