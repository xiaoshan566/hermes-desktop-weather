import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";

describe("installer platform wiring", () => {
  let installer: typeof import("../src/main/installer");
  const hermesHome = mkdtempSync(join(tmpdir(), "hermes-installer-platform-"));

  beforeAll(async () => {
    vi.stubEnv("HERMES_HOME", hermesHome);
    installer = await import("../src/main/installer");
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    rmSync(hermesHome, { recursive: true, force: true });
  });

  it("uses the platform path delimiter in the enhanced PATH", () => {
    const enhancedPath = installer.getEnhancedPath();

    expect(enhancedPath).toContain(process.env.PATH || "");
    expect(enhancedPath.split(delimiter).length).toBeGreaterThan(1);
  });

  it("builds platform-specific Hermes CLI invocation args", () => {
    const { hermesCliArgs, HERMES_PYTHON, HERMES_SCRIPT } = installer;
    const args = hermesCliArgs(["--version"]);

    if (process.platform === "win32") {
      expect(args).toEqual(["-m", "hermes_cli.main", "--version"]);
      // Use `pythonw.exe` (Windows-subsystem) instead of `python.exe` so
      // child spawns don't flash a blank console window before
      // `windowsHide`/CREATE_NO_WINDOW takes effect — see issue #342.
      expect(HERMES_PYTHON).toMatch(/venv[\\/]Scripts[\\/]pythonw\.exe$/);
      expect(HERMES_SCRIPT).toMatch(/venv[\\/]Scripts[\\/]hermes\.exe$/);
      return;
    }

    expect(args).toEqual([HERMES_SCRIPT, "--version"]);
    expect(HERMES_PYTHON).toMatch(/venv[\\/]bin[\\/]python$/);
  });
});
