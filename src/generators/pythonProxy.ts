import { ProxyConfig } from '../types';

function escapePyString(val: string): string {
  return val.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n').replace(/\r/g, '\\r');
}

function shellQuote(val: string): string {
  if (/^[A-Za-z0-9_./:@-]+$/.test(val)) {
    return val;
  }
  return `"${val.replace(/(["\\$`])/g, '\\$1')}"`;
}

export function buildCliCommand(config: ProxyConfig, includeConfigFlag = false): string {
  const parts: string[] = ['python', 'local_proxy.py'];

  if (config.host !== '127.0.0.1') {
    parts.push('--host', shellQuote(config.host));
  }
  parts.push('--port', String(config.port));

  if (config.authEnabled && config.username) {
    parts.push('--user', shellQuote(config.username));
    parts.push('--password', shellQuote(config.password));
  }

  if (includeConfigFlag && config.configFileName.trim()) {
    parts.push('--config', shellQuote(config.configFileName.trim()));
  }

  if (config.logLevel !== 'INFO') {
    parts.push('--log-level', config.logLevel);
  }

  if (config.timeoutSeconds !== 15) {
    parts.push('--timeout', String(config.timeoutSeconds));
  }

  return parts.join(' ');
}

export function generateJsonConfig(config: ProxyConfig): string {
  const payload = {
    host: config.host,
    port: config.port,
    timeout_seconds: config.timeoutSeconds,
    log_level: config.logLevel,
    fallback_to_direct: config.fallbackToDirect,
    rotation_strategy: 'round_robin',
    auth: {
      enabled: config.authEnabled,
      username: config.authEnabled ? config.username : '',
      password: config.authEnabled ? config.password : '',
    },
    upstreams: config.upstreams.map((u) => ({
      label: u.label,
      url: u.url,
      enabled: u.enabled,
    })),
  };

  return JSON.stringify(payload, null, 2) + '\n';
}

