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

// A failing command is a normal result that the agent can fix. Only sandbox errors retry.
export async function runBash({ command }: { command: string }) {
  "use step";
  const sandbox = await getAdminSandbox();
  const result = await sandbox.runCommand({
    cmd: "bash",
    args: ["-lc", command],
    timeoutMs: 60_000,
  });
  return {
    exitCode: result.exitCode,
    stdout: clip(await result.stdout()),
    stderr: clip(await result.stderr()),
  };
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
