import React, { useState, useEffect, useMemo } from 'react';
import {
  FileText,
  Folder,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  Download,
  Copy,
  Check,
  Code2,
  FileCode,
  FileSpreadsheet,
  FileCheck,
  File,
  Search,
  ExternalLink,
  Sparkles,
  Info,
  Layers,
  Terminal,
  FileJson,
  FileType as FileTypeIcon
} from 'lucide-react';
import { SubmissionFile, ZipTreeNode } from '../../types/submission';
import { parseZipFileToTree } from '../../services/mockSubmissionService';
import SubmissionService from '../../services/submission.service';

/* ==========================================================================
   PROPS INTERFACE
   ========================================================================== */

export interface SubmissionFileViewerProps {
  file: SubmissionFile | null | undefined;
  submissionId?: string;
  onAiAnnotate?: () => void;
  showAiAnnotationBanner?: boolean;
  onCloseAiAnnotationBanner?: () => void;
  className?: string;
}

/* ==========================================================================
   HELPER: FILE EXTENSION ICON MAPPING
   ========================================================================== */

function getFileIcon(extension?: string) {
  const ext = extension?.toLowerCase();
  switch (ext) {
    case 'ts':
    case 'tsx':
      return <FileCode size={15} className="text-blue-500 shrink-0" />;
    case 'js':
    case 'jsx':
      return <FileCode size={15} className="text-amber-500 shrink-0" />;
    case 'json':
      return <FileJson size={15} className="text-emerald-500 shrink-0" />;
    case 'py':
      return <Terminal size={15} className="text-cyan-500 shrink-0" />;
    case 'java':
      return <FileCode size={15} className="text-orange-500 shrink-0" />;
    case 'html':
    case 'xml':
      return <Code2 size={15} className="text-rose-500 shrink-0" />;
    case 'css':
    case 'scss':
      return <FileTypeIcon size={15} className="text-purple-500 shrink-0" />;
    case 'md':
    case 'txt':
      return <FileText size={15} className="text-slate-500 shrink-0" />;
    case 'pdf':
      return <FileText size={15} className="text-red-500 shrink-0" />;
    case 'xlsx':
    case 'xls':
    case 'csv':
      return <FileSpreadsheet size={15} className="text-green-600 shrink-0" />;
    default:
      return <File size={15} className="text-slate-400 shrink-0" />;
  }
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

/* ==========================================================================
   HELPER: BUILD & SORT GITHUB-STYLE FILE TREE
   ========================================================================== */

function sortTreeNodes(nodes: ZipTreeNode[]): ZipTreeNode[] {
  nodes.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  for (const node of nodes) {
    if (node.type === 'folder' && node.children) {
      sortTreeNodes(node.children);
    }
  }
  return nodes;
}

export function buildFileTree(nodes: ZipTreeNode[]): ZipTreeNode[] {
  if (!nodes || nodes.length === 0) return [];

  // Thu thập toàn bộ file lá (kể cả trường hợp input bị phẳng hoặc lồng sẵn)
  const leafFiles: ZipTreeNode[] = [];
  const collectFiles = (list: ZipTreeNode[]) => {
    for (const item of list) {
      if (item.type === 'folder' && item.children && item.children.length > 0) {
        collectFiles(item.children);
      } else if (item.type === 'file') {
        leafFiles.push(item);
      }
    }
  };
  collectFiles(nodes);

  const rootNodes: ZipTreeNode[] = [];
  const folderMap: Record<string, ZipTreeNode> = {};

  const ensureFolder = (folderPath: string, folderName: string, parentPath: string | null): ZipTreeNode => {
    if (folderMap[folderPath]) return folderMap[folderPath];
    const folderNode: ZipTreeNode = {
      id: `node-${folderPath.replace(/[^a-zA-Z0-9]/g, '-')}`,
      name: folderName,
      path: folderPath,
      type: 'folder',
      children: []
    };
    folderMap[folderPath] = folderNode;
    if (!parentPath) {
      rootNodes.push(folderNode);
    } else {
      const parentParts = parentPath.split('/');
      const parentNode = ensureFolder(
        parentPath,
        parentParts[parentParts.length - 1],
        parentParts.length > 1 ? parentParts.slice(0, -1).join('/') : null
      );
      parentNode.children!.push(folderNode);
    }
    return folderNode;
  };

  for (const fileNode of leafFiles) {
    const rawPath = (fileNode.path || fileNode.name || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    if (!rawPath || rawPath.endsWith('/')) continue;

    const parts = rawPath.split('/').filter(Boolean);
    if (parts.length === 0) continue;
    if (parts.some((p) => p === '__MACOSX' || p === '.DS_Store')) continue;

    const fileName = parts[parts.length - 1];
    const extension =
      fileNode.extension ||
      (fileName.includes('.') ? fileName.split('.').pop()?.toLowerCase() || '' : '');

    const normalizedFile: ZipTreeNode = {
      ...fileNode,
      id: fileNode.id || `node-${rawPath.replace(/[^a-zA-Z0-9]/g, '-')}`,
      name: fileName,
      path: rawPath,
      type: 'file',
      extension
    };

    if (parts.length === 1) {
      rootNodes.push(normalizedFile);
    } else {
      const parentPath = parts.slice(0, -1).join('/');
      const parentFolder = ensureFolder(
        parentPath,
        parts[parts.length - 2],
        parts.length > 2 ? parts.slice(0, -2).join('/') : null
      );
      parentFolder.children!.push(normalizedFile);
    }
  }

  return sortTreeNodes(rootNodes);
}

export function getDefaultExpandedFolderPaths(
  nodes: ZipTreeNode[],
  selectedFile: ZipTreeNode | null
): Set<string> {
  const expanded = new Set<string>();
  // Mở sẵn các thư mục cấp gốc
  for (const node of nodes) {
    if (node.type === 'folder') {
      expanded.add(node.path);
    }
  }
  // Mở sẵn toàn bộ nhánh cha của file đang chọn
  if (selectedFile?.path) {
    const parts = selectedFile.path.split('/').filter(Boolean);
    for (let i = 1; i < parts.length; i++) {
      expanded.add(parts.slice(0, i).join('/'));
    }
  }
  return expanded;
}

/* ==========================================================================
   MAIN COMPONENT: SubmissionFileViewer
   ========================================================================== */

export default function SubmissionFileViewer({
  file,
  submissionId,
  onAiAnnotate,
  showAiAnnotationBanner = false,
  onCloseAiAnnotationBanner,
  className = ''
}: SubmissionFileViewerProps) {
  const initialTree = useMemo(() => {
    if (!file) return [];
    const isZip = file.fileType === 'zip' || file.name.toLowerCase().endsWith('.zip');
    if (isZip && file.extractedTree && file.extractedTree.length > 0) {
      return buildFileTree(file.extractedTree);
    }
    return [];
  }, [file]);

  // Tree state for ZIP files
  const [treeNodes, setTreeNodes] = useState<ZipTreeNode[]>(initialTree);
  const [isLoadingZip, setIsLoadingZip] = useState(false);
  const [selectedFile, setSelectedFile] = useState<ZipTreeNode | null>(() => findFirstCodeFile(initialTree));
  const [expandedFolderPaths, setExpandedFolderPaths] = useState<Set<string>>(() =>
    getDefaultExpandedFolderPaths(initialTree, findFirstCodeFile(initialTree))
  );
  const [searchFilter, setSearchFilter] = useState('');
  const [hasCopied, setHasCopied] = useState(false);
  const [dynamicTextContent, setDynamicTextContent] = useState<string | null>(null);

  // Parse zip file or load text on mount or file change
  useEffect(() => {
    if (!file) {
      setTreeNodes([]);
      setSelectedFile(null);
      setExpandedFolderPaths(new Set());
      setDynamicTextContent(null);
      return;
    }

    const isZip = file.fileType === 'zip' || file.name.toLowerCase().endsWith('.zip');
    const isCode = file.fileType === 'code' || /\.(ts|tsx|js|jsx|py|java|cpp|c|cs|html|css|json|md|txt|sql|xml|yml|yaml)$/i.test(file.name);

    const applyZipTree = (rawNodes: ZipTreeNode[]) => {
      const builtTree = buildFileTree(rawNodes || []);
      const firstFile = findFirstCodeFile(builtTree);
      setTreeNodes(builtTree);
      setSelectedFile(firstFile || null);
      setExpandedFolderPaths(getDefaultExpandedFolderPaths(builtTree, firstFile));
    };

    if (isZip) {
      if (file.extractedTree && file.extractedTree.length > 0) {
        applyZipTree(file.extractedTree);
      } else if (file.rawFile) {
        setIsLoadingZip(true);
        parseZipFileToTree(file.rawFile)
          .then((nodes) => applyZipTree(nodes || []))
          .catch((err) => {
            console.warn('Error parsing rawFile ZIP:', err);
            setTreeNodes([]);
            setSelectedFile(null);
            setExpandedFolderPaths(new Set());
          })
          .finally(() => setIsLoadingZip(false));
      } else if (file.url) {
        setIsLoadingZip(true);
        fetch(file.url)
          .then((res) => {
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            return res.blob();
          })
          .then((blob) => parseZipFileToTree(blob))
          .then((nodes) => applyZipTree(nodes || []))
          .catch((err) => {
            console.warn('Could not fetch or parse ZIP from file.url:', err);
            setTreeNodes([]);
            setSelectedFile(null);
            setExpandedFolderPaths(new Set());
          })
          .finally(() => setIsLoadingZip(false));
      } else {
        setTreeNodes([]);
        setSelectedFile(null);
        setExpandedFolderPaths(new Set());
      }
    } else if (isCode) {
      if (file.textContent) {
        setDynamicTextContent(file.textContent);
      } else if (submissionId) {
        SubmissionService.getSubmissionFileContent(submissionId, (file as any)?.id)
          .then((res: any) => {
            const content = res?.data?.content || res?.content;
            if (content) {
              setDynamicTextContent(content);
            } else if (file.url) {
              fetch(file.url)
                .then((r) => r.text())
                .then((text) => setDynamicTextContent(text))
                .catch((err) => console.warn('Could not fetch code text from file.url:', err));
            }
          })
          .catch((err: any) => {
            console.warn('[SubmissionFileViewer] Backend proxy fetch failed, trying url fallback:', err);
            if (file.url) {
              fetch(file.url)
                .then((res) => res.text())
                .then((text) => setDynamicTextContent(text))
                .catch((uErr) => console.warn('Could not fetch code text from file.url:', uErr));
            }
          });
      } else if (file.url) {
        fetch(file.url)
          .then((res) => res.text())
          .then((text) => setDynamicTextContent(text))
          .catch((err) => console.warn('Could not fetch code text from file.url:', err));
      }
    }
  }, [file, submissionId]);

  // Tìm file code đầu tiên trong cây thư mục để preview mặc định
  function findFirstCodeFile(nodes: ZipTreeNode[]): ZipTreeNode | null {
    for (const node of nodes) {
      if (node.type === 'file') return node;
      if (node.children) {
        const found = findFirstCodeFile(node.children);
        if (found) return found;
      }
    }
    return null;
  }

  // Toggle thư mục mở/đóng
  const toggleFolder = (path: string) => {
    setExpandedFolderPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  // Sao chép code
  const handleCopyCode = (content?: string) => {
    if (!content) return;
    navigator.clipboard.writeText(content);
    setHasCopied(true);
    setTimeout(() => setHasCopied(false), 2000);
  };

  // Download handler
  const handleDownload = () => {
    if (!file) return;
    if (file.url) {
      const link = document.createElement('a');
      link.href = file.url;
      link.download = file.name;
      link.target = '_blank';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } else {
      alert(`Đang tải file gốc: ${file.name}`);
    }
  };

  // =========================================================================
  // CASE 1: EMPTY STATE / NO FILE ATTACHED
  // =========================================================================
  if (!file) {
    return (
      <div className={`flex-1 flex flex-col items-center justify-center bg-white p-8 text-center text-slate-500 ${className}`}>
        <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center mb-3 text-slate-400">
          <FileText size={32} />
        </div>
        <h3 className="text-sm font-bold text-slate-700">Chưa có bài nộp nào</h3>
        <p className="text-xs text-slate-400 mt-1 max-w-sm">
          Sinh viên chưa đính kèm tệp tin mã nguồn hoặc báo cáo cho bài tập này.
        </p>
      </div>
    );
  }

  // =========================================================================
  // CASE 2: PDF PREVIEW
  // =========================================================================
  if (file.fileType === 'pdf' || file.name.endsWith('.pdf')) {
    return (
      <div className={`flex-1 min-h-0 flex flex-col bg-white overflow-hidden ${className}`}>
        {/* Header bar */}
        <div className="h-12 border-b border-slate-200 px-5 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-2 font-bold text-xs text-slate-800">
            <FileText size={16} className="text-rose-500" />
            <span>{file.name}</span>
            <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded font-mono font-medium">
              {formatBytes(file.size)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition cursor-pointer"
            >
              <Download size={13} className="text-slate-500" />
              <span>Download Original File</span>
            </button>
            <a
              href={file.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-bold hover:bg-indigo-100 transition cursor-pointer"
            >
              <ExternalLink size={13} />
              <span>Mở tab mới</span>
            </a>
          </div>
        </div>

        {/* Embedded PDF Viewer */}
        <div className="flex-1 w-full h-full bg-slate-100 p-2">
          <iframe
            src={file.url}
            title={file.name}
            className="w-full h-full border-0 rounded-lg shadow-inner bg-white"
          />
        </div>
      </div>
    );
  }

  // =========================================================================
  // CASE 3: ZIP ARCHIVE -> GITHUB-STYLE FILE TREE HIERARCHY
  // =========================================================================
  if (file.fileType === 'zip' || file.name.endsWith('.zip')) {
    const codeLines = selectedFile?.content ? selectedFile.content.split('\n') : ['// Chọn một file trong cây thư mục bên trái để xem nội dung'];

    return (
      <div className={`flex-1 min-h-0 w-full max-w-full flex flex-col bg-white overflow-hidden ${className}`}>
        {/* Top Action Bar */}
        <div className="h-12 border-b border-slate-200 px-5 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-2 font-bold text-xs text-slate-800">
            <FolderOpen size={16} className="text-indigo-600" />
            <span>{file.name}</span>
            <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded font-mono font-medium">
              {formatBytes(file.size)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition cursor-pointer"
            >
              <Download size={13} className="text-slate-500" />
              <span>Download ZIP</span>
            </button>
          </div>
        </div>

        {/* AI Annotation Floating Alert (if active) */}
        {showAiAnnotationBanner && (
          <div className="bg-purple-50 border-b border-purple-200 px-5 py-2.5 flex items-center justify-between text-xs text-purple-900 transition">
            <div className="flex items-center gap-2">
              <Sparkles size={14} className="text-purple-600 shrink-0" />
              <span>
                <strong>AI Code Annotate:</strong> Phát hiện các đoạn mã tương thích với lời khai của sinh viên (Authentication Middleware, Security Token Service, và Data Storage Provider).
              </span>
            </div>
            {onCloseAiAnnotationBanner && (
              <button
                type="button"
                onClick={onCloseAiAnnotationBanner}
                className="text-purple-400 hover:text-purple-700 text-xs font-bold ml-2 cursor-pointer"
              >
                Đóng
              </button>
            )}
          </div>
        )}

        {/* Body Split Pane: Left = GitHub File Tree | Right = Code Preview */}
        <div className="flex-1 min-h-0 flex overflow-hidden min-w-0">
          {/* CỘT TRÁI CON: FILE TREE VIEW (GITHUB STYLE) */}
          <aside className="w-64 border-r border-slate-200 bg-slate-50/70 flex flex-col min-h-0 shrink-0 select-none">
            {/* Search filter in tree */}
            <div className="p-2 border-b border-slate-200 bg-white">
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Filter files..."
                  value={searchFilter}
                  onChange={(e) => setSearchFilter(e.target.value)}
                  className="w-full text-xs pl-7 pr-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-indigo-500 text-slate-700"
                />
              </div>
            </div>

            {/* Tree nodes list */}
            <div className="flex-1 min-h-0 overflow-y-auto custom-scroll p-1.5 pb-8 text-xs">
              {isLoadingZip ? (
                <div className="p-4 text-center text-slate-400 text-xs">
                  Đang giải nén cấu trúc file...
                </div>
              ) : treeNodes.length === 0 ? (
                <div className="p-4 text-center text-slate-400 text-xs">
                  Không tìm thấy file nào trong thư mục.
                </div>
              ) : searchFilter.trim() && !hasMatchingChild(treeNodes, searchFilter.trim()) ? (
                <div className="p-4 text-center text-slate-400 text-xs">
                  Không tìm thấy file phù hợp với "{searchFilter.trim()}".
                </div>
              ) : (
                treeNodes.map((node) => (
                  <TreeNodeItem
                    key={node.id}
                    node={node}
                    level={0}
                    expandedPaths={expandedFolderPaths}
                    onToggleFolder={toggleFolder}
                    selectedFile={selectedFile}
                    onSelectFile={setSelectedFile}
                    filterText={searchFilter}
                  />
                ))
              )}
            </div>
          </aside>

          {/* CỘT PHẢI CON: CODE CONTENT VIEWER */}
          <div className="flex-1 min-h-0 flex flex-col bg-white overflow-hidden min-w-0">
            {/* Selected File Breadcrumb Bar */}
            <div className="h-9 border-b border-slate-200 px-4 flex items-center justify-between bg-slate-50/50 text-xs shrink-0">
              <div className="flex items-center gap-1.5 text-slate-600 font-mono text-[11px] truncate">
                {selectedFile ? (
                  <>
                    {getFileIcon(selectedFile.extension)}
                    <span className="font-semibold text-slate-800">{selectedFile.path}</span>
                    {selectedFile.size && (
                      <span className="text-slate-400 ml-1">({formatBytes(selectedFile.size)})</span>
                    )}
                  </>
                ) : (
                  <span className="text-slate-400">Chưa chọn file</span>
                )}
              </div>

              {selectedFile?.content && (
                <button
                  type="button"
                  onClick={() => handleCopyCode(selectedFile.content)}
                  className="flex items-center gap-1 text-[11px] text-slate-500 hover:text-indigo-600 px-2 py-1 rounded hover:bg-slate-100 transition cursor-pointer"
                  title="Sao chép nội dung file"
                >
                  {hasCopied ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                  <span>{hasCopied ? 'Copied!' : 'Copy'}</span>
                </button>
              )}
            </div>

            {/* Code Lines Display */}
            <div className="w-full max-w-full min-w-0 flex-1 overflow-auto custom-scroll p-4 pb-12 font-mono text-xs text-slate-700 bg-white leading-relaxed select-text">
              <div className="w-max min-w-full">
                {codeLines.map((line, idx) => {
                  const lineNum = idx + 1;
                  const isAnnotated =
                    line.includes('AI Declaration') ||
                    line.includes('RedisTokenBlacklistService') ||
                    line.includes('IStorageProvider');

                  return (
                    <div
                      key={lineNum}
                      className={`flex gap-3 px-1.5 py-0.5 rounded transition ${
                        isAnnotated
                          ? 'bg-purple-50/80 border-l-2 border-purple-500 text-purple-950 font-medium'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <span className="text-slate-400 select-none w-8 text-right shrink-0 font-mono text-[11px]">
                        {lineNum}
                      </span>
                      <span className="whitespace-pre flex-1 min-w-0">{line || ' '}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // CASE 4: SINGLE CODE / TEXT FILE PREVIEW
  // =========================================================================
  const effectiveContent = dynamicTextContent || file.textContent || '// Could not load text content.';
  const textLines = effectiveContent.split('\n');

  return (
    <div className={`flex-1 min-h-0 w-full max-w-full flex flex-col bg-white overflow-hidden ${className}`}>
      {/* Header bar */}
      <div className="h-12 border-b border-slate-200 px-5 flex items-center justify-between bg-white shrink-0">
        <div className="flex items-center gap-2 font-bold text-xs text-slate-800">
          <FileCode size={16} className="text-indigo-600" />
          <span>{file.name}</span>
          <span className="text-[10px] bg-slate-100 text-slate-500 px-2 py-0.5 rounded font-mono font-medium">
            {formatBytes(file.size)}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition cursor-pointer"
          >
            <Download size={13} className="text-slate-500" />
            <span>Download</span>
          </button>
        </div>
      </div>

      {/* Code Text Content */}
      <div className="w-full max-w-full min-w-0 flex-1 overflow-auto custom-scroll p-5 pb-12 font-mono text-xs text-slate-700 bg-white leading-relaxed select-text">
        <div className="w-max min-w-full">
          {textLines.map((line, idx) => (
            <div key={idx + 1} className="flex gap-4 hover:bg-slate-50 px-1 py-0.5 rounded">
              <span className="text-slate-400 select-none w-8 text-right shrink-0">{idx + 1}</span>
              <span className="whitespace-pre flex-1 min-w-0">{line || ' '}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   SUB-COMPONENT: Recursive TreeNodeItem (GitHub-style Hierarchy)
   ========================================================================== */

interface TreeNodeItemProps {
  node: ZipTreeNode;
  level: number;
  expandedPaths: Set<string>;
  onToggleFolder: (path: string) => void;
  selectedFile: ZipTreeNode | null;
  onSelectFile: (node: ZipTreeNode) => void;
  filterText: string;
}

function TreeNodeItem({
  node,
  level,
  expandedPaths,
  onToggleFolder,
  selectedFile,
  onSelectFile,
  filterText
}: TreeNodeItemProps) {
  const isFolder = node.type === 'folder';
  const trimmedFilter = filterText.trim().toLowerCase();
  const hasMatchingDescendant = Boolean(
    trimmedFilter && node.children && hasMatchingChild(node.children, trimmedFilter)
  );
  // Khi đang gõ Filter files..., tự động mở toàn bộ thư mục chứa tệp khớp từ khóa
  const isExpanded = trimmedFilter
    ? hasMatchingDescendant || expandedPaths.has(node.path)
    : expandedPaths.has(node.path);
  const isSelected = selectedFile?.path === node.path;

  // Filter logic: khớp tên file/thư mục hoặc đường dẫn, hoặc có nhánh con khớp
  const matchesFilter = trimmedFilter
    ? node.name.toLowerCase().includes(trimmedFilter) ||
      node.path.toLowerCase().includes(trimmedFilter) ||
      hasMatchingDescendant
    : true;

  if (!matchesFilter) return null;

  return (
    <div className="select-none">
      <div
        onClick={() => {
          if (isFolder) {
            onToggleFolder(node.path);
          } else {
            onSelectFile(node);
          }
        }}
        style={{ paddingLeft: `${level * 14 + 8}px` }}
        className={`flex items-center gap-1.5 py-1 px-2 rounded-md cursor-pointer transition text-xs font-mono truncate ${
          isSelected
            ? 'bg-indigo-50 text-indigo-700 font-bold border-l-2 border-indigo-600'
            : 'text-slate-700 hover:bg-slate-100/80 hover:text-slate-900'
        }`}
      >
        {isFolder ? (
          <>
            <span className="text-slate-400 hover:text-slate-600 p-0.5 shrink-0">
              {isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            </span>
            {isExpanded ? (
              <FolderOpen size={14} className="text-amber-500 shrink-0" />
            ) : (
              <Folder size={14} className="text-amber-500 shrink-0" />
            )}
            <span className="truncate font-medium">{node.name}</span>
          </>
        ) : (
          <>
            <span className="w-3 shrink-0" />
            {getFileIcon(node.extension)}
            <span className="truncate">{node.name}</span>
          </>
        )}
      </div>

      {/* Render children if folder is open */}
      {isFolder && isExpanded && node.children && (
        <div className="border-l border-slate-200 ml-2">
          {node.children.map((child) => (
            <TreeNodeItem
              key={child.id}
              node={child}
              level={level + 1}
              expandedPaths={expandedPaths}
              onToggleFolder={onToggleFolder}
              selectedFile={selectedFile}
              onSelectFile={onSelectFile}
              filterText={filterText}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function hasMatchingChild(children: ZipTreeNode[], filter: string): boolean {
  const q = filter.trim().toLowerCase();
  if (!q) return true;
  return children.some(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.path.toLowerCase().includes(q) ||
      (c.children && hasMatchingChild(c.children, q))
  );
}
