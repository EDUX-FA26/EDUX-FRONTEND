import React, { useState, useEffect, useCallback } from 'react';
import {
    PackageCheck,
    Clock,
    CheckCircle2,
    FileCode2,
    RefreshCw,
    Loader2,
    ShieldAlert,
} from 'lucide-react';
import VersionSmashService from '../../services/versionSmash.service';

function formatCleanReleaseNote(ver) {
    const raw = String(ver?.release_note || ver?.note || '').trim();
    if (
        !raw ||
        raw.startsWith('{') ||
        raw.startsWith('[') ||
        raw.toLowerCase().startsWith('note:{') ||
        raw.toLowerCase().startsWith('note:[')
    ) {
        return Number(ver?.version_no || 1) <= 1
            ? 'Nộp bài lần 1'
            : 'Cập nhật bài nộp & Khai báo AI';
    }
    return raw;
}

function formatBytes(bytes) {
    const n = Number(bytes) || 0;
    if (n === 0) return '0 B';
    if (n < 1024) return `${n} B`;
    if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / 1048576).toFixed(2)} MB`;
}

export default function StudentVersionSmashPanel({
    assignmentId,
    deadlineRaw,
    isGraded = false,
    refreshKey = null,
    onVersionSynced,
}) {
    const [versions, setVersions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [activatingId, setActivatingId] = useState(null);

    const isPastDeadline = Boolean(deadlineRaw && new Date() > new Date(deadlineRaw));

    const fetchVersions = useCallback(async () => {
        if (!assignmentId) return;
        try {
            const res = await VersionSmashService.getMyByAssignment(assignmentId);
            const list = res?.data?.versions || res?.versions || [];
            setVersions(Array.isArray(list) ? list : []);
        } catch (err) {
            console.error('Failed to load versions:', err);
        } finally {
            setLoading(false);
        }
    }, [assignmentId]);

    useEffect(() => {
        fetchVersions();
    }, [fetchVersions, refreshKey]);

    // Auto-poll while any version is PROCESSING
    useEffect(() => {
        const hasProcessing = versions.some((v) => v.status === 'PROCESSING');
        if (!hasProcessing) return undefined;

        const timer = setInterval(async () => {
            try {
                const res = await VersionSmashService.getMyByAssignment(assignmentId);
                const list = res?.data?.versions || res?.versions || [];
                setVersions(Array.isArray(list) ? list : []);
                if (!list.some((v) => v.status === 'PROCESSING') && onVersionSynced) {
                    onVersionSynced();
                }
            } catch (e) {}
        }, 2500);

        return () => clearInterval(timer);
    }, [versions, assignmentId, onVersionSynced]);

    const handleActivate = async (versionId) => {
        if (activatingId || isPastDeadline || isGraded) return;
        setActivatingId(versionId);
        try {
            await VersionSmashService.activateVersion(versionId);
            await fetchVersions();
            if (onVersionSynced) await onVersionSynced();
        } catch (err) {
            alert(err?.response?.data?.message || err?.message || 'Không thể chuyển bản chính thức.');
        } finally {
            setActivatingId(null);
        }
    };

    if (!loading && versions.length === 0) {
        return null;
    }

    return (
        <div
            className="w-full max-w-[1600px] mx-auto px-4 sm:px-5 lg:px-6 xl:px-8 pb-8"
            style={{ marginTop: '-12px' }}
        >
            <div
                className="rounded-2xl p-4 sm:p-5 shadow-sm"
                style={{
                    backgroundColor: 'var(--color-surface, #ffffff)',
                    border: '1px solid var(--color-border, #e2e8f0)',
                }}
            >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                        <div
                            className="w-8 h-8 rounded-lg flex items-center justify-center"
                            style={{
                                backgroundColor: 'rgba(79, 70, 229, 0.08)',
                                color: 'var(--color-primary, #4f46e5)',
                            }}
                        >
                            <PackageCheck size={17} />
                        </div>
                        <div>
                            <h3 className="text-xs sm:text-sm font-bold text-slate-800">
                                Lịch sử Phiên bản đã nộp ({versions.length})
                            </h3>
                            <p className="text-[11px] text-slate-500">
                                Tự động đóng gói mỗi khi bạn nhấn Nộp bài / Cập nhật bài nộp.
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={fetchVersions}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition cursor-pointer"
                    >
                        <RefreshCw size={12} />
                        <span>Làm mới</span>
                    </button>
                </div>

                {loading ? (
                    <div className="py-4 text-center text-xs text-slate-400">
                        Đang tải lịch sử phiên bản...
                    </div>
                ) : (
                    <div className="mt-3 space-y-2 max-h-[280px] overflow-y-auto pr-1">
                        {versions.map((ver) => {
                            const isActive = Boolean(ver.is_active || ver.is_latest);
                            const isProcessing = ver.status === 'PROCESSING';
                            const isFailed = ver.status === 'FAILED';
                            const isCompleted = ver.status === 'COMPLETED' || !ver.status;

                            const parsedFiles = Array.isArray(ver.files) ? ver.files : [];
                            const fileCount = ver.total_files > 0 ? ver.total_files : parsedFiles.length;
                            const totalBytes =
                                Number(ver.total_size_bytes) > 0
                                    ? Number(ver.total_size_bytes)
                                    : parsedFiles.reduce((s, f) => s + (Number(f.file_size || f.size) || 0), 0);

                            return (
                                <div
                                    key={ver.id}
                                    className={`px-3.5 py-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 transition ${
                                        isActive
                                            ? 'bg-emerald-50/40 border-emerald-200'
                                            : 'bg-white border-slate-200'
                                    }`}
                                >
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                                                {ver.version_number || `v${ver.version_no}`}
                                            </span>

                                            {isActive && (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                                    <CheckCircle2 size={11} />
                                                    Bản chính thức (Active)
                                                </span>
                                            )}

                                            {isProcessing && (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800">
                                                    <Loader2 size={11} className="animate-spin" />
                                                    Đang xử lý
                                                </span>
                                            )}

                                            {isFailed && (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-800">
                                                    <ShieldAlert size={11} />
                                                    Lỗi
                                                </span>
                                            )}

                                            <span className="text-xs font-medium text-slate-700 truncate">
                                                {formatCleanReleaseNote(ver)}
                                            </span>
                                        </div>

                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
                                            <span className="inline-flex items-center gap-1">
                                                <Clock size={11} />
                                                {new Date(ver.submitted_at || ver.created_at).toLocaleString('vi-VN')}
                                            </span>
                                            <span className="inline-flex items-center gap-1">
                                                <FileCode2 size={11} />
                                                {fileCount} files{totalBytes > 0 ? ` • ${formatBytes(totalBytes)}` : ''}
                                            </span>
                                            {ver.lines_added !== null && ver.lines_added !== undefined && (
                                                <span className="font-mono font-semibold">
                                                    <span className="text-emerald-600">+{ver.lines_added}</span>
                                                    {' / '}
                                                    <span className="text-rose-600">-{ver.lines_deleted || 0}</span>
                                                </span>
                                            )}
                                        </div>

                                        {isFailed && ver.error_message && (
                                            <p className="text-[11px] text-rose-700 bg-rose-50 rounded px-2 py-1 border border-rose-200">
                                                {ver.error_message}
                                            </p>
                                        )}
                                    </div>

                                    {versions.length > 1 && isCompleted && !isActive && !isPastDeadline && !isGraded && (
                                        <button
                                            type="button"
                                            disabled={activatingId === ver.id}
                                            onClick={() => handleActivate(ver.id)}
                                            className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition cursor-pointer disabled:opacity-50 shrink-0"
                                        >
                                            {activatingId === ver.id
                                                ? 'Đang chuyển...'
                                                : 'Đặt làm bản chính thức'}
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
