import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
    GitCompare,
    FileCode2,
    Folder,
    FolderOpen,
    ChevronDown,
    ChevronRight,
    Loader2,
} from 'lucide-react';
import VersionSmashService from '../../services/versionSmash.service';

function buildFileTree(fileDetails = []) {
    const root = { type: 'folder', name: '', path: '', children: [] };
    const allFolderPaths = [];

    for (const item of fileDetails) {
        const parts = String(item.file_path || item.file_name || '')
            .replace(/\\/g, '/')
            .split('/')
            .filter(Boolean);
        if (parts.length === 0) continue;

        let current = root;
        let accPath = '';
        for (let i = 0; i < parts.length; i++) {
            const part = parts[i];
            accPath = accPath ? `${accPath}/${part}` : part;
            const isLast = i === parts.length - 1;

            if (isLast) {
                current.children.push({
                    type: 'file',
                    name: part,
                    path: item.file_path,
                    item,
                });
            } else {
                let folder = current.children.find((c) => c.type === 'folder' && c.name === part);
                if (!folder) {
                    folder = { type: 'folder', name: part, path: accPath, children: [] };
                    current.children.push(folder);
                    allFolderPaths.push(accPath);
                }
                current = folder;
            }
        }
    }

    const sortNodes = (nodes) => {
        nodes.sort((a, b) => {
            if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
            return a.name.localeCompare(b.name);
        });
        nodes.forEach((n) => {
            if (n.type === 'folder') sortNodes(n.children);
        });
    };
    sortNodes(root.children);

    return { tree: root.children, allFolderPaths };
}

const STATUS_BADGE_MAP = {
    ADDED: { letter: 'A', cls: 'bg-emerald-100 text-emerald-700 border-emerald-200', title: 'Added' },
    MODIFIED: { letter: 'M', cls: 'bg-amber-100 text-amber-700 border-amber-200', title: 'Modified' },
    DELETED: { letter: 'D', cls: 'bg-rose-100 text-rose-700 border-rose-200', title: 'Deleted' },
    RENAMED: { letter: 'R', cls: 'bg-sky-100 text-sky-700 border-sky-200', title: 'Renamed' },
    UNCHANGED: { letter: 'U', cls: 'bg-slate-100 text-slate-500 border-slate-200', title: 'Unchanged' },
};

const MONO_FONT = "'JetBrains Mono', 'Fira Code', Consolas, monospace";

