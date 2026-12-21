import JSZip from 'jszip';
import { ProxyConfig } from '../types';
import {
  generateJsonConfig,
  generatePythonProxy,
  generateReadme,
} from '../generators/pythonProxy';
import { generateLauncherScript } from '../generators/installers';

export const PACKAGE_FOLDER_NAME = 'QuietGate-Setup';
export const PACKAGE_ZIP_FILENAME = 'QuietGate-Setup.zip';

/**
 * Generates and downloads the complete QuietGate-Setup folder as a single ZIP archive.
 */
export async function downloadQuietGateZip(config: ProxyConfig): Promise<void> {
  const zip = new JSZip();
  const folder = zip.folder(PACKAGE_FOLDER_NAME);
  if (!folder) {
    throw new Error('Could not create ZIP folder.');
  }

  const configFilename = config.configFileName.trim() || 'proxy_config.json';

  folder.file('local_proxy.py', generatePythonProxy(config));
  folder.file(configFilename, generateJsonConfig(config));
  folder.file('setup_and_run.bat', generateLauncherScript('windows', config));
  folder.file('Start_LocalProxy.command', generateLauncherScript('macos', config), {
    unixPermissions: '755',
  });
  folder.file('start_local_proxy.sh', generateLauncherScript('linux', config), {
    unixPermissions: '755',
  });
  folder.file('README.md', generateReadme(config));

  const blob = await zip.generateAsync({ type: 'blob', platform: 'UNIX' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = PACKAGE_ZIP_FILENAME;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
