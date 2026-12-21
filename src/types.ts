export type ActiveView = 'setup' | 'builder' | 'simulator' | 'code' | 'security' | 'admin';

export type LogLevel = 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR';

export type UpstreamProtocol = 'http' | 'https' | 'socks5';

export interface UpstreamProxy {
  id: string;
  label: string;
  url: string;
  protocol: UpstreamProtocol;
  host: string;
  port: number;
  hasAuth: boolean;
  enabled: boolean;
}

export interface ProxyConfig {
  host: string;
  port: number;
  authEnabled: boolean;
  username: string;
  password: string;
  timeoutSeconds: number;
  logLevel: LogLevel;
  configFileName: string;
  fallbackToDirect: boolean;
  upstreams: UpstreamProxy[];
}

export type SimProtocol = 'HTTP' | 'HTTPS' | 'SOCKS5';
export type SimAuthMode = 'auto' | 'valid' | 'missing' | 'invalid';
export type SimStatus = '200' | '407' | '502' | '0x01';

export type PipelineStage =
  | 'idle'
  | 'ingress'
  | 'sniff'
  | 'auth'
  | 'select'
  | 'relay'
  | 'logged';

export interface SimulatedLogEntry {
  id: string;
  timestamp: string;
  client: string;
  protocol: SimProtocol;
  methodOrCmd: string;
  destination: string;
  targetPort: number;
  firstByteHex: string;
  authOutcome: 'OK' | 'SKIP' | 'FAIL';
  route: string;
  upstreamIndex: number | null;
  status: SimStatus;
  statusText: string;
  latencyMs: number;
  bytesTransferred: number;
}

export const DEFAULT_CONFIG: ProxyConfig = {
  host: '127.0.0.1',
  port: 8080,
  authEnabled: true,
  username: 'admin',
  password: 'change-me-local',
  timeoutSeconds: 15,
  logLevel: 'INFO',
  configFileName: 'proxy_config.json',
  fallbackToDirect: true,
  upstreams: [
    {
      id: 'up-1',
      label: 'EU-West HTTP Relay',
      url: 'http://198.51.100.12:3128',
      protocol: 'http',
      host: '198.51.100.12',
      port: 3128,
      hasAuth: false,
      enabled: true,
    },
    {
      id: 'up-2',
      label: 'US-East SOCKS5 Node',
      url: 'socks5://203.0.113.45:1080',
      protocol: 'socks5',
      host: '203.0.113.45',
      port: 1080,
      hasAuth: false,
      enabled: true,
    },
    {
      id: 'up-3',
      label: 'AP-Tokyo HTTP Relay',
      url: 'http://192.0.2.88:8888',
      protocol: 'http',
      host: '192.0.2.88',
      port: 8888,
      hasAuth: false,
      enabled: false,
    },
  ],
};

export function isLoopbackHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();
  return (
    normalized === '127.0.0.1' ||
    normalized === 'localhost' ||
    normalized === '::1' ||
    normalized.startsWith('127.')
  );
}

export interface ParsedUpstreamResult {
  valid: boolean;
  error?: string;
  parsed?: Omit<UpstreamProxy, 'id' | 'label' | 'enabled'>;
}

export function parseUpstreamUrl(raw: string): ParsedUpstreamResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: 'Enter a proxy URL (e.g. http://198.51.100.10:3128).' };
  }

  let urlObj: URL;
  try {
    urlObj = new URL(trimmed);
  } catch {
    return {
      valid: false,
      error: 'Invalid URL format. Include scheme and host:port (e.g. socks5://host:1080).',
    };
  }

  const scheme = urlObj.protocol.replace(':', '').toLowerCase();
  if (scheme !== 'http' && scheme !== 'https' && scheme !== 'socks5') {
    return {
      valid: false,
      error: 'Unsupported protocol. Use http://, https://, or socks5://.',
    };
  }

  if (!urlObj.hostname) {
    return { valid: false, error: 'Missing hostname or IP address.' };
  }

  const defaultPort = scheme === 'socks5' ? 1080 : scheme === 'https' ? 443 : 8080;
  const port = urlObj.port ? Number.parseInt(urlObj.port, 10) : defaultPort;
  if (!Number.isFinite(port) || port < 1 || port > 65535) {
    return { valid: false, error: 'Port must be between 1 and 65535.' };
  }

  const hasAuth = Boolean(urlObj.username || urlObj.password);
  return {
    valid: true,
    parsed: {
      url: trimmed,
      protocol: scheme as UpstreamProtocol,
      host: urlObj.hostname,
      port,
      hasAuth,
    },
  };
}