export default function LecturerVersionDiffViewer({ submissionId }) {
    const [versions, setVersions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [baseId, setBaseId] = useState('');
    const [targetId, setTargetId] = useState('');
    const [diffOverview, setDiffOverview] = useState(null);
    const [diffLoading, setDiffLoading] = useState(false);

    const [selectedFile, setSelectedFile] = useState(null);
    const [fileDiff, setFileDiff] = useState(null);
    const [fileDiffLoading, setFileDiffLoading] = useState(false);
    const [fileDiffError, setFileDiffError] = useState(null);

    const [expandedFolders, setExpandedFolders] = useState(new Set());

    const loadVersions = useCallback(async () => {
        if (!submissionId) return;
        setLoading(true);
        try {
            const res = await VersionSmashService.getBySubmission(submissionId);
            const list = (res?.data?.versions || res?.versions || []).filter((v) => v.status !== 'FAILED');
            setVersions(list);
            if (list.length > 0) {
                setTargetId(list[0].id);
                setBaseId(list[1]?.id || '');
            }
        } catch (err) {
            console.error('Failed to load versions for lecturer:', err);
        } finally {
            setLoading(false);
        }
    }, [submissionId]);

    useEffect(() => {
        loadVersions();
    }, [loadVersions]);

    useEffect(() => {
        if (!targetId) return;
        let cancelled = false;
        setDiffLoading(true);
        setSelectedFile(null);
        setFileDiff(null);
        setFileDiffError(null);

        VersionSmashService.getDiffOverview(baseId || null, targetId)
            .then((diffRes) => {
                if (cancelled) return;
                setDiffOverview(diffRes?.data || diffRes);
            })
            .catch((err) => console.error('Diff load error:', err))
            .finally(() => {
                if (!cancelled) setDiffLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [baseId, targetId]);

    const { tree, allFolderPaths } = useMemo(
        () => buildFileTree(diffOverview?.file_diff_details || []),
        [diffOverview]
    );

    useEffect(() => {
        setExpandedFolders(new Set(allFolderPaths));
    }, [allFolderPaths]);

    const toggleFolder = (folderPath) => {
        setExpandedFolders((prev) => {
            const next = new Set(prev);
            if (next.has(folderPath)) next.delete(folderPath);
            else next.add(folderPath);
            return next;
        });
    };

    const handleSelectFile = async (item) => {
        setSelectedFile(item.file_path);
        setFileDiffLoading(true);
        setFileDiff(null);
        setFileDiffError(null);
        try {
            const res = await VersionSmashService.getSideBySideFileDiff(
                baseId || null,
                targetId,
                item.file_path,
                item.previous_path || null
            );
            setFileDiff(res?.data || res);
        } catch (err) {
            console.error('Side-by-side diff failed:', err);
            const status = err?.response?.status;
            const code = err?.response?.data?.code || (status ? `HTTP_${status}` : 'NETWORK_ERROR');
            const message =
                err?.response?.data?.message ||
                err?.message ||
                'Không thể tải nội dung file diff từ máy chủ.';
            setFileDiffError({ code, status, message });
        } finally {
            setFileDiffLoading(false);
        }
    };

    const getVersionLabel = (id, fallback) => {
        if (!id) return fallback;
        const v = versions.find((item) => item.id === id);
        if (!v) return fallback;
        const verStr = v.version_number || `v${v.version_no}`;
        return v.is_active || v.is_latest ? `${verStr} (Active)` : verStr;
    };

    const baseLabel = getVersionLabel(baseId, 'Bản gốc trống');
    const targetLabel = getVersionLabel(targetId, 'Target');

    const renderTreeNodes = (nodes, depth = 0) => {
        return nodes.map((node) => {
            if (node.type === 'folder') {
                const isOpen = expandedFolders.has(node.path);
                return (
                    <div key={node.path}>
                        <button
                            type="button"
                            onClick={() => toggleFolder(node.path)}
                            style={{ paddingLeft: `${depth * 14 + 6}px` }}
                            className="w-full flex items-center gap-1.5 py-1.5 pr-2 rounded-lg text-left text-xs font-semibold text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                        >
                            {isOpen ? (
                                <ChevronDown size={13} className="text-slate-400 shrink-0" />
                            ) : (
                                <ChevronRight size={13} className="text-slate-400 shrink-0" />
                            )}
                            {isOpen ? (
                                <FolderOpen size={14} className="text-indigo-500 shrink-0" />
                            ) : (
                                <Folder size={14} className="text-indigo-400 shrink-0" />
                            )}
                            <span className="truncate">{node.name}</span>
                        </button>
                        {isOpen && (
                            <div
                                className="border-l border-slate-200"
                                style={{ marginLeft: `${depth * 14 + 12}px` }}
                            >
                                {renderTreeNodes(node.children, 1)}
                            </div>
                        )}
                    </div>
                );
            }

            const item = node.item;
            const badge = STATUS_BADGE_MAP[item.status] || STATUS_BADGE_MAP.UNCHANGED;
            const isSelected = selectedFile === item.file_path;

            return (
                <button
                    key={item.file_path}
                    type="button"
                    onClick={() => handleSelectFile(item)}
                    style={{ paddingLeft: `${depth * 14 + 8}px` }}
                    className={`w-full flex items-center justify-between gap-2 py-1.5 pr-2 rounded-lg text-left transition cursor-pointer ${
                        isSelected
                            ? 'bg-indigo-50 text-indigo-900 border border-indigo-200'
                            : 'text-slate-700 hover:bg-slate-50 border border-transparent'
                    }`}
                    title={item.file_path}
                >
                    <div className="flex items-center gap-1.5 min-w-0">
                        <FileCode2 size={13} className="text-slate-400 shrink-0" />
                        <span className="text-xs font-medium truncate">{node.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                        {(item.lines_added > 0 || item.lines_deleted > 0) && (
                            <span className="text-[10px] font-mono">
                                <span className="text-emerald-600">+{item.lines_added || 0}</span>
                                {' '}
                                <span className="text-rose-600">-{item.lines_deleted || 0}</span>
                            </span>
                        )}
                        <span
                            title={badge.title}
                            className={`w-4 h-4 rounded text-[9px] font-bold border inline-flex items-center justify-center ${badge.cls}`}
                        >
                            {badge.letter}
                        </span>
                    </div>
                </button>
            );
        });
    };

    if (loading) {
        return (
            <div className="p-8 text-center text-xs text-slate-500">
                <Loader2 size={20} className="animate-spin mx-auto mb-2 text-indigo-600" />
                Đang tải lịch sử phiên bản & Diff Engine...
            </div>
        );
    }

    if (versions.length === 0) {
        return (
            <div className="p-8 text-center text-xs text-slate-500 bg-white rounded-2xl border border-slate-200">
                Bài nộp này chưa có dữ liệu phiên bản Version Smash.
            </div>
        );
    }

    const diffLines = fileDiff?.diff_lines || fileDiff?.diffLines || [];
    const isFileAdded = fileDiff?.status === 'ADDED' || fileDiff?.base_content === null;
    const isFileDeleted = fileDiff?.status === 'DELETED' || fileDiff?.target_content === null;

    return (
        <div className="space-y-4">
            {/* Selector Bar */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                        <GitCompare size={16} className="text-indigo-600" />
                        <span>So sánh phiên bản:</span>
                    </div>

                    <select
                        value={baseId}
                        onChange={(e) => setBaseId(e.target.value)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50"
                    >
                        <option value="">(Bản gốc trống)</option>
                        {versions.map((v) => (
                            <option key={v.id} value={v.id}>
                                {v.version_number || `v${v.version_no}`} {v.is_active ? '(Active)' : ''}
                            </option>
                        ))}
                    </select>

                    <span className="text-xs text-slate-400">→</span>

                    <select
                        value={targetId}
                        onChange={(e) => setTargetId(e.target.value)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-50"
                    >
                        {versions.map((v) => (
                            <option key={v.id} value={v.id}>
                                {v.version_number || `v${v.version_no}`} {v.is_active ? '(Active)' : ''}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Diff Overview Metrics */}
            {diffLoading ? (
                <div className="p-6 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
                    Đang tính toán Diff giữa 2 phiên bản...
                </div>
            ) : diffOverview ? (
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                    <div className="bg-white rounded-xl border border-slate-200 p-3">
                        <div className="text-[10px] text-slate-500 uppercase font-semibold">Added</div>
                        <div className="text-base font-bold text-emerald-600">{diffOverview.files_added || 0}</div>
                    </div>
                    <div className="bg-white rounded-xl border border-slate-200 p-3">
                        <div className="text-[10px] text-slate-500 uppercase font-semibold">Modified</div>
                        <div className="text-base font-bold text-amber-600">{diffOverview.files_modified || 0}</div>
                    </div>
                    <div className="bg-white rounded-xl border border-slate-200 p-3">
                        <div className="text-[10px] text-slate-500 uppercase font-semibold">Deleted</div>
                        <div className="text-base font-bold text-rose-600">{diffOverview.files_deleted || 0}</div>
                    </div>
                    <div className="bg-white rounded-xl border border-slate-200 p-3">
                        <div className="text-[10px] text-slate-500 uppercase font-semibold">Renamed</div>
                        <div className="text-base font-bold text-sky-600">{diffOverview.files_renamed || 0}</div>
                    </div>
                    <div className="bg-white rounded-xl border border-slate-200 p-3">
                        <div className="text-[10px] text-slate-500 uppercase font-semibold">Lines +/-</div>
                        <div className="text-sm font-bold font-mono">
                            <span className="text-emerald-600">+{diffOverview.lines_added || 0}</span>
                            {' / '}
                            <span className="text-rose-600">-{diffOverview.lines_deleted || 0}</span>
                        </div>
                    </div>
                    <div className="bg-white rounded-xl border border-slate-200 p-3">
                        <div className="text-[10px] text-slate-500 uppercase font-semibold">Change Rate</div>
                        <div className="text-base font-bold text-indigo-600">{diffOverview.change_rate || 0}%</div>
                    </div>
                </div>
            ) : null}

            {/* GitHub-style File Tree + Side-by-side Diff */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Cây thư mục bên trái */}
                <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-3 max-h-[560px] overflow-y-auto space-y-1">
                    <div className="text-xs font-bold text-slate-700 px-2 pb-2 mb-1 border-b border-slate-100 flex items-center justify-between">
                        <span>Cây thư mục bài nộp</span>
                        <span className="text-[10px] font-normal text-slate-400">
                            {(diffOverview?.file_diff_details || []).length} files
                        </span>
                    </div>
                    {tree.length === 0 ? (
                        <div className="py-8 text-center text-xs text-slate-400">Không có file nào.</div>
                    ) : (
                        renderTreeNodes(tree, 0)
                    )}
                </div>

                {/* Khung Side-by-Side Diff bên phải */}
                <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[560px]">
                    {!selectedFile ? (
                        <div className="h-full flex items-center justify-center text-xs text-slate-400 py-24 px-4 text-center">
                            Chọn một file trong cây thư mục bên trái để xem Side-by-side Diff chi tiết.
                        </div>
                    ) : fileDiffLoading ? (
                        <div className="py-24 text-center text-xs text-slate-400">
                            <Loader2 size={18} className="animate-spin mx-auto mb-2 text-indigo-600" />
                            Đang tải nội dung file diff...
                        </div>
                    ) : fileDiffError ? (
                        <div className="py-20 px-6 text-center space-y-2">
                            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-700 font-mono">
                                {fileDiffError.code}
                                {fileDiffError.status ? ` (HTTP ${fileDiffError.status})` : ''}
                            </div>
                            <p className="text-xs text-slate-600 max-w-md mx-auto">
                                {fileDiffError.message}
                            </p>
                        </div>
                    ) : fileDiff ? (
                        <>
                            {/* File Path Header */}
                            <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
                                <div className="text-xs font-bold text-slate-800 truncate" style={{ fontFamily: MONO_FONT }}>
                                    {fileDiff.file_path}
                                    {fileDiff.previous_path && (
                                        <span className="text-slate-400 font-normal ml-2">
                                            (từ {fileDiff.previous_path})
                                        </span>
                                    )}
                                </div>
                                {fileDiff.status && (
                                    <span
                                        className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                                            (STATUS_BADGE_MAP[fileDiff.status] || STATUS_BADGE_MAP.UNCHANGED).cls
                                        }`}
                                    >
                                        {fileDiff.status}
                                    </span>
                                )}
                            </div>

                            {/* Two-column Version Headers */}
                            <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-100/70 text-[11px] font-bold text-slate-700">
                                <div className="px-3 py-1.5 border-r border-slate-200 truncate">
                                    Base: {baseLabel}
                                </div>
                                <div className="px-3 py-1.5 truncate">
                                    Target: {targetLabel}
                                </div>
                            </div>

                            {/* Synchronized Side-by-Side Body */}
                            <div className="flex-1 overflow-auto text-[11px]" style={{ fontFamily: MONO_FONT }}>
                                {isFileAdded ? (
                                    <div className="grid grid-cols-2 min-h-[260px]">
                                        <div className="border-r border-slate-200 bg-slate-50/70 flex items-center justify-center p-6 text-center text-xs text-slate-400 italic font-sans">
                                            File này chưa tồn tại ở phiên bản gốc
                                        </div>
                                        <div className="divide-y divide-slate-100/40">
                                            {diffLines.map((line, idx) => (
                                                <div key={idx} className="flex bg-emerald-500/15 text-emerald-950">
                                                    <span className="w-10 shrink-0 text-right pr-2 py-0.5 text-emerald-600/80 select-none border-r border-emerald-200/60">
                                                        {line.newLineNumber}
                                                    </span>
                                                    <span className="w-5 shrink-0 text-center py-0.5 text-emerald-700 font-bold select-none">+</span>
                                                    <span className="py-0.5 pr-3 whitespace-pre-wrap break-all flex-1">
                                                        {line.content}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                ) : isFileDeleted ? (
                                    <div className="grid grid-cols-2 min-h-[260px]">
                                        <div className="border-r border-slate-200 divide-y divide-slate-100/40">
                                            {diffLines.map((line, idx) => (
                                                <div key={idx} className="flex bg-red-500/15 text-red-950">
                                                    <span className="w-10 shrink-0 text-right pr-2 py-0.5 text-red-600/80 select-none border-r border-red-200/60">
                                                        {line.oldLineNumber}
                                                    </span>
                                                    <span className="w-5 shrink-0 text-center py-0.5 text-red-700 font-bold select-none">-</span>
                                                    <span className="py-0.5 pr-3 whitespace-pre-wrap break-all flex-1">
                                                        {line.content}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                        <div className="bg-slate-50/70 flex items-center justify-center p-6 text-center text-xs text-slate-400 italic font-sans">
                                            File này đã bị xóa ở phiên bản đích
                                        </div>
                                    </div>
                                ) : diffLines.length === 0 ? (
                                    <div className="py-20 px-6 text-center text-xs text-slate-500 italic font-sans">
                                        {fileDiff.is_binary_skipped
                                            ? 'File nhị phân không hỗ trợ xem diff văn bản trực tiếp.'
                                            : 'File trống (0 bytes) hoặc chưa có nội dung để hiển thị.'}
                                    </div>
                                ) : (
                                    <div className="min-w-[600px]">
                                        {diffLines.map((line, idx) => {
                                            const isAdd = line.type === 'add';
                                            const isRem = line.type === 'remove';
                                            return (
                                                <div key={idx} className="grid grid-cols-2 border-b border-slate-100/60">
                                                    {/* Left: Base */}
                                                    <div
                                                        className={`flex border-r border-slate-200 ${
                                                            isRem
                                                                ? 'bg-red-500/15 text-red-950'
                                                                : isAdd
                                                                ? 'bg-slate-100/70 text-transparent select-none'
                                                                : 'bg-white text-slate-700'
                                                        }`}
                                                    >
                                                        <span className="w-10 shrink-0 text-right pr-2 py-0.5 text-slate-400 select-none border-r border-slate-200/70">
                                                            {isAdd ? '' : line.oldLineNumber}
                                                        </span>
                                                        <span className="w-5 shrink-0 text-center py-0.5 font-bold select-none text-red-600">
                                                            {isRem ? '-' : ''}
                                                        </span>
                                                        <span className="py-0.5 pr-2 whitespace-pre-wrap break-all flex-1">
                                                            {isAdd ? '' : line.content}
                                                        </span>
                                                    </div>

                                                    {/* Right: Target */}
                                                    <div
                                                        className={`flex ${
                                                            isAdd
                                                                ? 'bg-emerald-500/15 text-emerald-950'
                                                                : isRem
                                                                ? 'bg-slate-100/70 text-transparent select-none'
                                                                : 'bg-white text-slate-700'
                                                        }`}
                                                    >
                                                        <span className="w-10 shrink-0 text-right pr-2 py-0.5 text-slate-400 select-none border-r border-slate-200/70">
                                                            {isRem ? '' : line.newLineNumber}
                                                        </span>
                                                        <span className="w-5 shrink-0 text-center py-0.5 font-bold select-none text-emerald-600">
                                                            {isAdd ? '+' : ''}
                                                        </span>
                                                        <span className="py-0.5 pr-2 whitespace-pre-wrap break-all flex-1">
                                                            {isRem ? '' : line.content}
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </>
                    ) : null}
                </div>
            </div>
        </div>
    );
}
