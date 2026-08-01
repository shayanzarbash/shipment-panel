const { spawn } = require("node:child_process");
const net = require("node:net");

const workspaceRoot = process.cwd();

async function main() {
  const existingBaseUrl = await getReachableBaseUrl();
  const e2ePort = process.env.E2E_PORT ?? String(await getAvailablePort(3100));
  const e2eBaseUrl =
    process.env.E2E_BASE_URL ??
    existingBaseUrl ??
    `http://localhost:${e2ePort}`;
  const server = existingBaseUrl
    ? undefined
    : spawn(
        process.execPath,
        ["./node_modules/next/dist/bin/next", "dev", "-p", e2ePort],
        {
          cwd: workspaceRoot,
          env: {
            ...process.env,
            E2E_BASE_URL: e2eBaseUrl,
            NEXT_PUBLIC_E2E: "true",
          },
          stdio: "inherit",
          windowsHide: true,
        },
      );

  let exitCode = 0;

  try {
    const playwright = spawn(
      process.execPath,
      [
        "./node_modules/@playwright/test/cli.js",
        "test",
        "--config=playwright.config.ts",
      ],
      {
        cwd: workspaceRoot,
        env: {
          ...process.env,
          E2E_BASE_URL: e2eBaseUrl,
          PLAYWRIGHT_SKIP_WEB_SERVER: "1",
        },
        stdio: "inherit",
        windowsHide: true,
      },
    );

    exitCode = await waitForExit(playwright);
  } catch (error) {
    console.error(error);
    exitCode = 1;
  } finally {
    if (server) {
      await stopProcessTree(server.pid);
    }
    process.exit(exitCode);
  }
}

async function getReachableBaseUrl() {
  const candidates = [
    process.env.E2E_BASE_URL,
    "http://localhost:3000",
    "http://localhost:3100",
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (await isReachable(`${candidate}/en/dashboard`)) {
      return candidate;
    }
  }

  return undefined;
}

async function isReachable(url) {
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(3_000),
    });

    return response.ok;
  } catch {
    return false;
  }
}

function getAvailablePort(preferredPort) {
  return probePort(preferredPort).catch(() => probePort(0));
}

function probePort(port) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();

    server.once("error", reject);
    server.listen(port, "localhost", () => {
      const address = server.address();
      const selectedPort =
        typeof address === "object" && address ? address.port : port;

      server.close(() => resolve(selectedPort));
    });
  });
}

function waitForExit(childProcess) {
  return new Promise((resolve, reject) => {
    childProcess.once("error", reject);
    childProcess.once("exit", (code) => {
      resolve(code ?? 1);
    });
  });
}

function stopProcessTree(pid) {
  if (!pid) return Promise.resolve();

  if (process.platform === "win32") {
    const taskkill = spawn("taskkill", ["/pid", String(pid), "/T", "/F"], {
      stdio: "ignore",
      windowsHide: true,
    });

    return waitForExitOrError(taskkill);
  }

  try {
    process.kill(pid, "SIGTERM");
  } catch {
    // Process already exited.
  }

  return Promise.resolve();
}

function waitForExitOrError(childProcess) {
  return new Promise((resolve) => {
    childProcess.once("exit", resolve);
    childProcess.once("error", resolve);
  });
}

main();
