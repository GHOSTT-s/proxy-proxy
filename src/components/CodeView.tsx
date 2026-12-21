import React, { useMemo, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { ProxyConfig } from '../types';
import {
  generateJsonConfig,
  generatePythonProxy,
  generateReadme,
} from '../generators/pythonProxy';
import { copyToClipboard, downloadTextFile } from '../utils/clipboard';
import { downloadQuietGateZip, PACKAGE_ZIP_FILENAME } from '../utils/zipBundle';
import { CodeLanguage, highlightLine } from '../utils/highlight';

interface CodeViewProps {
  config: ProxyConfig;
  onNotify: (message: string) => void;
}

type FileTab = 'python' | 'json' | 'readme';

export const CodeView: React.FC<CodeViewProps> = ({ config, onNotify }) => {
  const [activeTab, setActiveTab] = useState<FileTab>('python');
  const [copied, setCopied] = useState(false);

  const jsonFilename = config.configFileName.trim() || 'proxy_config.json';

  const files = useMemo(
    () => ({
      python: {
        filename: 'local_proxy.py',
        language: 'python' as CodeLanguage,
        mime: 'text/x-python;charset=utf-8',
        content: generatePythonProxy(config),
      },
      json: {
        filename: jsonFilename,
        language: 'json' as CodeLanguage,
        mime: 'application/json;charset=utf-8',
        content: generateJsonConfig(config),
      },
      readme: {
        filename: 'README.md',
        language: 'markdown' as CodeLanguage,
        mime: 'text/markdown;charset=utf-8',
        content: generateReadme(config),
      },
    }),
    [config, jsonFilename]
  );

  const current = files[activeTab];
  const lines = useMemo(() => current.content.split('\n'), [current.content]);

  const handleCopy = async () => {
    const ok = await copyToClipboard(current.content);
    if (ok) {
      setCopied(true);
      onNotify(`Copied ${current.filename}`);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownloadCurrent = () => {
    downloadTextFile(current.filename, current.content, current.mime);
    onNotify(`Downloaded ${current.filename}`);
  };

  const handleDownloadBundle = async () => {
    try {
      await downloadQuietGateZip(config);
      onNotify(`Downloaded ${PACKAGE_ZIP_FILENAME}`);
    } catch {
      onNotify('Could not create ZIP folder');
    }
  };

  return (
    <div className="space-y-6 animate-fade-slide">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="space-y-1.5 max-w-2xl">
          <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
            Generated Source Files
          </h1>
          <p className="text-sm text-[#94A3B8] leading-relaxed">
            Complete, runnable Python 3.9+ standard-library code synced directly with your Builder settings. Save these files in the same folder on your computer.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadBundle}
          className="inline-flex items-center gap-2 rounded-lg border border-[#1F2937] bg-[#111827] px-4 py-2 text-xs font-medium text-[#F1F5F9] hover:border-[#38BDF8]/50 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-[#38BDF8]" />
          Download QuietGate Folder (.zip)
        </button>
      </div>

      {/* Code panel */}
      <section className="rounded-xl border border-[#1F2937] bg-[#090D14] overflow-hidden">
        {/* File tab bar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between px-4 py-3 bg-[#111827] border-b border-[#1F2937]">
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'python', label: 'local_proxy.py' },
                { id: 'json', label: jsonFilename },
                { id: 'readme', label: 'README.md' },
              ] as Array<{ id: FileTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-mono transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-[#161F31] text-[#38BDF8]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-xs text-[#64748B] mr-1 whitespace-nowrap">
              {lines.length} lines
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#1F2937] bg-[#0E1420] px-3 py-1.5 text-xs font-medium text-[#E2E8F0] hover:border-[#2B374A] transition-colors whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#22C55E]" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadCurrent}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#38BDF8] px-3 py-1.5 text-xs font-medium text-[#0B0F17] hover:bg-[#7DD3FC] transition-colors whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>
          </div>
        </div>

        {/* Syntax-highlighted lines */}
        <div className="max-h-[620px] overflow-auto">
          <pre className="py-4 text-xs font-mono leading-[1.65] min-w-max">
            <code>
              {lines.map((line, index) => (
                <div
                  key={index}
                  className="flex hover:bg-[#111827]/70 px-4"
                >
                  <span
                    aria-hidden="true"
                    className="select-none w-10 pr-4 text-right text-[#475569] shrink-0"
                  >
                    {index + 1}
                  </span>
                  <span className="whitespace-pre">{highlightLine(line, current.language)}</span>
                </div>
              ))}
            </code>
          </pre>
        </div>
      </section>
    </div>
  );
};
