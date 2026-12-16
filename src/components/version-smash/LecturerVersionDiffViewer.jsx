import React, { useState, useEffect, useCallback } from 'react';
import {
    GitCompare,
    ShieldAlert,
    CheckCircle2,
    FileCode2,
    Loader2,
    AlertTriangle,
} from 'lucide-react';
import VersionSmashService from '../../services/versionSmash.service';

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

    const [similarityReport, setSimilarityReport] = useState(null);

    const loadVersions = useCallback(async () => {
        if (!submissionId) return;
        setLoading(true);
        try {
            const res = await VersionSmashService.getBySubmission(submissionId);
            const list = res?.data?.versions || res?.versions || [];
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

        Promise.all([
            VersionSmashService.getDiffOverview(baseId || null, targetId),
            VersionSmashService.getSimilarityReport(targetId).catch(() => null),
        ])
            .then(([diffRes, simRes]) => {
                if (cancelled) return;
                setDiffOverview(diffRes?.data || diffRes);
                setSimilarityReport(simRes?.data || simRes);
            })
            .catch((err) => console.error('Diff load error:', err))
            .finally(() => {
                if (!cancelled) setDiffLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [baseId, targetId]);

    const handleSelectFile = async (filePath) => {
        setSelectedFile(filePath);
        setFileDiffLoading(true);
        try {
            const res = await VersionSmashService.getSideBySideFileDiff(baseId || null, targetId, filePath);
            setFileDiff(res?.data || res);
        } catch (err) {
            console.error('Side-by-side diff failed:', err);
        } finally {
            setFileDiffLoading(false);
        }
    };

    const statusBadge = (st) => {
        const map = {
            ADDED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
            MODIFIED: 'bg-amber-100 text-amber-800 border-amber-200',
            DELETED: 'bg-rose-100 text-rose-800 border-rose-200',
            RENAMED: 'bg-sky-100 text-sky-800 border-sky-200',
            UNCHANGED: 'bg-slate-100 text-slate-600 border-slate-200',
        };
        return map[st] || map.UNCHANGED;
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

    const simScore = Number(similarityReport?.similarity_score || 0);
    const isFlaggedSim = simScore > 40 || similarityReport?.is_flagged_similarity;

    return (
        <div className="space-y-4">
            {/* Selector + Similarity Banner */}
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

                {/* Similarity Badge */}
                <div
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                        isFlaggedSim
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                >
                    {isFlaggedSim ? <ShieldAlert size={15} /> : <CheckCircle2 size={15} />}
                    <span>Similarity Score: {simScore.toFixed(1)}%</span>
                    {isFlaggedSim && <span className="text-[10px] uppercase">(Cảnh báo &gt; 40%)</span>}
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

            {/* File list + Side-by-side Diff */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-3 max-h-[460px] overflow-y-auto space-y-1.5">
                    <div className="text-xs font-bold text-slate-700 px-1 pb-2 border-b border-slate-100">
                        Danh sách file thay đổi
                    </div>
                    {(diffOverview?.file_diff_details || []).map((item) => (
                        <button
                            key={item.file_path}
                            type="button"
                            onClick={() => handleSelectFile(item.file_path)}
                            className={`w-full text-left p-2.5 rounded-xl border transition cursor-pointer ${
                                selectedFile === item.file_path
                                    ? 'bg-indigo-50 border-indigo-300'
                                    : 'bg-slate-50/50 border-slate-100 hover:bg-slate-50'
                            }`}
                        >
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-slate-800 truncate flex items-center gap-1.5">
                                    <FileCode2 size={13} className="text-slate-400 shrink-0" />
                                    <span className="truncate">{item.file_path}</span>
                                </span>
                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${statusBadge(item.status)}`}>
                                    {item.status}
                                </span>
                            </div>
                            <div className="text-[10px] font-mono text-slate-500 mt-1">
                                <span className="text-emerald-600">+{item.lines_added || 0}</span>
                                {' / '}
                                <span className="text-rose-600">-{item.lines_deleted || 0}</span>
                            </div>
                        </button>
                    ))}
                </div>

                <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-4 max-h-[460px] overflow-auto">
                    {!selectedFile ? (
                        <div className="h-full flex items-center justify-center text-xs text-slate-400 py-16">
                            Chọn một file ở cột bên trái để xem Side-by-side Diff chi tiết.
                        </div>
                    ) : fileDiffLoading ? (
                        <div className="py-16 text-center text-xs text-slate-400">
                            Đang tải nội dung file diff...
                        </div>
                    ) : fileDiff ? (
                        <div>
                            <div className="text-xs font-bold text-slate-800 pb-2 mb-3 border-b border-slate-100 font-mono">
                                {fileDiff.file_path}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px] font-mono">
                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 overflow-x-auto">
                                    <div className="text-[10px] font-sans font-bold text-slate-500 mb-1.5">
                                        Base Version
                                    </div>
                                    <pre className="whitespace-pre-wrap break-words text-slate-700">
                                        {(fileDiff.hunks || [])
                                            .filter((h) => !h.added)
                                            .map((h, i) => (
                                                <span
                                                    key={i}
                                                    className={h.removed ? 'bg-rose-100 text-rose-900 block' : 'block'}
                                                >
                                                    {h.value}
                                                </span>
                                            ))}
                                    </pre>
                                </div>
                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 overflow-x-auto">
                                    <div className="text-[10px] font-sans font-bold text-slate-500 mb-1.5">
                                        Target Version
                                    </div>
                                    <pre className="whitespace-pre-wrap break-words text-slate-700">
                                        {(fileDiff.hunks || [])
                                            .filter((h) => !h.removed)
                                            .map((h, i) => (
                                                <span
                                                    key={i}
                                                    className={h.added ? 'bg-emerald-100 text-emerald-900 block' : 'block'}
                                                >
                                                    {h.value}
                                                </span>
                                            ))}
                                    </pre>
                                </div>
                            </div>
                        </div>
                    ) : null}
                </div>
            </div>

            {/* Matched Similarity Pairs */}
            {Array.isArray(similarityReport?.matched_pairs) && similarityReport.matched_pairs.length > 0 && (
                <div className="bg-white rounded-2xl border border-slate-200 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-800 mb-2.5">
                        <AlertTriangle size={15} className="text-amber-500" />
                        <span>Các cặp file có độ tương đồng mã nguồn đáng chú ý</span>
                    </div>
                    <div className="space-y-1.5">
                        {similarityReport.matched_pairs.map((pair, idx) => (
                            <div
                                key={idx}
                                className="flex flex-wrap items-center justify-between gap-2 text-xs px-3 py-2 rounded-xl bg-slate-50 border border-slate-100"
                            >
                                <div className="font-mono text-[11px] text-slate-700">
                                    <strong>{pair.source_file}</strong> ↔ <strong>{pair.matched_file}</strong>{' '}
                                    <span className="font-sans text-slate-500">
                                        ({pair.peer_student_name || pair.peer_student_code || 'Sinh viên khác'} - {pair.peer_version_number})
                                    </span>
                                </div>
                                <span
                                    className={`font-bold px-2 py-0.5 rounded text-[11px] ${
                                        pair.similarity_score > 40
                                            ? 'bg-rose-100 text-rose-700'
                                            : 'bg-amber-100 text-amber-800'
                                    }`}
                                >
                                    {pair.similarity_score}%
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}
