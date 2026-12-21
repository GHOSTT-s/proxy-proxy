# QuietGate — Local Proxy Setup & Installation Guide

**QuietGate** is a simple, clean local proxy designed for personal use on **Windows**, **macOS**, and **Linux**. It routes HTTP, HTTPS, and SOCKS5 traffic through a single local port (`127.0.0.1:8080` by default) with optional password protection and round-robin upstream rotation—with zero extra packages to install.

---

## What's Inside This Folder

When you download **`QuietGate-Setup.zip`** from the app and unzip it, you will get:

- `local_proxy.py` — The local proxy program (HTTP, HTTPS, and SOCKS5 on one port)
- `proxy_config.json` — Editable settings file (host, port, auth, and upstream proxies)
- `setup_and_run.bat` — One-click launcher for **Windows PC**
- `Start_LocalProxy.command` — One-click launcher for **macOS**
- `start_local_proxy.sh` — One-click launcher for **Linux**
- `README.md` — This installation and usage guide

---

## Requirements

- **Python 3.9 or newer** (standard library only — no `pip install` needed).
  - Download Python from [https://www.python.org/downloads/](https://www.python.org/downloads/)
  - On **Windows**, make sure to check **"Add Python to PATH"** during installation.

---

## How to Install & Run on Any PC

### Windows PC
1. Right-click **`QuietGate-Setup.zip`** and choose **Extract All...**.
2. Open the extracted **`QuietGate-Setup`** folder.
3. Double-click **`setup_and_run.bat`**.
   - A terminal window will verify Python, load `proxy_config.json`, and show a clear startup message.
4. Keep the window open while using the proxy. Press **`Ctrl+C`** (or close the window) to stop.

### macOS
1. Double-click **`QuietGate-Setup.zip`** to unzip it into **`QuietGate-Setup`**.
2. Open **Terminal**, navigate to the folder, and run this once:
   ```bash
   chmod +x Start_LocalProxy.command
   ```
3. Double-click **`Start_LocalProxy.command`** (or run `./Start_LocalProxy.command`).
4. Press **`Ctrl+C`** in Terminal to stop cleanly.

### Linux
1. Unzip the folder:
   ```bash
   unzip QuietGate-Setup.zip
   cd QuietGate-Setup
   ```
2. Make the launcher executable once:
   ```bash
   chmod +x start_local_proxy.sh
   ```
3. Start QuietGate:
   ```bash
   ./start_local_proxy.sh
   ```
4. Press **`Ctrl+C`** to stop cleanly.

### Manual Command (Any OS)
```bash
python3 local_proxy.py --port 8080 --user admin --password mypass
```
Or load your JSON configuration directly:
```bash
python3 local_proxy.py --config proxy_config.json
```

---

## How to Test It

Open a second terminal while QuietGate is running and run:

```bash
# Test HTTP
curl -v -U admin:mypass -x http://127.0.0.1:8080 http://httpbin.org/ip

# Test HTTPS
curl -v -U admin:mypass -x http://127.0.0.1:8080 https://api.ipify.org?format=json

# Test SOCKS5 (with remote DNS)
curl -v --proxy-user admin:mypass --proxy socks5h://127.0.0.1:8080 https://api.ipify.org?format=json
```

*(If you disabled authentication in `proxy_config.json`, omit `-U` / `--proxy-user`.)*

---

## Connecting Your Browser or Computer

- **Chrome / Edge**:
  ```bash
  chrome --proxy-server="http://127.0.0.1:8080"
  # Or SOCKS5 on the same port:
  chrome --proxy-server="socks5://127.0.0.1:8080"
  ```
- **Firefox**:
  1. Go to **Settings → General → Network Settings → Settings**.
  2. Choose **Manual proxy configuration**.
  3. Enter Host `127.0.0.1` and Port `8080` (check **Also use this proxy for HTTPS** or use **SOCKS v5** + **Proxy DNS when using SOCKS v5**).
- **Windows System Proxy**:
  **Settings → Network & Internet → Proxy → Manual proxy setup** → enter `127.0.0.1` and `8080` (remember to turn it off when you stop QuietGate).
- **macOS System Proxy**:
  **System Settings → Network → your connection → Details → Proxies** → enable Web Proxy / Secure Web Proxy / SOCKS Proxy with `127.0.0.1:8080`.

---

## Masking Your IP with Upstream Proxies

Running QuietGate alone routes traffic through your own network connection. To mask your real public IP, open `proxy_config.json` and replace the example URLs under `"upstreams"` with real HTTP, HTTPS, or SOCKS5 proxies you own or subscribe to. Enabled entries rotate automatically in **round-robin** order.

---

## Running the Web Console Locally (Optional)

If you want to run the QuietGate companion web app from this repository:

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

---

## Important Safety Notes

- **Keep `127.0.0.1` as the host** so only apps on your own computer can connect.
- **Avoid exposing the proxy on public Wi-Fi or the internet** (`0.0.0.0`), because HTTP Basic and SOCKS5 passwords are sent unencrypted between client and proxy.
- **No TLS decryption**: HTTPS traffic passes through encrypted end-to-end.
- **TCP only**: SOCKS5 supports TCP connections (`CONNECT`).
