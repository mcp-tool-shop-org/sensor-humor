import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

describe('version alignment', () => {
  const pkg = JSON.parse(readFileSync(join(__dirname, '..', 'package.json'), 'utf-8'));

  it('package.json version is semver', () => {
    const parts = pkg.version.split('.');
    expect(parts).toHaveLength(3);
    for (const part of parts) {
      expect(Number.isInteger(Number(part))).toBe(true);
    }
  });

  it('CHANGELOG mentions current version', () => {
    const changelog = readFileSync(join(__dirname, '..', 'CHANGELOG.md'), 'utf-8');
    expect(changelog).toContain(pkg.version);
  });

  it('package name is @mcptoolshop/sensor-humor', () => {
    expect(pkg.name).toBe('@mcptoolshop/sensor-humor');
  });

  // cdt-004: the two hardcoded version literals in src/index.ts (the McpServer capability
  // version reported over the wire, and the startup log line) are the strings most likely to
  // drift when package.json is bumped. Assert they track pkg.version so a stale literal turns
  // CI red instead of shipping a wrong version in the MCP handshake.
  it('src/index.ts version literals match package.json', () => {
    const indexSrc = readFileSync(join(__dirname, '..', 'src', 'index.ts'), 'utf-8');

    const mcpMatch = indexSrc.match(/version:\s*'([\d.]+)'/);
    expect(mcpMatch, 'McpServer version literal not found in src/index.ts').not.toBeNull();
    expect(mcpMatch![1]).toBe(pkg.version);

    const logMatch = indexSrc.match(/MCP server v([\d.]+) running on stdio/);
    expect(logMatch, 'startup log version string not found in src/index.ts').not.toBeNull();
    expect(logMatch![1]).toBe(pkg.version);

    const constMatch = indexSrc.match(/SERVER_VERSION\s*=\s*'([\d.]+)'/);
    expect(constMatch, 'SERVER_VERSION constant not found in src/index.ts').not.toBeNull();
    expect(constMatch![1]).toBe(pkg.version);

    const sidecarSrc = readFileSync(join(__dirname, '..', 'src', 'voice', 'sidecar-bridge.ts'), 'utf-8');
    const sidecarMatch = sidecarSrc.match(/name:\s*'sensor-humor-sidecar',\s*version:\s*'([\d.]+)'/);
    expect(sidecarMatch, 'sidecar client version literal not found in src/voice/sidecar-bridge.ts').not.toBeNull();
    expect(sidecarMatch![1]).toBe(pkg.version);
  });

  it('server.json MCP Registry manifest aligns with package.json', () => {
    const manifest = JSON.parse(readFileSync(join(__dirname, '..', 'server.json'), 'utf-8')) as {
      name: string;
      version: string;
      packages: Array<{ identifier: string; version: string; registryType: string }>;
    };
    expect(pkg.mcpName).toBe('io.github.mcp-tool-shop-org/sensor-humor');
    expect(manifest.name).toBe(pkg.mcpName);
    expect(manifest.version).toBe(pkg.version);
    expect(manifest.packages[0]?.registryType).toBe('npm');
    expect(manifest.packages[0]?.identifier).toBe(pkg.name);
    expect(manifest.packages[0]?.version).toBe(pkg.version);
  });
});
