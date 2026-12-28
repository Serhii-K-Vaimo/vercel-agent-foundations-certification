import { Sandbox } from "@vercel/sandbox";

const MAX_OUTPUT = 10_000;

const SANDBOX_CONFIG = {
  // Local, preview and production each keep their own files.
  name: `admin-agent-${process.env.VERCEL_ENV ?? "development"}`,
  persistent: true,
  // The files must survive a long break, so the snapshots never expire.
  snapshotExpiration: 0,
  keepLastSnapshots: { count: 2, expiration: 0 },
  timeout: 10 * 60 * 1000,
  // The sandbox holds store data, so nothing may leave it.
  networkPolicy: "deny-all",
} as const;

// Parallel tools can both try to create the first sandbox. The one that loses finds it on the second try.
function getAdminSandbox() {
  return Sandbox.getOrCreate(SANDBOX_CONFIG).catch(() =>
    Sandbox.getOrCreate(SANDBOX_CONFIG),
  );
}

function clip(output: string) {
  return output.length > MAX_OUTPUT
    ? `${output.slice(0, MAX_OUTPUT)}\n[output truncated]`
    : output;
}

async function runScript(script: string, ...args: string[]) {
  const sandbox = await getAdminSandbox();
  const result = await sandbox.runCommand({
    cmd: "bash",
    args: ["-lc", script, "bash", ...args],
    timeoutMs: 60_000,
  });
  return {
    exitCode: result.exitCode,
    stdout: await result.stdout(),
    stderr: await result.stderr(),
  };
}

// A failing command is a normal result that the agent can fix. Only sandbox errors retry.
export async function runBash({ command }: { command: string }) {
  "use step";
  const { exitCode, stdout, stderr } = await runScript(command);
  return { exitCode, stdout: clip(stdout), stderr: clip(stderr) };
}

// Only the newest notes, because all of them go into every model call.
export async function readMemory() {
  "use step";
  const { exitCode, stdout, stderr } = await runScript(
    "[ ! -e memory.md ] || tail -n 100 memory.md",
  );
  if (exitCode !== 0) throw new Error(`Could not read the memory: ${stderr}`);
  return stdout.trim();
}
// Every reply waits for this step, so give up early.
readMemory.maxRetries = 1;

export async function appendMemory({ note }: { note: string }) {
  "use step";
  const line = `- ${note.replace(/\s+/g, " ").trim()}`;
  // Append, never rewrite, so parallel or repeated saves can't lose or repeat a note.
  const { exitCode, stderr } = await runScript(
    `grep -qxF -- "$1" memory.md 2>/dev/null || printf '%s\\n' "$1" >> memory.md`,
    line,
  );
  if (exitCode !== 0) throw new Error(`Could not save the note: ${stderr}`);
  return { note };
}

export async function saveDataset(name: string, rows: unknown[]) {
  const path = `data/${name}.json`;
  try {
    const sandbox = await getAdminSandbox();
    await sandbox.writeFiles([{ path, content: JSON.stringify(rows) }]);
    return path;
  } catch (err) {
    console.error(
      `[sandbox] could not save ${path}:`,
      err instanceof Error ? err.message : err,
    );
    return null;
  }
}