export function generatePythonProxy(config: ProxyConfig): string {
  const defaultHost = escapePyString(config.host || '127.0.0.1');
  const defaultPort = Number.isFinite(config.port) ? config.port : 8080;
  const defaultTimeout = Number.isFinite(config.timeoutSeconds) ? config.timeoutSeconds : 15;
  const defaultLogLevel = config.logLevel || 'INFO';
  const defaultConfigFile = escapePyString(config.configFileName.trim() || 'proxy_config.json');
  const defaultFallback = config.fallbackToDirect ? 'True' : 'False';
  const defaultUser = config.authEnabled ? escapePyString(config.username) : '';
  const defaultPass = config.authEnabled ? escapePyString(config.password) : '';

  const enabledUpstreams = config.upstreams.filter((u) => u.enabled);
  const upstreamsBlock =
    enabledUpstreams.length > 0
      ? enabledUpstreams.map((u) => `    "${escapePyString(u.url)}",`).join('\n')
      : '';

  return `#!/usr/bin/env python3
"""
local_proxy.py — Single-port local HTTP / HTTPS (CONNECT) / SOCKS5 proxy.

Built with Python standard library asyncio (Python 3.9+ required, zero pip installs).
Features:
  - Single-port auto-detection (peeks first byte: 0x05 -> SOCKS5, ASCII -> HTTP/HTTPS)
  - Optional username/password auth (HTTP Basic Proxy-Auth & SOCKS5 RFC 1929)
  - Constant-time credential verification via hmac.compare_digest
  - Round-robin upstream proxy rotation (HTTP, HTTPS, and SOCKS5 upstreams)
  - Optional JSON configuration file (--config proxy_config.json) with CLI overrides
  - Loopback-only default (127.0.0.1) with explicit non-loopback warning
  - Timestamped connection logging and clean Ctrl+C graceful shutdown

Quick start:
  python local_proxy.py --port ${defaultPort}${config.authEnabled && config.username ? ` --user ${config.username} --password YOUR_PASSWORD` : ''}
"""

from __future__ import annotations

import argparse
import asyncio
import base64
import hmac
import ipaddress
import json
import logging
import signal
import socket
import struct
import sys
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional, Tuple
from urllib.parse import urlsplit

__version__ = "1.0.0"

BUFFER_SIZE = 65536
MAX_HEADER_BYTES = 65536
SOCKS5_VERSION = 0x05
SOCKS5_CMD_CONNECT = 0x01
SOCKS5_ATYP_IPV4 = 0x01
SOCKS5_ATYP_DOMAIN = 0x03
SOCKS5_ATYP_IPV6 = 0x04

# Defaults generated from LocalProxy Console
DEFAULT_HOST = "${defaultHost}"
DEFAULT_PORT = ${defaultPort}
DEFAULT_TIMEOUT = ${defaultTimeout}
DEFAULT_LOG_LEVEL = "${defaultLogLevel}"
DEFAULT_CONFIG_FILE = "${defaultConfigFile}"
DEFAULT_FALLBACK_TO_DIRECT = ${defaultFallback}
DEFAULT_USER = "${defaultUser}"
DEFAULT_PASS = "${defaultPass}"
DEFAULT_UPSTREAMS: List[str] = [
${upstreamsBlock}
]

logger = logging.getLogger("local_proxy")


def is_loopback_host(host: str) -> bool:
    """Return True if host resolves clearly to a loopback address."""
    normalized = host.strip().lower()
    if normalized in {"localhost", "127.0.0.1", "::1"}:
        return True
    try:
        return ipaddress.ip_address(normalized).is_loopback
    except ValueError:
        return False


def format_endpoint(host: str, port: int) -> str:
    """Format host:port safely, bracketing IPv6 addresses."""
    if ":" in host and not host.startswith("["):
        return f"[{host}]:{port}"
    return f"{host}:{port}"


def split_host_port(authority: str, default_port: int) -> Tuple[str, int]:
    """Parse host:port or [ipv6]:port authority strings."""
    authority = authority.strip()
    if authority.startswith("["):
        end = authority.find("]")
        if end == -1:
            raise ValueError(f"Malformed IPv6 authority: {authority}")
        host = authority[1:end]
        rest = authority[end + 1 :]
        if rest.startswith(":"):
            return host, int(rest[1:])
        return host, default_port
    if ":" in authority:
        host, port_str = authority.rsplit(":", 1)
        return host, int(port_str)
    return authority, default_port


@dataclass(frozen=True)
class UpstreamProxy:
    """Parsed upstream HTTP, HTTPS, or SOCKS5 proxy descriptor."""

    raw_url: str
    scheme: str
    host: str
    port: int
    username: Optional[str] = None
    password: Optional[str] = None

    @property
    def label(self) -> str:
        return f"{self.scheme}://{format_endpoint(self.host, self.port)}"

    @classmethod
    def parse(cls, url: str) -> "UpstreamProxy":
        parts = urlsplit(url.strip())
        scheme = parts.scheme.lower()
        if scheme not in {"http", "https", "socks5"}:
            raise ValueError(f"Unsupported upstream scheme '{scheme}' in '{url}'")
        if not parts.hostname:
            raise ValueError(f"Missing hostname in upstream URL '{url}'")
        default_port = 1080 if scheme == "socks5" else (443 if scheme == "https" else 8080)
        port = parts.port or default_port
        return cls(
            raw_url=url.strip(),
            scheme=scheme,
            host=parts.hostname,
            port=port,
            username=parts.username,
            password=parts.password,
        )


class UpstreamPool:
    """Round-robin selector for enabled upstream proxies."""

    def __init__(self, upstreams: List[UpstreamProxy]) -> None:
        self._upstreams = list(upstreams)
        self._index = 0

    def __len__(self) -> int:
        return len(self._upstreams)

    def next_upstream(self) -> Optional[UpstreamProxy]:
        if not self._upstreams:
            return None
        chosen = self._upstreams[self._index % len(self._upstreams)]
        self._index = (self._index + 1) % len(self._upstreams)
        return chosen


@dataclass
class ProxySettings:
    host: str = DEFAULT_HOST
    port: int = DEFAULT_PORT
    username: Optional[str] = DEFAULT_USER or None
    password: Optional[str] = DEFAULT_PASS or None
    timeout: float = DEFAULT_TIMEOUT
    log_level: str = DEFAULT_LOG_LEVEL
    fallback_to_direct: bool = DEFAULT_FALLBACK_TO_DIRECT
    config_path: Optional[str] = None
    upstreams: List[UpstreamProxy] = field(default_factory=list)

    @property
    def auth_enabled(self) -> bool:
        return bool(self.username) and self.password is not None

    def verify_credentials(self, user: str, pwd: str) -> bool:
        if not self.auth_enabled:
            return True
        user_ok = hmac.compare_digest(user.encode("utf-8"), (self.username or "").encode("utf-8"))
        pass_ok = hmac.compare_digest(pwd.encode("utf-8"), (self.password or "").encode("utf-8"))
        return user_ok and pass_ok


def check_http_basic_auth(headers: List[Tuple[str, str]], settings: ProxySettings) -> bool:
    """Validate Proxy-Authorization: Basic header against configured credentials."""
    if not settings.auth_enabled:
        return True
    auth_value = ""
    for key, val in headers:
        if key.lower() == "proxy-authorization":
            auth_value = val.strip()
            break
    if not auth_value.lower().startswith("basic "):
        return False
    encoded = auth_value[6:].strip()
    try:
        decoded = base64.b64decode(encoded, validate=True).decode("utf-8")
    except Exception:
        return False
    if ":" not in decoded:
        return False
    user, pwd = decoded.split(":", 1)
    return settings.verify_credentials(user, pwd)


async def read_exact(reader: asyncio.StreamReader, n: int, timeout: float) -> bytes:
    return await asyncio.wait_for(reader.readexactly(n), timeout=timeout)


async def read_http_headers(
    reader: asyncio.StreamReader,
    timeout: float,
) -> Tuple[List[Tuple[str, str]], bytes]:
    """Read HTTP header lines until the blank terminator line."""
    headers: List[Tuple[str, str]] = []
    total = 0
    while True:
        line = await asyncio.wait_for(reader.readline(), timeout=timeout)
        if not line:
            raise ConnectionError("Client closed connection while sending headers")
        total += len(line)
        if total > MAX_HEADER_BYTES:
            raise ValueError("HTTP headers exceed maximum allowed size")
        if line in (b"\\r\\n", b"\\n"):
            break
        decoded = line.decode("latin-1").rstrip("\\r\\n")
        if ":" in decoded:
            key, val = decoded.split(":", 1)
            headers.append((key.strip(), val.strip()))
    return headers, b""


async def socks5_client_handshake(
    reader: asyncio.StreamReader,
    writer: asyncio.StreamWriter,
    target_host: str,
    target_port: int,
    upstream: UpstreamProxy,
    timeout: float,
) -> None:
    """Perform RFC 1928 + RFC 1929 handshake with an upstream SOCKS5 proxy."""
    if upstream.username is not None and upstream.password is not None:
        methods = bytes([0x00, 0x02])
    else:
        methods = bytes([0x00])

    writer.write(bytes([SOCKS5_VERSION, len(methods)]) + methods)
    await writer.drain()

    ver, chosen = await read_exact(reader, 2, timeout)
    if ver != SOCKS5_VERSION:
        raise ConnectionError(f"Invalid SOCKS5 version from upstream: {ver}")

    if chosen == 0x02:
        if upstream.username is None or upstream.password is None:
            raise ConnectionError("Upstream SOCKS5 requires username/password auth")
        u_bytes = upstream.username.encode("utf-8")
        p_bytes = upstream.password.encode("utf-8")
        writer.write(bytes([0x01, len(u_bytes)]) + u_bytes + bytes([len(p_bytes)]) + p_bytes)
        await writer.drain()
        auth_ver, auth_status = await read_exact(reader, 2, timeout)
        if auth_ver != 0x01 or auth_status != 0x00:
            raise ConnectionError("Upstream SOCKS5 authentication failed")
    elif chosen != 0x00:
        raise ConnectionError(f"Upstream SOCKS5 rejected auth methods: 0x{chosen:02x}")

    # Encode target address (send hostnames as domain type to avoid local DNS leaks)
    try:
        ip_obj = ipaddress.ip_address(target_host)
        if isinstance(ip_obj, ipaddress.IPv4Address):
            addr_payload = bytes([SOCKS5_ATYP_IPV4]) + ip_obj.packed
        else:
            addr_payload = bytes([SOCKS5_ATYP_IPV6]) + ip_obj.packed
    except ValueError:
        host_bytes = target_host.encode("idna")
        if len(host_bytes) > 255:
            raise ValueError("Target hostname too long for SOCKS5")
        addr_payload = bytes([SOCKS5_ATYP_DOMAIN, len(host_bytes)]) + host_bytes

    request = (
        bytes([SOCKS5_VERSION, SOCKS5_CMD_CONNECT, 0x00])
        + addr_payload
        + struct.pack("!H", target_port)
    )
    writer.write(request)
    await writer.drain()

    rep_head = await read_exact(reader, 4, timeout)
    if rep_head[0] != SOCKS5_VERSION or rep_head[1] != 0x00:
        raise ConnectionError(f"Upstream SOCKS5 CONNECT failed with code 0x{rep_head[1]:02x}")

    atyp = rep_head[3]
    if atyp == SOCKS5_ATYP_IPV4:
        await read_exact(reader, 4 + 2, timeout)
    elif atyp == SOCKS5_ATYP_DOMAIN:
        dlen = (await read_exact(reader, 1, timeout))[0]
        await read_exact(reader, dlen + 2, timeout)
    elif atyp == SOCKS5_ATYP_IPV6:
        await read_exact(reader, 16 + 2, timeout)
    else:
        raise ConnectionError(f"Upstream SOCKS5 returned unknown address type 0x{atyp:02x}")


async def open_target_connection(
    target_host: str,
    target_port: int,
    upstream: Optional[UpstreamProxy],
    timeout: float,
) -> Tuple[asyncio.StreamReader, asyncio.StreamWriter]:
    """Open a TCP stream to target directly or chained through an upstream proxy."""
    if upstream is None:
        return await asyncio.wait_for(
            asyncio.open_connection(target_host, target_port),
            timeout=timeout,
        )

    use_ssl = upstream.scheme == "https"
    reader, writer = await asyncio.wait_for(
        asyncio.open_connection(upstream.host, upstream.port, ssl=use_ssl),
        timeout=timeout,
    )

    try:
        if upstream.scheme == "socks5":
            await socks5_client_handshake(
                reader, writer, target_host, target_port, upstream, timeout
            )
            return reader, writer

        # HTTP / HTTPS upstream CONNECT tunnel
        endpoint = format_endpoint(target_host, target_port)
        lines = [
            f"CONNECT {endpoint} HTTP/1.1",
            f"Host: {endpoint}",
            "Proxy-Connection: keep-alive",
        ]
        if upstream.username is not None and upstream.password is not None:
            raw_creds = f"{upstream.username}:{upstream.password}".encode("utf-8")
            token = base64.b64encode(raw_creds).decode("ascii")
            lines.append(f"Proxy-Authorization: Basic {token}")

        writer.write(("\\r\\n".join(lines) + "\\r\\n\\r\\n").encode("latin-1"))
        await writer.drain()

        status_line = await asyncio.wait_for(reader.readline(), timeout=timeout)
        if not status_line:
            raise ConnectionError("Upstream HTTP proxy closed connection")
        status_text = status_line.decode("latin-1").strip()
        parts = status_text.split(" ", 2)
        if len(parts) < 2 or parts[1] != "200":
            raise ConnectionError(f"Upstream HTTP CONNECT rejected: {status_text}")

        # Consume remaining response headers
        await read_http_headers(reader, timeout)
        return reader, writer
    except Exception:
        writer.close()
        try:
            await writer.wait_closed()
        except Exception:
            pass
        raise


async def pipe_stream(
    src: asyncio.StreamReader,
    dst: asyncio.StreamWriter,
) -> int:
    """Copy bytes from src to dst until EOF or error, returning byte count."""
    transferred = 0
    try:
        while True:
            chunk = await src.read(BUFFER_SIZE)
            if not chunk:
                break
            dst.write(chunk)
            await dst.drain()
            transferred += len(chunk)
    except (ConnectionResetError, BrokenPipeError, asyncio.CancelledError, OSError):
        pass
    finally:
        try:
            if dst.can_write_eof():
                dst.write_eof()
        except Exception:
            pass
    return transferred


async def relay_bidirectional(
    client_reader: asyncio.StreamReader,
    client_writer: asyncio.StreamWriter,
    remote_reader: asyncio.StreamReader,
    remote_writer: asyncio.StreamWriter,
) -> int:
    """Relay traffic bidirectionally until both halves finish or one resets."""
    t_up = asyncio.create_task(pipe_stream(client_reader, remote_writer))
    t_down = asyncio.create_task(pipe_stream(remote_reader, client_writer))
    try:
        results = await asyncio.gather(t_up, t_down, return_exceptions=True)
        total = 0
        for res in results:
            if isinstance(res, int):
                total += res
        return total
    finally:
        for task in (t_up, t_down):
            if not task.done():
                task.cancel()
        remote_writer.close()
        try:
            await remote_writer.wait_closed()
        except Exception:
            pass


def log_connection(
    client: str,
    protocol: str,
    destination: str,
    route: str,
    status: str,
    started_at: float,
    total_bytes: int = 0,
) -> None:
    elapsed_ms = int((time.monotonic() - started_at) * 1000)
    logger.info(
        "%s | %-6s | %-30s | %-28s | %-6s | %4dms | %dB",
        client,
        protocol,
        destination,
        route,
        status,
        elapsed_ms,
        total_bytes,
    )


def select_route(pool: UpstreamPool, settings: ProxySettings) -> Tuple[Optional[UpstreamProxy], str, bool]:
    """Return (upstream, route_label, allowed)."""
    upstream = pool.next_upstream()
    if upstream is not None:
        return upstream, upstream.label, True
    if settings.fallback_to_direct:
        return None, "direct", True
    return None, "blocked (no upstream)", False


async def send_http_error(
    writer: asyncio.StreamWriter,
    status: str,
    message: str,
    extra_headers: Optional[List[str]] = None,
) -> None:
    body = f"{status}\\n{message}\\n".encode("utf-8")
    headers = [
        f"HTTP/1.1 {status}",
        "Content-Type: text/plain; charset=utf-8",
        f"Content-Length: {len(body)}",
        "Connection: close",
    ]
    if extra_headers:
        headers.extend(extra_headers)
    payload = ("\\r\\n".join(headers) + "\\r\\n\\r\\n").encode("latin-1") + body
    writer.write(payload)
    await writer.drain()


async def handle_http(
    first_byte: bytes,
    client_reader: asyncio.StreamReader,
    client_writer: asyncio.StreamWriter,
    client_label: str,
    settings: ProxySettings,
    pool: UpstreamPool,
) -> None:
    started_at = time.monotonic()
    rest = await asyncio.wait_for(client_reader.readline(), timeout=settings.timeout)
    request_line = (first_byte + rest).decode("latin-1").rstrip("\\r\\n")
    parts = request_line.split(" ", 2)
    if len(parts) != 3:
        await send_http_error(client_writer, "400 Bad Request", "Malformed HTTP request line.")
        log_connection(client_label, "HTTP", "-", "-", "400", started_at)
        return

    method, target, version = parts
    headers, _ = await read_http_headers(client_reader, settings.timeout)

    if not check_http_basic_auth(headers, settings):
        await send_http_error(
            client_writer,
            "407 Proxy Authentication Required",
            "Valid Proxy-Authorization credentials are required.",
            extra_headers=['Proxy-Authenticate: Basic realm="LocalProxy"'],
        )
        log_connection(client_label, "HTTPS" if method.upper() == "CONNECT" else "HTTP", target, "auth-gate", "407", started_at)
        return

    upstream, route_label, allowed = select_route(pool, settings)
    if not allowed:
        await send_http_error(
            client_writer,
            "502 Bad Gateway",
            "No enabled upstream proxy available and direct fallback is disabled.",
        )
        log_connection(client_label, "HTTPS" if method.upper() == "CONNECT" else "HTTP", target, route_label, "502", started_at)
        return

    # 1) HTTPS / raw TCP tunnel via CONNECT
    if method.upper() == "CONNECT":
        try:
            target_host, target_port = split_host_port(target, 443)
        except ValueError:
            await send_http_error(client_writer, "400 Bad Request", "Invalid CONNECT target.")
            log_connection(client_label, "HTTPS", target, route_label, "400", started_at)
            return

        dest_label = format_endpoint(target_host, target_port)
        try:
            remote_reader, remote_writer = await open_target_connection(
                target_host, target_port, upstream, settings.timeout
            )
        except Exception as exc:
            logger.debug("CONNECT failed for %s via %s: %s", dest_label, route_label, exc)
            await send_http_error(client_writer, "502 Bad Gateway", f"Upstream connection failed: {exc}")
            log_connection(client_label, "HTTPS", dest_label, route_label, "502", started_at)
            return

        client_writer.write(b"HTTP/1.1 200 Connection Established\\r\\n\\r\\n")
        await client_writer.drain()
        total_bytes = await relay_bidirectional(client_reader, client_writer, remote_reader, remote_writer)
        log_connection(client_label, "HTTPS", dest_label, route_label, "200", started_at, total_bytes)
        return

    # 2) Standard HTTP forwarding
    parsed = urlsplit(target)
    if parsed.scheme and parsed.hostname:
        target_host = parsed.hostname
        target_port = parsed.port or (443 if parsed.scheme == "https" else 80)
        origin_path = parsed.path or "/"
        if parsed.query:
            origin_path += f"?{parsed.query}"
    else:
        host_header = ""
        for k, v in headers:
            if k.lower() == "host":
                host_header = v
                break
        if not host_header:
            await send_http_error(client_writer, "400 Bad Request", "Missing Host header.")
            log_connection(client_label, "HTTP", target, route_label, "400", started_at)
            return
        target_host, target_port = split_host_port(host_header, 80)
        origin_path = target or "/"

    dest_label = format_endpoint(target_host, target_port)
    filtered_headers = [
        (k, v)
        for (k, v) in headers
        if k.lower() not in {"proxy-authorization", "proxy-connection", "connection"}
    ]

    try:
        if upstream is not None and upstream.scheme in {"http", "https"}:
            use_ssl = upstream.scheme == "https"
            remote_reader, remote_writer = await asyncio.wait_for(
                asyncio.open_connection(upstream.host, upstream.port, ssl=use_ssl),
                timeout=settings.timeout,
            )
            upstream_target = target if parsed.scheme else f"http://{dest_label}{origin_path}"
            out_lines = [f"{method} {upstream_target} {version}"]
            for k, v in filtered_headers:
                out_lines.append(f"{k}: {v}")
            if upstream.username is not None and upstream.password is not None:
                raw_creds = f"{upstream.username}:{upstream.password}".encode("utf-8")
                token = base64.b64encode(raw_creds).decode("ascii")
                out_lines.append(f"Proxy-Authorization: Basic {token}")
            out_lines.append("Connection: close")
        else:
            remote_reader, remote_writer = await open_target_connection(
                target_host, target_port, upstream, settings.timeout
            )
            out_lines = [f"{method} {origin_path} {version}"]
            for k, v in filtered_headers:
                out_lines.append(f"{k}: {v}")
            out_lines.append("Connection: close")

        remote_writer.write(("\\r\\n".join(out_lines) + "\\r\\n\\r\\n").encode("latin-1"))
        await remote_writer.drain()
    except Exception as exc:
        logger.debug("HTTP forward failed for %s via %s: %s", dest_label, route_label, exc)
        await send_http_error(client_writer, "502 Bad Gateway", f"Upstream connection failed: {exc}")
        log_connection(client_label, "HTTP", dest_label, route_label, "502", started_at)
        return

    total_bytes = await relay_bidirectional(client_reader, client_writer, remote_reader, remote_writer)
    log_connection(client_label, "HTTP", dest_label, route_label, "200", started_at, total_bytes)


async def handle_socks5(
    client_reader: asyncio.StreamReader,
    client_writer: asyncio.StreamWriter,
    client_label: str,
    settings: ProxySettings,
    pool: UpstreamPool,
) -> None:
    started_at = time.monotonic()
    nmethods = (await read_exact(client_reader, 1, settings.timeout))[0]
    methods = await read_exact(client_reader, nmethods, settings.timeout)

    if settings.auth_enabled:
        if 0x02 not in methods:
            client_writer.write(bytes([SOCKS5_VERSION, 0xFF]))
            await client_writer.drain()
            log_connection(client_label, "SOCKS5", "-", "auth-gate", "0x01", started_at)
            return
        client_writer.write(bytes([SOCKS5_VERSION, 0x02]))
        await client_writer.drain()

        # RFC 1929 username/password subnegotiation
        sub_ver = (await read_exact(client_reader, 1, settings.timeout))[0]
        if sub_ver != 0x01:
            client_writer.write(bytes([0x01, 0x01]))
            await client_writer.drain()
            log_connection(client_label, "SOCKS5", "-", "auth-gate", "0x01", started_at)
            return
        ulen = (await read_exact(client_reader, 1, settings.timeout))[0]
        username = (await read_exact(client_reader, ulen, settings.timeout)).decode("utf-8", "replace")
        plen = (await read_exact(client_reader, 1, settings.timeout))[0]
        password = (await read_exact(client_reader, plen, settings.timeout)).decode("utf-8", "replace")

        if not settings.verify_credentials(username, password):
            client_writer.write(bytes([0x01, 0x01]))
            await client_writer.drain()
            log_connection(client_label, "SOCKS5", "-", "auth-gate", "0x01", started_at)
            return
        client_writer.write(bytes([0x01, 0x00]))
        await client_writer.drain()
    else:
        if 0x00 not in methods:
            client_writer.write(bytes([SOCKS5_VERSION, 0xFF]))
            await client_writer.drain()
            log_connection(client_label, "SOCKS5", "-", "auth-gate", "0xFF", started_at)
            return
        client_writer.write(bytes([SOCKS5_VERSION, 0x00]))
        await client_writer.drain()

    ver, cmd, _rsv, atyp = await read_exact(client_reader, 4, settings.timeout)
    if ver != SOCKS5_VERSION:
        return
    if cmd != SOCKS5_CMD_CONNECT:
        client_writer.write(bytes([SOCKS5_VERSION, 0x07, 0x00, 0x01, 0, 0, 0, 0, 0, 0]))
        await client_writer.drain()
        log_connection(client_label, "SOCKS5", "-", "-", "0x07", started_at)
        return

    if atyp == SOCKS5_ATYP_IPV4:
        raw_ip = await read_exact(client_reader, 4, settings.timeout)
        target_host = socket.inet_ntop(socket.AF_INET, raw_ip)
    elif atyp == SOCKS5_ATYP_DOMAIN:
        dlen = (await read_exact(client_reader, 1, settings.timeout))[0]
        target_host = (await read_exact(client_reader, dlen, settings.timeout)).decode("idna")
    elif atyp == SOCKS5_ATYP_IPV6:
        raw_ip = await read_exact(client_reader, 16, settings.timeout)
        target_host = socket.inet_ntop(socket.AF_INET6, raw_ip)
    else:
        client_writer.write(bytes([SOCKS5_VERSION, 0x08, 0x00, 0x01, 0, 0, 0, 0, 0, 0]))
        await client_writer.drain()
        log_connection(client_label, "SOCKS5", "-", "-", "0x08", started_at)
        return

    target_port = struct.unpack("!H", await read_exact(client_reader, 2, settings.timeout))[0]
    dest_label = format_endpoint(target_host, target_port)

    upstream, route_label, allowed = select_route(pool, settings)
    if not allowed:
        client_writer.write(bytes([SOCKS5_VERSION, 0x02, 0x00, 0x01, 0, 0, 0, 0, 0, 0]))
        await client_writer.drain()
        log_connection(client_label, "SOCKS5", dest_label, route_label, "0x02", started_at)
        return

    try:
        remote_reader, remote_writer = await open_target_connection(
            target_host, target_port, upstream, settings.timeout
        )
    except Exception as exc:
        logger.debug("SOCKS5 connect failed for %s via %s: %s", dest_label, route_label, exc)
        client_writer.write(bytes([SOCKS5_VERSION, 0x05, 0x00, 0x01, 0, 0, 0, 0, 0, 0]))
        await client_writer.drain()
        log_connection(client_label, "SOCKS5", dest_label, route_label, "0x05", started_at)
        return

    # Send success reply (bound address 0.0.0.0:0)
    client_writer.write(bytes([SOCKS5_VERSION, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0]))
    await client_writer.drain()
    total_bytes = await relay_bidirectional(client_reader, client_writer, remote_reader, remote_writer)
    log_connection(client_label, "SOCKS5", dest_label, route_label, "200", started_at, total_bytes)


async def handle_client(
    reader: asyncio.StreamReader,
    writer: asyncio.StreamWriter,
    settings: ProxySettings,
    pool: UpstreamPool,
) -> None:
    """Single-port dispatcher: peeks first byte to choose SOCKS5 vs HTTP/HTTPS."""
    peer = writer.get_extra_info("peername")
    client_label = f"{peer[0]}:{peer[1]}" if peer else "unknown"
    try:
        first_byte = await asyncio.wait_for(reader.readexactly(1), timeout=settings.timeout)
        if first_byte == bytes([SOCKS5_VERSION]):
            await handle_socks5(reader, writer, client_label, settings, pool)
        elif first_byte.isalpha():
            await handle_http(first_byte, reader, writer, client_label, settings, pool)
        else:
            logger.warning("%s | UNKN   | unexpected first byte 0x%02x", client_label, first_byte[0])
    except (asyncio.IncompleteReadError, asyncio.TimeoutError):
        pass
    except Exception as exc:
        logger.debug("Client %s session error: %s", client_label, exc)
    finally:
        writer.close()
        try:
            await writer.wait_closed()
        except Exception:
            pass


def load_settings(args: argparse.Namespace) -> ProxySettings:
    """Merge defaults <- JSON config file <- CLI flags."""
    settings = ProxySettings()
    raw_upstreams: List[str] = list(DEFAULT_UPSTREAMS)

    config_path = args.config
    if config_path:
        path_obj = Path(config_path)
        if not path_obj.exists():
            raise FileNotFoundError(f"Config file not found: {path_obj}")
        data = json.loads(path_obj.read_text(encoding="utf-8"))
        settings.config_path = str(path_obj)
        settings.host = str(data.get("host", settings.host))
        settings.port = int(data.get("port", settings.port))
        settings.timeout = float(data.get("timeout_seconds", settings.timeout))
        settings.log_level = str(data.get("log_level", settings.log_level)).upper()
        settings.fallback_to_direct = bool(
            data.get("fallback_to_direct", settings.fallback_to_direct)
        )

        auth_cfg = data.get("auth")
        if isinstance(auth_cfg, dict):
            if auth_cfg.get("enabled"):
                settings.username = str(auth_cfg.get("username", "")) or None
                settings.password = str(auth_cfg.get("password", ""))
            else:
                settings.username = None
                settings.password = None

        if "upstreams" in data and isinstance(data["upstreams"], list):
            raw_upstreams = []
            for entry in data["upstreams"]:
                if isinstance(entry, str):
                    raw_upstreams.append(entry)
                elif isinstance(entry, dict) and entry.get("enabled", True) and entry.get("url"):
                    raw_upstreams.append(str(entry["url"]))

    # CLI flags always override config file & defaults
    if args.host is not None:
        settings.host = args.host
    if args.port is not None:
        settings.port = args.port
    if args.timeout is not None:
        settings.timeout = args.timeout
    if args.log_level is not None:
        settings.log_level = args.log_level.upper()
    if args.no_direct_fallback:
        settings.fallback_to_direct = False
    if args.user is not None:
        settings.username = args.user or None
    if args.password is not None:
        settings.password = args.password
    if args.no_auth:
        settings.username = None
        settings.password = None
    if args.upstream:
        raw_upstreams = list(args.upstream)

    parsed_upstreams: List[UpstreamProxy] = []
    for raw in raw_upstreams:
        try:
            parsed_upstreams.append(UpstreamProxy.parse(raw))
        except ValueError as exc:
            logger.warning("Skipping invalid upstream entry: %s", exc)
    settings.upstreams = parsed_upstreams

    if settings.username and settings.password is None:
        raise ValueError("Username provided without --password.")
    if not (1 <= settings.port <= 65535):
        raise ValueError(f"Port must be 1..65535, got {settings.port}.")

    return settings


def print_banner(settings: ProxySettings) -> None:
    bind_display = format_endpoint(settings.host, settings.port)
    auth_display = (
        f"Enabled (user: {settings.username})"
        if settings.auth_enabled
        else "Disabled (open on bind interface)"
    )
    upstream_display = (
        f"{len(settings.upstreams)} enabled (round-robin rotation)"
        if settings.upstreams
        else "None configured"
    )
    fallback_display = "Enabled (real IP used when no upstream)" if settings.fallback_to_direct else "Disabled (502 when no upstream)"

    print("=" * 66)
    print(f" LocalProxy v{__version__} — Single-Port Asyncio Proxy")
    print("=" * 66)
    print(f" Listening     : {bind_display}")
    print(" Protocols     : Auto-detect HTTP / HTTPS CONNECT / SOCKS5")
    print(f" Authentication: {auth_display}")
    print(f" Upstreams     : {upstream_display}")
    print(f" Direct Fallback: {fallback_display}")
    print(f" Config File   : {settings.config_path or 'Defaults / CLI flags'}")
    print(f" Timeout       : {settings.timeout:.0f}s   |   Log Level: {settings.log_level}")
    print("-" * 66)
    if not is_loopback_host(settings.host):
        print(" WARNING: Bound to a non-loopback address!")
        print(" Only localhost (127.0.0.1) is safe for personal use.")
        print("-" * 66)
    print(" Stop cleanly  : Press Ctrl+C")
    print("=" * 66)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Simple single-port local HTTP/HTTPS/SOCKS5 proxy using asyncio."
    )
    parser.add_argument("--host", default=None, help=f"Bind host (default: {DEFAULT_HOST})")
    parser.add_argument("--port", type=int, default=None, help=f"Bind port (default: {DEFAULT_PORT})")
    parser.add_argument("--user", default=None, help="Username for optional authentication")
    parser.add_argument("--password", default=None, help="Password for optional authentication")
    parser.add_argument("--no-auth", action="store_true", help="Disable authentication")
    parser.add_argument(
        "--config",
        default=None,
        help="Optional path to JSON config file (e.g. proxy_config.json)",
    )
    parser.add_argument(
        "--upstream",
        action="append",
        default=None,
        help="Upstream proxy URL (repeatable for round-robin). Example: socks5://host:1080",
    )
    parser.add_argument(
        "--no-direct-fallback",
        action="store_true",
        help="Return 502 instead of connecting directly if no upstream is enabled",
    )
    parser.add_argument("--timeout", type=float, default=None, help="Socket timeout in seconds")
    parser.add_argument(
        "--log-level",
        choices=["DEBUG", "INFO", "WARNING", "ERROR"],
        default=None,
        help="Logging verbosity",
    )
    parser.add_argument("--version", action="version", version=f"local_proxy {__version__}")
    return parser.parse_args()


async def run_server(settings: ProxySettings) -> None:
    pool = UpstreamPool(settings.upstreams)
    stop_event = asyncio.Event()
    active_tasks: set[asyncio.Task[None]] = set()

    def client_cb(reader: asyncio.StreamReader, writer: asyncio.StreamWriter) -> None:
        task = asyncio.create_task(handle_client(reader, writer, settings, pool))
        active_tasks.add(task)
        task.add_done_callback(active_tasks.discard)

    server = await asyncio.start_server(client_cb, settings.host, settings.port)
    print_banner(settings)

    loop = asyncio.get_running_loop()
    for sig_name in ("SIGINT", "SIGTERM"):
        sig = getattr(signal, sig_name, None)
        if sig is None:
            continue
        try:
            loop.add_signal_handler(sig, stop_event.set)
        except NotImplementedError:
            # Windows fallback relies on KeyboardInterrupt
            pass

    try:
        await stop_event.wait()
    finally:
        logger.info("Shutting down local proxy...")
        server.close()
        await server.wait_closed()
        for task in list(active_tasks):
            task.cancel()
        if active_tasks:
            await asyncio.gather(*active_tasks, return_exceptions=True)
        logger.info("Stopped cleanly.")


def main() -> int:
    args = parse_args()
    try:
        settings = load_settings(args)
    except Exception as exc:
        print(f"Configuration error: {exc}", file=sys.stderr)
        return 2

    logging.basicConfig(
        level=getattr(logging, settings.log_level, logging.INFO),
        format="%(asctime)s | %(levelname)-7s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )

    try:
        asyncio.run(run_server(settings))
    except KeyboardInterrupt:
        print("\\nStopped by user.")
    except OSError as exc:
        print(f"Failed to bind {format_endpoint(settings.host, settings.port)}: {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
`;
}

