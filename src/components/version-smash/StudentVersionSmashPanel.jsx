import React, { useState, useEffect, useCallback } from 'react';
import {
    PackageCheck,
    Clock,
    CheckCircle2,
    FileCode2,
    RefreshCw,
    Loader2,
    ShieldAlert,
    ChevronDown,
    ChevronUp,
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

function formatFriendlyErrorMessage(rawError) {
    const msg = String(rawError || '').trim();
    if (!msg) {
        return 'Gặp sự cố hệ thống trong quá trình đóng gói. Vui lòng cập nhật lại bài nộp.';
    }
    const lower = msg.toLowerCase();
    const isFileValidationError =
        msg.includes('NO_VALID_SOURCE_FILES') ||
        msg.includes('ZIP_BOMB_DETECTED') ||
        msg.includes('ZIP_SLIP_DETECTED') ||
        lower.includes('.zip') ||
        lower.includes('dung lượng') ||
        lower.includes('định dạng') ||
        lower.includes('file mã nguồn hợp lệ') ||
        lower.includes('vượt quá');

    if (isFileValidationError) {
        return msg.replace(/^(NO_VALID_SOURCE_FILES|ZIP_BOMB_DETECTED|ZIP_SLIP_DETECTED):\s*/i, '');
    }

    return 'Gặp sự cố hệ thống trong quá trình đóng gói. Vui lòng cập nhật lại bài nộp.';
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
    const [showFailed, setShowFailed] = useState(false);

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

    const validVersions = versions.filter((v) => v.status !== 'FAILED');
    const failedVersions = versions.filter((v) => v.status === 'FAILED');

    return (
        <div className="saf-card w-full bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 shadow-xs space-y-4">
            {/* Header */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2.5 min-w-0">
                    <div
                        className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                            backgroundColor: 'rgba(79, 70, 229, 0.08)',
                            color: 'var(--color-primary, #4f46e5)',
                        }}
                    >
                        <PackageCheck size={17} />
                    </div>
                    <div className="min-w-0">
                        <h3 className="text-xs sm:text-sm font-bold text-slate-800 uppercase tracking-wider truncate">
                            Lịch sử Phiên bản ({validVersions.length})
                        </h3>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={fetchVersions}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition cursor-pointer shrink-0"
                    title="Làm mới lịch sử phiên bản"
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
                <>
                    {validVersions.length === 0 ? (
                        <div className="py-3 text-center text-xs text-slate-400">
                            Chưa có phiên bản hợp lệ nào.
                        </div>
                    ) : (
                        <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                            {validVersions.map((ver) => {
                                const isActive = Boolean(ver.is_active || ver.is_latest);
                                const isProcessing = ver.status === 'PROCESSING';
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
                                        className={`px-4 py-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition ${
                                            isActive
                                                ? 'bg-emerald-50/40 border-emerald-200'
                                                : 'bg-slate-50/50 border-slate-200'
                                        }`}
                                    >
                                        {/* Bên trái: v1 + Active + Ghi chú + Thời gian nộp */}
                                        <div className="min-w-0 flex-1 space-y-1">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
                                                    {ver.version_number || `v${ver.version_no}`}
                                                </span>

                                                {isActive && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300 shrink-0">
                                                        <CheckCircle2 size={11} />
                                                        Active
                                                    </span>
                                                )}

                                                {isProcessing && (
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-100 text-amber-800 shrink-0">
                                                        <Loader2 size={11} className="animate-spin" />
                                                        Đang xử lý
                                                    </span>
                                                )}

                                                <span className="text-xs font-semibold text-slate-800 truncate">
                                                    {formatCleanReleaseNote(ver)}
                                                </span>
                                            </div>

                                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                                                <Clock size={11} />
                                                <span>
                                                    {new Date(ver.submitted_at || ver.created_at).toLocaleString('vi-VN', {
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                        day: '2-digit',
                                                        month: '2-digit',
                                                        year: 'numeric',
                                                    })}
                                                </span>
                                            </div>
                                        </div>

                                        {/* Bên phải: Thông số file & thay đổi + Nút Đặt làm bản chính */}
                                        <div className="flex items-center gap-3 shrink-0 flex-wrap sm:justify-end">
                                            <div className="flex items-center gap-2 text-xs text-slate-600">
                                                <span className="inline-flex items-center gap-1">
                                                    <FileCode2 size={13} className="text-slate-400" />
                                                    <span>
                                                        {fileCount} files{totalBytes > 0 ? ` • ${formatBytes(totalBytes)}` : ''}
                                                    </span>
                                                </span>
                                                {ver.lines_added !== null && ver.lines_added !== undefined && (
                                                    <span className="font-mono text-[11px] font-semibold">
                                                        <span className="text-slate-300 mr-1.5">•</span>
                                                        <span className="text-emerald-600">+{ver.lines_added}</span>
                                                        {' / '}
                                                        <span className="text-rose-600">-{ver.lines_deleted || 0}</span>
                                                    </span>
                                                )}
                                            </div>

                                            {validVersions.length > 1 && isCompleted && !isActive && !isPastDeadline && !isGraded && (
                                                <button
                                                    type="button"
                                                    disabled={activatingId === ver.id}
                                                    onClick={() => handleActivate(ver.id)}
                                                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition cursor-pointer disabled:opacity-50"
                                                >
                                                    {activatingId === ver.id ? 'Đang chuyển...' : 'Đặt làm bản chính'}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    {/* Phiên bản gặp sự cố (mặc định thu gọn) */}
                    {failedVersions.length > 0 && (
                        <div className="pt-2 border-t border-slate-100">
                            <button
                                type="button"
                                onClick={() => setShowFailed((prev) => !prev)}
                                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 hover:text-slate-700 transition cursor-pointer"
                            >
                                <ShieldAlert size={13} className="text-rose-500" />
                                <span>Xem phiên bản gặp sự cố ({failedVersions.length})</span>
                                {showFailed ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                            </button>

                            {showFailed && (
                                <div className="mt-2.5 space-y-2">
                                    {failedVersions.map((ver) => (
                                        <div
                                            key={ver.id}
                                            className="px-4 py-2.5 rounded-2xl border border-rose-200 bg-rose-50/40 space-y-1"
                                        >
                                            <div className="flex items-center justify-between gap-2 flex-wrap">
                                                <div className="flex items-center gap-2">
                                                    <span className="px-2 py-0.5 rounded-md text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                                                        {ver.version_number || `v${ver.version_no}`}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-800">
                                                        <ShieldAlert size={11} />
                                                        Gặp sự cố
                                                    </span>
                                                </div>
                                                <span className="text-[11px] text-slate-500">
                                                    {new Date(ver.submitted_at || ver.created_at).toLocaleString('vi-VN', {
                                                        hour: '2-digit',
                                                        minute: '2-digit',
                                                        day: '2-digit',
                                                        month: '2-digit',
                                                        year: 'numeric',
                                                    })}
                                                </span>
                                            </div>
                                            <p className="text-[11px] text-rose-700">
                                                {formatFriendlyErrorMessage(ver.error_message)}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