export function generateReadme(config: ProxyConfig): string {
  const host = config.host || '127.0.0.1';
  const port = config.port;
  const cfgName = config.configFileName.trim() || 'proxy_config.json';
  const authPart =
    config.authEnabled && config.username
      ? `-U "${config.username}:${config.password}" `
      : '';
  const socksAuth =
    config.authEnabled && config.username
      ? `--proxy-user "${config.username}:${config.password}" `
      : '';

  return `# QuietGate — Local Proxy Setup & Installation Guide

**QuietGate** is a simple, clean local proxy for **Windows**, **macOS**, and **Linux**.
It supports HTTP, HTTPS, and SOCKS5 on one local port (\`${host}:${port}\`) with optional password protection and round-robin upstream rotation—using only Python's standard library (zero \`pip install\` required).

## Files in This Folder

- \`local_proxy.py\` — Main proxy script
- \`${cfgName}\` — Editable settings file (host, port, auth, upstream proxies)
- \`setup_and_run.bat\` — One-click launcher for **Windows PC**
- \`Start_LocalProxy.command\` — One-click launcher for **macOS**
- \`start_local_proxy.sh\` — One-click launcher for **Linux**
- \`README.md\` — This installation guide

## How to Install & Run

### Prerequisite
Install **Python 3.9+** from https://www.python.org/downloads/ (on Windows, check **"Add Python to PATH"**).

### Windows PC
1. Right-click \`QuietGate-Setup.zip\` and select **Extract All...**.
2. Open the \`QuietGate-Setup\` folder.
3. Double-click \`setup_and_run.bat\`.
4. Press **Ctrl+C** (or close the window) to stop cleanly.

### macOS
1. Unzip \`QuietGate-Setup.zip\` and open Terminal inside the folder.
2. Run once: \`chmod +x Start_LocalProxy.command\`
3. Double-click \`Start_LocalProxy.command\` (or run \`./Start_LocalProxy.command\`).
4. Press **Ctrl+C** to stop cleanly.

### Linux
1. Run \`unzip QuietGate-Setup.zip && cd QuietGate-Setup\`
2. Run once: \`chmod +x start_local_proxy.sh\`
3. Run \`./start_local_proxy.sh\`
4. Press **Ctrl+C** to stop cleanly.

### Manual Command (Any OS)
\`\`\`bash
# Run with explicit flags
${buildCliCommand(config)}

# Or run using your JSON config file
python3 local_proxy.py --config ${cfgName}
\`\`\`

## Quick Verification Tests

\`\`\`bash
# Test HTTP
curl -v ${authPart}-x http://${host}:${port} http://httpbin.org/ip

# Test HTTPS (CONNECT tunnel)
curl -v ${authPart}-x http://${host}:${port} https://api.ipify.org?format=json

# Test SOCKS5 (with remote DNS via socks5h://)
curl -v ${socksAuth}--proxy socks5h://${host}:${port} https://api.ipify.org?format=json
\`\`\`

## Browser & System Setup

- **Chrome / Edge**: \`chrome --proxy-server="http://${host}:${port}"\` (or \`socks5://${host}:${port}\`)
- **Firefox**: Settings → General → Network Settings → Manual proxy → Host \`${host}\`, Port \`${port}\`
- **Windows**: Settings → Network & Internet → Proxy → Manual proxy setup → \`${host}\` / \`${port}\`
- **macOS**: System Settings → Network → Details → Proxies → \`${host}\` / \`${port}\`

## Important Safety Notes

- **Bind to localhost only (\`127.0.0.1\`)**: Never expose this proxy to \`0.0.0.0\` on untrusted Wi-Fi or the internet.
- **Masking your IP requires an upstream proxy**: Open \`${cfgName}\` and replace sample URLs under \`"upstreams"\` with real HTTP, HTTPS, or SOCKS5 proxies you own or trust.
- **No TLS interception or UDP relay**: HTTPS traffic passes through encrypted end-to-end; SOCKS5 handles TCP \`CONNECT\` only.
`;
}
