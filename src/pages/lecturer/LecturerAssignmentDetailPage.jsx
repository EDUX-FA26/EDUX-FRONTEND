import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { ChevronRight, FileText, ChevronDown, Briefcase, UploadCloud, X as XIcon, File as FileIcon, CheckCircle, AlertCircle, Sparkles, Settings, ShieldAlert, Edit3, Download, Trash2, Plus, Paperclip, Eye, EyeOff, Minus, Layers, RotateCw } from 'lucide-react';
import AssignmentService from '../../services/assignment.service';
import SubmissionService from '../../services/submission.service';
import ClassService from '../../services/class.service';
import GradingService from '../../services/grading.service';
import MockSubmissionService from '../../services/mockSubmissionService';
import { formatDateDMY } from '../../helper/dateFormat';
import AIAuditQuickViewHover, { AIAuditDetailModal } from '../../components/lecturer/AIAuditQuickViewHover';
import AssignmentFormModal from '../../components/lecturer/AssignmentFormModal';
import MaterialPreviewModal from '../../components/modals/MaterialPreviewModal';

export default function LecturerAssignmentDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const [assignment, setAssignment] = useState(null);
    const [submissions, setSubmissions] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedPreviewMaterial, setSelectedPreviewMaterial] = useState(null);

    // --- STATE DÀNH CHO MODAL XEM CHI TIẾT AI AUDIT LOG ---
    const [selectedAuditSub, setSelectedAuditSub] = useState(null);
    const hoverAuditTimeoutRef = useRef(null);

    useEffect(() => {
        return () => {
            if (hoverAuditTimeoutRef.current) {
                clearTimeout(hoverAuditTimeoutRef.current);
            }
        };
    }, []);

    const handleOpenAuditModal = (sub) => {
        if (hoverAuditTimeoutRef.current) {
            clearTimeout(hoverAuditTimeoutRef.current);
            hoverAuditTimeoutRef.current = null;
        }
        setSelectedAuditSub(sub);
    };

    const handleCloseAuditModal = () => {
        if (hoverAuditTimeoutRef.current) {
            clearTimeout(hoverAuditTimeoutRef.current);
        }
        hoverAuditTimeoutRef.current = setTimeout(() => {
            setSelectedAuditSub(null);
        }, 250);
    };

    const handleModalMouseEnter = () => {
        if (hoverAuditTimeoutRef.current) {
            clearTimeout(hoverAuditTimeoutRef.current);
            hoverAuditTimeoutRef.current = null;
        }
    };

    const handleModalMouseLeave = () => {
        handleCloseAuditModal();
    };

    // --- STATE DÀNH CHO MODAL CHẤM ĐIỂM ---
    const [isGradingModalOpen, setIsGradingModalOpen] = useState(false);
    const [selectedSubmission, setSelectedSubmission] = useState(null);
    const [gradeForm, setGradeForm] = useState({ score: '', feedback: '' });
    const [isSavingGrade, setIsSavingGrade] = useState(false);

    // --- STATE DÀNH CHO MODAL CHỈNH SỬA BÀI TẬP ---
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isSavingEdit, setIsSavingEdit] = useState(false);

    const formatFileSize = (bytes) => {
        if (!bytes || bytes === 0) return '0 B';
        if (typeof bytes === 'string' && isNaN(bytes)) return bytes;
        const num = Number(bytes);
        if (num < 1024) return `${num} B`;
        if (num < 1048576) return `${(num / 1024).toFixed(1)} KB`;
        return `${(num / 1048576).toFixed(1)} MB`;
    };

    /**
     * Kiểm tra điều kiện khai báo AI Audit Log
     */
    const isAuditDeclared = (sub) => {
        if (!sub) return false;
        if (typeof sub.has_declared_audit === 'boolean') return sub.has_declared_audit;
        if (Array.isArray(sub.ai_declarations)) return sub.ai_declarations.length > 0;
        if (sub.ai_audit_log && typeof sub.ai_audit_log === 'object') {
            return Object.keys(sub.ai_audit_log).length > 0;
        }
        // Safe fallback cho local mock / dữ liệu note thô
        const raw = sub.declarations || sub.aiAuditLog || sub.latest_note || sub.note;
        if (raw) {
            try {
                const parsed = typeof raw === 'string'
                    ? JSON.parse(raw.startsWith('Note:') ? raw.slice(5).trim() : raw)
                    : raw;
                if (parsed?.isDeclared && parsed?.completedCount > 0) return true;
                if (parsed?.completedCount && parsed.completedCount > 0) return true;
                if (Array.isArray(parsed?.scopes)) {
                    return parsed.scopes.some(s =>
                        s?.completedCount > 0 ||
                        (s?.declarations && Object.values(s.declarations).some(d => (d?.prompt || d?.prompt_used) && (d?.response || d?.responseSummary)))
                    );
                }
                if (parsed?.declarations && typeof parsed.declarations === 'object') {
                    return Object.values(parsed.declarations).some(d => (d?.prompt || d?.prompt_used) && (d?.response || d?.responseSummary));
                }
            } catch (e) {}
        }
        return false;
    };

    const handleOpenEditModal = () => {
        setIsEditModalOpen(true);
    };

    const handleSaveEdit = async (formData) => {
        setIsSavingEdit(true);
        try {
            if (id && !id.startsWith('asm-')) {
                await AssignmentService.updateAssignment(id, formData);
                await fetchDetail();
            } else {
                setAssignment(prev => ({
                    ...prev,
                    title: formData.get('title') || prev?.title,
                    description: formData.get('description') || prev?.description,
                                        deadline: formData.get('deadline') || prev?.deadline,
                    max_score: Number(formData.get('max_score')) || prev?.max_score,
                    weight: Number(formData.get('weight')) || prev?.weight,
                    publish_status: formData.get('publish_status') || prev?.publish_status,
                    ai_declaration_required: formData.get('ai_declaration_required') === 'true',
                }));
            }

            showToast('Cập nhật bài tập thành công!', 'success');
            setIsEditModalOpen(false);
        } catch (err) {
            console.error('Failed to update assignment:', err);
            showToast(err.response?.data?.message || 'Có lỗi khi cập nhật bài tập', 'error');
        } finally {
            setIsSavingEdit(false);
        }
    };

    const handleDownloadMaterial = async (materialId, fileName) => {
        try {
            const res = await AssignmentService.getMaterialDownloadUrl(id, materialId);
            const downloadUrl = res?.data?.download_url || res?.download_url;
            if (downloadUrl) {
                window.open(downloadUrl, '_blank');
            } else {
                showToast(`Không tìm thấy link tải cho ${fileName}`, 'error');
            }
        } catch (err) {
            console.error('Download material failed:', err);
            showToast('Lỗi khi lấy link tải tài liệu', 'error');
        }
    };

    const handleDeleteMaterial = async (materialId, fileName) => {
        if (!window.confirm(`Bạn có chắc chắn muốn xóa tài liệu "${fileName}"?`)) return;
        try {
            await AssignmentService.deleteMaterial(id, materialId);
            setAssignment(prev => ({
                ...prev,
                materials: (prev?.materials || []).filter(m => m.id !== materialId)
            }));
            showToast(`Đã xóa tài liệu "${fileName}"`, 'success');
        } catch (err) {
            console.error('Delete material failed:', err);
            showToast('Lỗi khi xóa tài liệu', 'error');
        }
    };

    // --- STATE DÀNH CHO TOAST NOTIFICATION (ALERT NHỎ) ---
    const [toast, setToast] = useState({ show: false, message: '', type: 'success' });

    const showToast = (message, type = 'success') => {
        setToast({ show: true, message, type });
        setTimeout(() => {
            setToast({ show: false, message: '', type: 'success' });
        }, 3000);
    };

    // Hiển thị thông báo và làm mới dữ liệu khi vừa chuyển hướng từ trang chấm điểm Academic Grading về
    useEffect(() => {
        if (location.state?.message || location.state?.refresh || location.state?.updatedScore !== undefined) {
            if (location.state?.message) {
                showToast(location.state.message, location.state.type || 'success');
            }
            if (location.state?.gradedSubmissionId && location.state?.updatedScore != null) {
                const gradedId = location.state.gradedSubmissionId;
                const newScore = Number(location.state.updatedScore);
                setSubmissions(prev => prev.map(s => {
                    if (s.id === gradedId) {
                        return {
                            ...s,
                            score: newScore,
                            status: 'graded'
                        };
                    }
                    return s;
                }));
            }
            fetchDetail();
            window.history.replaceState({}, document.title);
        }
    }, [location.state]);

    const fetchDetail = async () => {
        if (!id) return;
        setLoading(true);
        setError(null);
        try {
            if (id) {
                const assignDataRaw = await AssignmentService.getAssignmentDetail(id);
                const assignData = assignDataRaw.data || assignDataRaw;

                // Enrich with class/subject details if not already present
                if (assignData && assignData.class_id && (!assignData.subject_name || !assignData.class_code)) {
                    try {
                        const classRes = await ClassService.getClassById(assignData.class_id);
                        const classObj = classRes?.data || classRes;
                        if (classObj) {
                            assignData.subject_name = assignData.subject_name || classObj.subject_name;
                            assignData.subject_code = assignData.subject_code || classObj.subject_code;
                            assignData.class_code = assignData.class_code || classObj.class_code;
                            assignData.class = classObj;
                        }
                    } catch (e) {
                        console.warn("Could not fetch extra class details:", e);
                    }
                }
                setAssignment(assignData);

                let classMembers = [];
                if (assignData && assignData.class_id) {
                    try {
                        const membersRes = await ClassService.getClassMembers(assignData.class_id);
                        if (membersRes && membersRes.data) {
                            classMembers = membersRes.data;
                        }
                    } catch (e) {
                        console.error("Failed to fetch class members", e);
                    }
                }

                const subData = await SubmissionService.getAssignmentSubmissions(id, { limit: 100, _t: Date.now() });

                console.log('📦 SUBMISSION API RESPONSE:', subData);

                let submissionsData = [];

                if (subData && subData.data) {
                    submissionsData = Array.isArray(subData.data)
                        ? subData.data.filter(sub => sub.status !== 'draft' && sub.status !== 'Draft')
                        : [];
                }

                console.log('📋 SUBMISSIONS DATA (EXCLUDING DRAFTS):', submissionsData);

                // ========================================
                // MERGE CLASS MEMBERS + SUBMISSIONS
                // ========================================

                const submissionMap = new Map(
                    submissionsData
                        .filter(sub => sub.status !== 'draft' && sub.status !== 'Draft')
                        .map(sub => [sub.student_id, sub])
                );

                const classMemberIds = new Set(
                    classMembers
                        .map(member => member.studentId)
                        .filter(Boolean)
                );

                const db = MockSubmissionService.getInitialDatabase ? MockSubmissionService.getInitialDatabase() : {};

                const combined = classMembers.map(member => {
                    const studentId = member.studentId;

                    const submission = submissionMap.get(studentId);

                    if (submission && submission.status !== 'draft' && submission.status !== 'Draft') {
                        const localGraded = db[submission.id] || (submission.student_code && db[submission.student_code]) || (member.studentCode && db[member.studentCode]);
                        const rawScore = submission.score ?? localGraded?.grade?.score ?? localGraded?.score ?? null;
                        const effectiveScore = rawScore != null ? Number(rawScore) : null;
                        const effectiveFeedback = submission.feedback ?? localGraded?.grade?.feedback ?? localGraded?.feedback ?? null;
                        const effectiveRubrics = submission.rubrics ?? localGraded?.grade?.rubrics ?? localGraded?.rubrics ?? null;
                        const isGradedStatus = submission.status === 'graded' || submission.status === 'GRADED' || localGraded?.status === 'GRADED' || effectiveScore !== null;

                        return {
                            ...submission,
                            student_code:
                                submission.student_code ||
                                member.studentCode ||
                                '',
                            score: effectiveScore,
                            feedback: effectiveFeedback,
                            rubrics: effectiveRubrics,
                            status: isGradedStatus ? 'graded' : (submission.status || 'submitted'),
                            aiAuditLog: submission.ai_audit_log || submission.aiAuditLog || localGraded?.aiAuditLog || null,
                            declarations: submission.ai_declarations || submission.declarations || localGraded?.aiAuditLog || null,
                            has_declared_audit: submission.has_declared_audit,
                            ai_declarations: submission.ai_declarations,
                            ai_audit_log: submission.ai_audit_log,
                        };
                    }

                    return {
                        id: `missing-${studentId}`,
                        student_id: studentId,
                        student_name: member.fullName || 'Unknown Student',
                        student_email: member.email || '',
                        student_code: member.studentCode || '',
                        status: 'Missing',
                        latest_files: [],
                        latest_note: null,
                        submitted_at: null,
                        score: null,
                        feedback: null,
                        grade_id: null,
                        has_declared_audit: false,
                        ai_declarations: [],
                        ai_audit_log: null,
                    };
                });

                const unmatchedSubmissions = submissionsData.filter(
                    submission => !classMemberIds.has(submission.student_id)
                ).map(sub => {
                    const localGraded = db[sub.id] || (sub.student_code && db[sub.student_code]);
                    const rawScore = localGraded?.grade?.score ?? localGraded?.score ?? sub.score ?? null;
                    const effectiveScore = rawScore != null ? Number(rawScore) : null;
                    const effectiveFeedback = localGraded?.grade?.feedback ?? localGraded?.feedback ?? sub.feedback ?? null;
                    const effectiveRubrics = localGraded?.grade?.rubrics ?? localGraded?.rubrics ?? sub.rubrics ?? null;
                    const isGradedStatus = effectiveScore !== null || sub.status === 'graded' || sub.status === 'GRADED' || localGraded?.status === 'GRADED';

                    return {
                        ...sub,
                        score: effectiveScore,
                        feedback: effectiveFeedback,
                        rubrics: effectiveRubrics,
                        status: isGradedStatus ? 'graded' : (sub.status || 'submitted'),
                        aiAuditLog: localGraded?.aiAuditLog || sub.aiAuditLog || sub.ai_audit_log || null,
                        declarations: localGraded?.aiAuditLog || sub.declarations || sub.ai_declarations || null,
                        has_declared_audit: sub.has_declared_audit,
                        ai_declarations: sub.ai_declarations,
                        ai_audit_log: sub.ai_audit_log,
                    };
                });

                const deduplicateList = (list) => {
                    const studentMap = new Map();
                    for (const item of list) {
                        if (!item) continue;
                        const key = item.student_code || item.student_id || item.id;
                        if (!key) continue;

                        if (!studentMap.has(key)) {
                            studentMap.set(key, item);
                        } else {
                            const existing = studentMap.get(key);
                            const itemHasFiles = item.latest_files && item.latest_files.length > 0;
                            const existingHasFiles = existing.latest_files && existing.latest_files.length > 0;
                            const itemIsGraded = item.score !== null && item.score !== undefined;
                            const existingIsGraded = existing.score !== null && existing.score !== undefined;
                            const itemTime = item.submitted_at ? new Date(item.submitted_at).getTime() : 0;
                            const existingTime = existing.submitted_at ? new Date(existing.submitted_at).getTime() : 0;

                            if (existing.status === 'Missing' && item.status !== 'Missing') {
                                studentMap.set(key, item);
                            } else if ((!existingIsGraded && itemIsGraded) || 
                                (!existingHasFiles && itemHasFiles) || 
                                (itemTime > existingTime)) {
                                studentMap.set(key, item);
                            }
                        }
                    }
                    return Array.from(studentMap.values());
                };

                setSubmissions(deduplicateList([
                    ...combined,
                    ...unmatchedSubmissions
                ]));
            }
        } catch (error) {
            console.error("Failed to fetch assignment details:", error);
            setAssignment(null);
            setSubmissions([]);
            setError(error.response?.data?.message || error.message || 'Không thể tải thông tin bài tập.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDetail();
    }, [id]);

    const handleDownloadFile = async (submissionId, fileId) => {
        try {
            const res = await SubmissionService.getSubmissionFile(submissionId, fileId);
            if (res.success && res.data.url) {
                const a = document.createElement("a");
                a.href = res.data.url;
                a.target = "_blank";
                a.download = "";
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
            }
        } catch (error) {
            console.error("Failed to download file:", error);
            showToast("Có lỗi xảy ra khi tải file.", "error");
        }
    };

    const handleOpenGradeModal = (submission) => {
        setSelectedSubmission(submission);

        // Lấy score/feedback từ object submission hoặc grade lồng bên trong
        const currentScore = submission.score ?? submission.grade?.score ?? '';
        const currentFeedback = submission.feedback ?? submission.grade?.feedback ?? '';

        setGradeForm({
            score: currentScore !== null ? currentScore : '',
            feedback: currentFeedback
        });
        setIsGradingModalOpen(true);
    };

    const handleSaveGrade = async () => {
        if (gradeForm.score === '') {
            showToast('Vui lòng nhập điểm!', 'error');
            return;
        }

        setIsSavingGrade(true);
        try {
            const parsedMaxScore = Number(assignment?.max_score) || 10;

            const payload = {
                score: Number(gradeForm.score),
                feedback: gradeForm.feedback,
                maxScore: parsedMaxScore,
                max_score: parsedMaxScore
            };

            const gradeId = selectedSubmission.grade_id || selectedSubmission.gradeId || selectedSubmission.grade?.id;

            if (gradeId) {
                await GradingService.updateGrade(gradeId, payload);
                showToast("Cập nhật điểm thành công!", "success");
            } else {
                await GradingService.createGrade({
                    ...payload,
                    submissionId: selectedSubmission.id,
                    submission_id: selectedSubmission.id
                });
                showToast("Chấm điểm thành công!", "success");
            }

            setIsGradingModalOpen(false);
            await fetchDetail();

        } catch (error) {
            console.error("Lỗi khi chấm điểm:", error.response?.data);
            const errorMsg = error.response?.data?.message || "Có lỗi xảy ra khi chấm điểm";

            if (errorMsg === "Grade already exists for this submission") {
                showToast("Lỗi: Bài nộp này đã có điểm trong hệ thống.", "error");
            } else {
                showToast("Lỗi: " + errorMsg, "error");
            }
        } finally {
            setIsSavingGrade(false);
        }
    };

    if (loading || !assignment) {
        if (error) {
            return (
                <div className="animate-fade-in h-[calc(100vh-64px)] w-full max-w-[1600px] mx-auto min-w-0 overflow-hidden flex flex-col px-4 sm:px-5 lg:px-6 xl:px-8 pt-4 pb-5 box-border">
                    <div className="w-full flex items-center justify-between gap-4" style={{ width: '100%', padding: '16px', backgroundColor: '#fee2e2', color: '#dc2626', border: '1px solid rgba(220, 38, 38, 0.2)', borderRadius: 'var(--radius-md)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <AlertCircle size={20} />
                            <span>{error}</span>
                        </div>
                        <button className="btn btn-secondary" onClick={fetchDetail} style={{ fontSize: '12px', padding: '6px 14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <RotateCw size={14} /> Thử lại
                        </button>
                    </div>
                </div>
            );
        }

        return (
            <div className="animate-fade-in h-[calc(100vh-64px)] w-full max-w-[1600px] mx-auto min-w-0 overflow-hidden flex flex-col px-4 sm:px-5 lg:px-6 xl:px-8 pt-4 pb-5 box-border">
                <div className="skeleton mb-2" style={{ width: '220px', height: '18px' }}></div>
                <div className="skeleton mb-4" style={{ width: '450px', height: '32px' }}></div>
                <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 w-full overflow-hidden">
                    <div className="lg:col-span-4 h-full skeleton rounded-2xl"></div>
                    <div className="lg:col-span-8 h-full skeleton rounded-3xl"></div>
                </div>
            </div>
        );
    }

    const title = assignment?.title || 'Assignment Detail';

    return (
        <div className="animate-fade-in h-[calc(100vh-64px)] w-full max-w-[1600px] mx-auto min-w-0 overflow-hidden flex flex-col px-4 sm:px-5 lg:px-6 xl:px-8 pt-4 pb-5 box-border relative">

            {/* TOAST ALERT TỰ ĐỘNG THÔNG BÁO */}
            {toast.show && createPortal(
                <div style={{
                    position: 'fixed',
                    bottom: '24px',
                    right: '24px',
                    backgroundColor: toast.type === 'error' ? '#ef4444' : '#10b981',
                    color: '#fff',
                    padding: '12px 20px',
                    borderRadius: '8px',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    zIndex: 100000,
                    fontSize: '13px',
                    fontWeight: '600',
                    animation: 'fadeIn 0.3s ease-in-out'
                }}>
                    {toast.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle size={18} />}
                    <span>{toast.message}</span>
                </div>,
                document.body
            )}

            {/* Header trên cùng: Breadcrumb + Tiêu đề + Nút Chỉnh sửa */}
            <div className="shrink-0 mb-4 flex flex-col gap-2.5">
                {/* Breadcrumbs */}
                {(() => {
                    const targetClassId =
                        assignment?.class_id ||
                        assignment?.classId ||
                        assignment?.class?.id ||
                        location.state?.classId ||
                        location.state?.class_id ||
                        assignment?.course_id ||
                        assignment?.courseId;
                    const targetClassLink = targetClassId ? `/lecturer/classes/${targetClassId}` : '/lecturer/classes';
                    const courseName =
                        assignment?.subject_name ||
                        assignment?.course_name ||
                        assignment?.class?.subject?.name ||
                        assignment?.class?.course?.name ||
                        assignment?.class_code ||
                        assignment?.class_name ||
                        'Lớp học';

                    return (
                        <nav aria-label="Breadcrumb" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', fontWeight: '500' }}>
                            <Link
                                to="/lecturer/classes"
                                style={{ color: 'var(--color-primary)', textDecoration: 'none', transition: 'color 0.15s' }}
                                onMouseEnter={(e) => e.currentTarget.style.color = 'var(--color-primary-dark)'}
                                onMouseLeave={(e) => e.currentTarget.style.color = 'var(--color-primary)'}
                            >
                                Home
                            </Link>
                            <span style={{ color: 'var(--color-ink-muted)' }}>/</span>
                            <Link
                                to={targetClassLink}
                                title={courseName}
                                style={{
                                    color: 'var(--color-primary)',
                                    textDecoration: 'none',
                                    maxWidth: '320px',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                    transition: 'color 0.15s'
                                }}
                                onMouseEnter={(e) => e.currentTarget.style.color = 'var(--color-primary-dark)'}
                                onMouseLeave={(e) => e.currentTarget.style.color = 'var(--color-primary)'}
                            >
                                {courseName}
                            </Link>
                            <span style={{ color: 'var(--color-ink-muted)' }}>/</span>
                            <span
                                title={title}
                                style={{
                                    color: 'var(--color-ink-soft)',
                                    maxWidth: '360px',
                                    whiteSpace: 'nowrap',
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis'
                                }}
                            >
                                {title}
                            </span>
                        </nav>
                    );
                })()}

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                        <h1 style={{ fontSize: '24px', fontWeight: 'bold', color: 'var(--color-ink)', margin: 0, letterSpacing: '-0.5px' }}>{title}</h1>
                        {assignment?.slot_number ? (
                            <span style={{
                                display: 'inline-flex', alignItems: 'center', gap: '5px',
                                fontSize: '11px', fontWeight: '600',
                                padding: '3px 10px', borderRadius: '16px',
                                backgroundColor: '#fff7ed', color: '#ea580c',
                                border: '1px solid #ffedd5'
                            }}>
                                <Layers size={12} /> Slot {assignment.slot_number}
                            </span>
                        ) : (
                            <span style={{
                                display: 'inline-flex', alignItems: 'center', gap: '5px',
                                fontSize: '11px', fontWeight: '600',
                                padding: '3px 10px', borderRadius: '16px',
                                backgroundColor: 'var(--color-surface, #f1f5f9)', color: 'var(--color-ink-muted, #64748b)',
                                border: '1px solid var(--color-border, #e2e8f0)'
                            }}>
                                Toàn khóa
                            </span>
                        )}
                        {assignment?.ai_declaration_required !== false ? (
                            <span style={{
                                display: 'inline-flex', alignItems: 'center', gap: '5px',
                                fontSize: '11px', fontWeight: '600',
                                padding: '3px 10px', borderRadius: '16px',
                                backgroundColor: 'rgba(79, 70, 229, 0.1)', color: '#4f46e5',
                                border: '1px solid rgba(79, 70, 229, 0.2)'
                            }}>
                                <Sparkles size={12} /> AI Tracking: Enabled
                            </span>
                        ) : (
                            <span style={{
                                display: 'inline-flex', alignItems: 'center', gap: '5px',
                                fontSize: '11px', fontWeight: '600',
                                padding: '3px 10px', borderRadius: '16px',
                                backgroundColor: 'var(--color-surface, #f1f5f9)', color: 'var(--color-ink-muted, #64748b)',
                                border: '1px solid var(--color-border, #e2e8f0)'
                            }}>
                                AI Tracking: Disabled
                            </span>
                        )}
                    </div>
                    <button
                        className="btn btn-secondary"
                        onClick={handleOpenEditModal}
                        style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '8px 14px',
                            borderRadius: 'var(--radius-md)',
                            fontSize: '12px',
                            fontWeight: '600',
                            cursor: 'pointer'
                        }}
                    >
                        <Edit3 size={14} /> Chỉnh sửa bài tập
                    </button>
                </div>
            </div>

            <style>{`
                .custom-scrollbar::-webkit-scrollbar {
                    width: 6px;
                    height: 6px;
                }
                .custom-scrollbar::-webkit-scrollbar-track {
                    background: transparent;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb {
                    background: #cbd5e1;
                    border-radius: 4px;
                }
                .custom-scrollbar::-webkit-scrollbar-thumb:hover {
                    background: #94a3b8;
                }
            `}</style>

            {/* Khu vực nội dung chính 2 cột bên dưới */}
            <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 w-full overflow-hidden">
                {/* CỘT TRÁI — Thông tin bài tập */}
                <div className="lg:col-span-4 min-w-0 h-full overflow-y-auto pr-1.5 space-y-4 custom-scrollbar">
                    <div className="card h-auto" style={{ padding: '20px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontWeight: 'bold', color: 'var(--color-ink)', fontSize: '14px', cursor: 'pointer', marginBottom: '12px' }}>
                            <span>Table of contents</span>
                            <ChevronDown size={14} style={{ color: 'var(--color-ink-muted)' }} />
                        </div>
                        <div style={{ fontSize: '10px', color: 'var(--color-ink-muted)', fontWeight: 'bold', textTransform: 'uppercase', letterSpacing: '1px', marginBottom: '8px' }}>
                            ASSIGNMENTS
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: 'var(--color-primary-bg)', border: '1px solid var(--color-border)', borderRadius: 'var(--radius-md)', padding: '12px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <span style={{ width: '24px', height: '24px', borderRadius: '4px', backgroundColor: 'var(--color-surface)', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    <Briefcase size={12} />
                                </span>
                                <span style={{ fontSize: '12px', fontWeight: '600', color: 'var(--color-ink)' }}>{title}</span>
                            </div>
                            <span style={{ fontSize: '12px', fontWeight: '500', color: 'var(--color-ink-muted)' }}>N/A</span>
                        </div>
                    </div>

                    <div className="card h-auto" style={{ padding: '20px' }}>
                        <h3 style={{ fontWeight: 'bold', color: 'var(--color-ink)', fontSize: '14px', margin: '0 0 10px 0' }}>Mô tả bài tập (Description)</h3>
                        <p style={{ fontSize: '12px', color: 'var(--color-ink-soft)', margin: 0, whiteSpace: 'pre-line', lineHeight: '1.6' }}>
                            {assignment?.description || 'N/A'}
                        </p>
                    </div>

                    <div className="card h-auto" style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <div style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--color-ink)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                                ADDITIONAL FILES & MATERIALS
                            </div>
                            <span style={{ fontSize: '11px', color: 'var(--color-ink-muted)' }}>
                                {(assignment?.materials?.length || assignment?.attachments?.length || 0)} tài liệu
                            </span>
                        </div>

                        <div style={{ fontSize: '12px', color: 'var(--color-ink-soft)' }}>
                            <span style={{ fontWeight: 'bold', color: 'var(--color-ink)' }}>DUE DATE:</span> {assignment?.deadline ? formatDateDMY(assignment.deadline) : 'N/A'}
                        </div>
                        <div style={{ fontSize: '12px', fontWeight: 'bold' }}>
                            <span style={{ color: 'var(--color-ink-soft)', fontWeight: 'normal' }}>(GMT+07)</span>
                            <span style={{ color: 'var(--color-danger)' }}> - MAX SCORE: {assignment?.max_score != null ? assignment.max_score : 'N/A'}</span>
                            <span style={{ color: 'var(--color-primary, #4f46e5)' }}> - WEIGHT: {assignment?.weight != null ? `${assignment.weight}%` : 'N/A'}</span>
                        </div>

                        {/* Render materials */}
                        <div style={{ borderTop: '1px solid var(--color-border)', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                            <span style={{ fontSize: '11px', fontWeight: '700', color: 'var(--color-ink-muted)', textTransform: 'uppercase' }}>
                                Tài liệu đề bài đính kèm
                            </span>
                            {(() => {
                                const materialsList = assignment?.materials || assignment?.attachments || [];
                                if (materialsList.length > 0) {
                                    return materialsList.map((mat) => (
                                        <div
                                            key={mat.id || mat.file_name}
                                            style={{
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'space-between',
                                                padding: '8px 10px',
                                                borderRadius: '8px',
                                                backgroundColor: 'var(--color-surface, #f8fafc)',
                                                border: '1px solid var(--color-border, #e2e8f0)',
                                                fontSize: '12px',
                                                transition: 'all 0.15s ease'
                                            }}
                                        >
                                            <div
                                                onClick={() => setSelectedPreviewMaterial({ ...mat, assignmentId: id })}
                                                style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1, paddingRight: '8px', cursor: 'pointer' }}
                                                title={`Bấm để xem trực tiếp ${mat.file_name}`}
                                            >
                                                <FileText size={15} style={{ color: 'var(--color-primary, #4f46e5)', flexShrink: 0 }} />
                                                <span style={{ fontWeight: '600', color: 'var(--color-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {mat.file_name}
                                                </span>
                                                <span style={{ fontSize: '10px', color: 'var(--color-ink-muted)', fontFamily: 'monospace', flexShrink: 0 }}>
                                                    ({formatFileSize(mat.file_size)})
                                                </span>
                                            </div>
                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                                                <button
                                                    type="button"
                                                    onClick={() => setSelectedPreviewMaterial({ ...mat, assignmentId: id })}
                                                    style={{
                                                        background: 'transparent',
                                                        border: 'none',
                                                        color: 'var(--color-primary, #4f46e5)',
                                                        cursor: 'pointer',
                                                        padding: '4px',
                                                        borderRadius: '4px',
                                                        display: 'flex',
                                                        alignItems: 'center'
                                                    }}
                                                    title="Xem trực tiếp tài liệu"
                                                >
                                                    <Eye size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDownloadMaterial(mat.id, mat.file_name)}
                                                    style={{
                                                        background: 'transparent',
                                                        border: 'none',
                                                        color: 'var(--color-primary, #4f46e5)',
                                                        cursor: 'pointer',
                                                        padding: '4px',
                                                        borderRadius: '4px',
                                                        display: 'flex',
                                                        alignItems: 'center'
                                                    }}
                                                    title="Tải xuống tài liệu"
                                                >
                                                    <Download size={14} />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDeleteMaterial(mat.id, mat.file_name)}
                                                    style={{
                                                        background: 'transparent',
                                                        border: 'none',
                                                        color: 'var(--color-danger, #ef4444)',
                                                        cursor: 'pointer',
                                                        padding: '4px',
                                                        borderRadius: '4px',
                                                        display: 'flex',
                                                        alignItems: 'center'
                                                    }}
                                                    title="Xóa tài liệu này"
                                                >
                                                    <Trash2 size={14} />
                                                </button>
                                            </div>
                                        </div>
                                    ));
                                }
                                return (
                                    <div style={{ fontSize: '11px', color: 'var(--color-ink-muted)', fontStyle: 'italic', padding: '4px 0' }}>
                                        Chưa có tài liệu đính kèm (N/A). Bạn có thể bấm "Chỉnh sửa bài tập" để tải lên file.
                                    </div>
                                );
                            })()}
                        </div>
                    </div>
                </div>

                {/* CỘT PHẢI: Card STUDENT SUBMISSIONS */}
                <div className="lg:col-span-8 min-w-0 h-full bg-white rounded-3xl border border-slate-200/80 shadow-sm flex flex-col overflow-hidden">
                    <div className="px-6 pt-5 pb-3 shrink-0 border-b border-slate-200/80 flex items-center justify-between">
                        <div style={{ fontSize: '14px', fontWeight: 'bold', color: 'var(--color-ink)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                            STUDENT SUBMISSIONS
                        </div>
                        <span style={{ fontSize: '11px', fontWeight: '600', color: 'var(--color-ink-muted)' }}>
                            {submissions?.length || 0} bài nộp
                        </span>
                    </div>

                    <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto px-6 pb-5 custom-scrollbar">
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', textAlign: 'left' }}>
                            <thead className="sticky top-0 bg-white z-10 shadow-sm">
                                <tr style={{ borderBottom: '1px solid var(--color-border)', color: 'var(--color-ink-muted)' }}>
                                    <th style={{ padding: '10px 8px', backgroundColor: '#fff' }} className="whitespace-nowrap">Student</th>
                                    <th style={{ padding: '10px 8px', backgroundColor: '#fff' }} className="whitespace-nowrap">Status</th>
                                    <th style={{ padding: '10px 8px', backgroundColor: '#fff' }} className="whitespace-nowrap">Submitted At</th>
                                    <th style={{ padding: '10px 8px', backgroundColor: '#fff' }} className="whitespace-nowrap">File/Link</th>
                                    <th style={{ padding: '10px 8px', textAlign: 'center', backgroundColor: '#fff' }} className="whitespace-nowrap">AI Audit</th>
                                    <th style={{ padding: '10px 8px', backgroundColor: '#fff' }} className="whitespace-nowrap">Score</th>
                                    <th style={{ padding: '10px 8px', backgroundColor: '#fff' }} className="whitespace-nowrap">Action</th>
                                </tr>
                            </thead>
                                <tbody>
                                    {(() => {
                                        const isAiTrackingEnabled = Boolean(
                                            assignment &&
                                            assignment.ai_declaration_required !== false &&
                                            assignment.ai_declaration_required !== 'false' &&
                                            assignment.ai_tracking_enabled !== false &&
                                            assignment.ai_tracking_enabled !== 'false' &&
                                            assignment.is_ai_enabled !== false &&
                                            assignment.is_ai_enabled !== 'false'
                                        );

                                        return submissions.length > 0 ? submissions.map((sub, index) => {
                                            let files = [];
                                            try {
                                                if (sub.latest_files) {
                                                    files = typeof sub.latest_files === 'string' ? JSON.parse(sub.latest_files) : sub.latest_files;
                                                }
                                            } catch (e) { }

                                            // Xác định điểm hiện tại
                                            const currentScore = sub.score ?? sub.grade?.score;
                                            const maxScore = assignment?.max_score || 10;
                                            const isGraded = (currentScore !== undefined && currentScore !== null) || String(sub.status).toLowerCase() === 'graded' || String(sub.status).toLowerCase() === 'published';
                                            const isSubmitted = sub.status !== 'Missing' && sub.status !== 'missing' && !String(sub.id || '').startsWith('missing-');
                                            const isZeroAi = Boolean(
                                                sub.no_ai_used === true ||
                                                sub.no_ai_used === 'true' ||
                                                sub.noAiUsed === true ||
                                                sub.noAiUsed === 'true' ||
                                                (sub.latest_note && (sub.latest_note.includes('"no_ai_used":true') || sub.latest_note.includes('"no_ai_used": true')))
                                            );
                                            const hasDeclared = isSubmitted && (isZeroAi || isAuditDeclared(sub));

                                            return (
                                                <tr key={sub.id || index} style={{ borderBottom: '1px solid var(--color-border)' }}>
                                                    <td style={{ padding: '8px', fontWeight: 'bold' }}>
                                                        {sub.student_name || sub.student_email || 'Unknown Student'}
                                                        <div style={{ fontSize: '10px', color: 'var(--color-ink-muted)' }}>{sub.student_code || ''}</div>
                                                    </td>
                                                    <td style={{ padding: '8px' }} className="whitespace-nowrap">
                                                        {isGraded ? (
                                                            <span className="badge" style={{ backgroundColor: 'rgba(79, 70, 229, 0.1)', color: '#4f46e5', padding: '4px 8px', fontSize: '10px', border: '1px solid #4f46e5', borderRadius: '4px', fontWeight: 'bold' }}>Graded</span>
                                                        ) : String(sub.status).toLowerCase() === 'submitted' ? (
                                                            <span className="badge" style={{ backgroundColor: 'rgba(34, 197, 94, 0.1)', color: '#16a34a', padding: '4px 8px', fontSize: '10px', border: '1px solid #16a34a', borderRadius: '4px' }}>Submitted</span>
                                                        ) : (
                                                            <span className="badge" style={{ backgroundColor: 'var(--color-border)', color: 'var(--color-ink-soft)', padding: '4px 8px', fontSize: '10px', borderRadius: '4px' }}>{sub.status || 'Missing'}</span>
                                                        )}
                                                    </td>
                                                    <td style={{ padding: '8px' }} className="whitespace-nowrap">
                                                        {sub.submitted_at ? formatDateDMY(sub.submitted_at) : 'N/A'}
                                                    </td>

                                                    <td style={{ padding: '8px' }}>
                                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                                                            {(() => {
                                                                if (!files || files.length === 0) {
                                                                    return <span style={{ fontSize: '11px', color: 'var(--color-ink-muted)' }}>-</span>;
                                                                }
                                                                const primaryFile = files[0];
                                                                const displayFileName =
                                                                    primaryFile.original_name ||
                                                                    primaryFile.name ||
                                                                    primaryFile.file_name ||
                                                                    sub.original_file_name ||
                                                                    'Submission_Package.zip';
                                                                const verBadge =
                                                                    primaryFile.version_number ||
                                                                    (sub.latest_version_no ? `v${sub.latest_version_no}` : null);
                                                                const filesCount =
                                                                    primaryFile.valid_files_count ||
                                                                    (files.length > 1 ? files.length : null);

                                                                return (
                                                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                                                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                                                            <FileIcon size={12} style={{ color: 'var(--color-primary)', flexShrink: 0 }} />
                                                                            <a
                                                                                href="#"
                                                                                style={{ fontSize: '11px', color: 'var(--color-primary)', textDecoration: 'none', fontWeight: '500' }}
                                                                                onClick={(e) => { e.preventDefault(); handleDownloadFile(sub.id, primaryFile.id); }}
                                                                            >
                                                                                {displayFileName}
                                                                            </a>
                                                                        </div>
                                                                        {(verBadge || filesCount) && (
                                                                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '10px', color: '#64748b' }}>
                                                                                {verBadge && (
                                                                                    <span style={{ backgroundColor: '#eef2ff', color: '#4f46e5', padding: '1px 6px', borderRadius: '4px', fontWeight: '700' }}>
                                                                                        {verBadge} (Final)
                                                                                    </span>
                                                                                )}
                                                                                {filesCount && (
                                                                                    <span>• {filesCount} files</span>
                                                                                )}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                );
                                                            })()}
                                                            {/* Ẩn dòng JSON thô Note: {"declarations":...; chỉ hiển thị nếu là text note thuần tuý */}
                                                            {sub.latest_note && !sub.latest_note.includes('"declarations"') && !sub.latest_note.trim().startsWith('{') && (
                                                                <div style={{ fontSize: '10px', color: 'var(--color-ink-soft)', fontStyle: 'italic', marginTop: '4px', maxWidth: '200px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                                    Note: {sub.latest_note}
                                                                </div>
                                                            )}
                                                        </div>
                                                    </td>

                                                    {/* 5. CỘT AI AUDIT (CHÍNH LÀ NƠI CHỨA ICON CON MẮT) */}
                                                    <td style={{ padding: '8px', textAlign: 'center' }}>
                                                        {!isAiTrackingEnabled ? (
                                                            // 1. Bài tập không áp dụng khai báo AI Audit Log
                                                            <span 
                                                                title="Bài tập không áp dụng khai báo AI Audit Log" 
                                                                className="text-slate-300 inline-flex items-center justify-center cursor-default"
                                                                style={{ color: '#cbd5e1', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                                                            >
                                                                <Minus className="w-4 h-4" size={16} />
                                                            </span>
                                                        ) : !isSubmitted ? (
                                                            // 2. Sinh viên chưa nộp bài (disabled)
                                                            <button
                                                                type="button"
                                                                disabled
                                                                title="Sinh viên chưa nộp bài"
                                                                className="w-7 h-7 inline-flex items-center justify-center rounded-full bg-slate-50 text-slate-300 opacity-30 cursor-not-allowed"
                                                                style={{
                                                                    width: '28px',
                                                                    height: '28px',
                                                                    borderRadius: '50%',
                                                                    display: 'inline-flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center',
                                                                    border: '1px solid #e2e8f0',
                                                                    opacity: 0.3,
                                                                    cursor: 'not-allowed',
                                                                }}
                                                            >
                                                                <Eye className="w-4 h-4" size={15} />
                                                            </button>
                                                        ) : isZeroAi ? (
                                                            // 3. Sinh viên cam kết Zero-AI: Hiển thị badge xanh + nút xem
                                                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}>
                                                                <span
                                                                    title="Sinh viên cam kết tự thực hiện 100%, không dùng AI"
                                                                    style={{
                                                                        display: 'inline-flex',
                                                                        alignItems: 'center',
                                                                        gap: '3px',
                                                                        padding: '2px 7px',
                                                                        borderRadius: '9999px',
                                                                        fontSize: '10px',
                                                                        fontWeight: 700,
                                                                        backgroundColor: '#ecfdf5',
                                                                        color: '#047857',
                                                                        border: '1px solid #a7f3d0'
                                                                    }}
                                                                >
                                                                    <CheckCircle size={10} style={{ color: '#059669' }} />
                                                                    <span>Zero-AI (100% Tự làm)</span>
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleOpenAuditModal(sub)}
                                                                    onMouseEnter={() => handleOpenAuditModal(sub)}
                                                                    onMouseLeave={handleCloseAuditModal}
                                                                    title="Xem chi tiết cam kết Zero-AI của sinh viên"
                                                                    className="w-7 h-7 inline-flex items-center justify-center rounded-full transition cursor-pointer bg-emerald-50 text-emerald-600 hover:bg-emerald-100 hover:text-emerald-700"
                                                                    style={{
                                                                        width: '26px',
                                                                        height: '26px',
                                                                        borderRadius: '50%',
                                                                        display: 'inline-flex',
                                                                        alignItems: 'center',
                                                                        justifyContent: 'center',
                                                                        border: '1px solid #a7f3d0',
                                                                        cursor: 'pointer',
                                                                    }}
                                                                >
                                                                    <Eye className="w-3.5 h-3.5" size={13} />
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            // 4. Khai báo AI chuẩn
                                                            <button
                                                                type="button"
                                                                onClick={() => handleOpenAuditModal(sub)}
                                                                onMouseEnter={() => handleOpenAuditModal(sub)}
                                                                onMouseLeave={handleCloseAuditModal}
                                                                title={hasDeclared ? "Xem chi tiết khai báo AI Audit" : "Xem chi tiết AI Audit (Chưa khai báo)"}
                                                                className={`w-7 h-7 inline-flex items-center justify-center rounded-full transition cursor-pointer ${
                                                                    hasDeclared
                                                                        ? 'bg-purple-50 text-purple-600 hover:bg-purple-100 hover:text-purple-700'
                                                                        : 'bg-slate-100 text-slate-600 hover:bg-purple-50 hover:text-purple-600'
                                                                }`}
                                                                style={{
                                                                    width: '28px',
                                                                    height: '28px',
                                                                    borderRadius: '50%',
                                                                    display: 'inline-flex',
                                                                    alignItems: 'center',
                                                                    justifyContent: 'center',
                                                                    border: '1px solid #e2e8f0',
                                                                    cursor: 'pointer',
                                                                }}
                                                            >
                                                                <Eye className="w-4 h-4" size={15} />
                                                            </button>
                                                        )}
                                                    </td>

                                                    {/* CỘT HIỂN THỊ ĐIỂM SỐ */}
                                                    <td style={{ padding: '8px' }} className="whitespace-nowrap">
                                                        {isGraded ? (
                                                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                                                <div style={{ display: 'flex', alignItems: 'baseline', gap: '4px' }}>
                                                                    <span style={{ fontWeight: 'bold', color: '#4f46e5', fontSize: '13px' }}>
                                                                        {Number(currentScore).toFixed(2)}
                                                                    </span>
                                                                    <span style={{ fontSize: '10px', color: 'var(--color-ink-muted)' }}>
                                                                        / {maxScore}
                                                                    </span>
                                                                </div>
                                                                {sub.rubrics && (
                                                                    <span style={{ fontSize: '9px', color: '#6366f1', fontWeight: '600' }}>
                                                                        5 Rubrics mapped
                                                                    </span>
                                                                )}
                                                                {sub.feedback && (
                                                                    <span style={{ fontSize: '10px', color: 'var(--color-ink-muted)', maxWidth: '140px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={sub.feedback}>
                                                                        {sub.feedback}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        ) : (
                                                            <span style={{ color: 'var(--color-ink-muted)', fontSize: '11px' }}>Chưa chấm</span>
                                                        )}
                                                    </td>

                                                    {/* CỘT THAO TÁC */}
                                                    <td style={{ padding: '8px' }} className="whitespace-nowrap">
                                                        <button
                                                            className="btn btn-primary"
                                                            style={{
                                                                padding: '4px 12px',
                                                                fontSize: '10px',
                                                                opacity: sub.status === 'Missing' ? 0.5 : 1,
                                                                cursor: sub.status === 'Missing' ? 'not-allowed' : 'pointer',
                                                                backgroundColor: isGraded ? 'var(--color-border)' : undefined,
                                                                color: isGraded ? 'var(--color-ink)' : undefined
                                                            }}
                                                            disabled={sub.status === 'Missing'}
                                                            onClick={() => {
                                                                navigate(`/lecturer/assignments/${id}/submissions/${sub.id}/grade`, {
                                                                    state: {
                                                                        ...sub,
                                                                        class_id: assignment?.class_id,
                                                                        classId: assignment?.class_id,
                                                                        className: assignment?.class_name || assignment?.class_code,
                                                                        classCode: assignment?.class_code,
                                                                        courseName: assignment?.subject_name || assignment?.course_name || assignment?.class_name,
                                                                        courseTitle: assignment?.subject_name || assignment?.course_name || assignment?.class_name,
                                                                        subjectName: assignment?.subject_name,
                                                                        subjectCode: assignment?.subject_code,
                                                                        assignmentTitle: assignment?.title,
                                                                        assignmentId: id,
                                                                    }
                                                                });
                                                            }}
                                                        >
                                                            {isGraded ? 'Sửa điểm' : 'Grade'}
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        }) : (
                                            <tr>
                                                <td colSpan="7" style={{ padding: '16px', textAlign: 'center', color: 'var(--color-ink-muted)' }}>No submissions yet.</td>
                                            </tr>
                                        );
                                    })()}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

            {/* MODAL CHẤM ĐIỂM */}
            {isGradingModalOpen && selectedSubmission && createPortal(
                <div style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.5)',
                    zIndex: 99999,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center' // 🟢 Đã sửa từ 'justify' thành 'justifyContent'
                }}>
                    <div className="card animate-fade-in" style={{
                        width: '100%',
                        maxWidth: '400px',
                        backgroundColor: '#fff',
                        borderRadius: '12px',
                        padding: '24px',
                        boxShadow: '0 10px 25px rgba(0,0,0,0.1)'
                    }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--color-border)', paddingBottom: '16px', marginBottom: '20px' }}>
                            <h2 style={{ fontSize: '16px', fontWeight: 'bold', margin: 0, color: 'var(--color-ink)' }}>
                                Chấm bài: {selectedSubmission.student_name || selectedSubmission.student_email}
                            </h2>
                            <button onClick={() => setIsGradingModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-ink-muted)' }}>
                                <XIcon size={20} />
                            </button>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                            <div>
                                <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '8px', color: 'var(--color-ink)' }}>
                                    Điểm số (Max: {assignment?.max_score || 10}) <span style={{ color: 'red' }}>*</span>
                                </label>
                                <input
                                    type="number"
                                    max={assignment?.max_score || 10} min={0} step="0.5"
                                    value={gradeForm.score}
                                    onChange={(e) => setGradeForm({ ...gradeForm, score: e.target.value })}
                                    style={{ width: '100%', padding: '8px 12px', border: '1px solid var(--color-border)', borderRadius: '6px', outline: 'none' }}
                                    placeholder="Nhập điểm số..."
                                />
                            </div>

                            <div>
                                <label style={{ display: 'block', fontSize: '12px', fontWeight: '600', marginBottom: '8px', color: 'var(--color-ink)' }}>
                                    Nhận xét (Feedback)
                                </label>
                                <textarea
                                    rows={3}
                                    value={gradeForm.feedback}
                                    onChange={(e) => setGradeForm({ ...gradeForm, feedback: e.target.value })}
                                    style={{ width: '100%', padding: '8px 12px', border: '1px solid var(--color-border)', borderRadius: '6px', outline: 'none', resize: 'vertical' }}
                                    placeholder="Nhập nhận xét..."
                                />
                            </div>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
                            <button
                                onClick={() => setIsGradingModalOpen(false)}
                                style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid var(--color-border)', backgroundColor: '#fff', cursor: 'pointer', fontSize: '12px', fontWeight: '600' }}
                            >
                                Hủy
                            </button>
                            <button
                                onClick={handleSaveGrade}
                                disabled={isSavingGrade}
                                style={{ padding: '8px 16px', borderRadius: '6px', border: 'none', backgroundColor: 'var(--color-primary)', color: '#fff', cursor: isSavingGrade ? 'not-allowed' : 'pointer', fontSize: '12px', fontWeight: '600' }}
                            >
                                {isSavingGrade ? 'Đang lưu...' : 'Lưu điểm'}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* MODAL CHỈNH SỬA BÀI TẬP */}
            {isEditModalOpen && (
                <AssignmentFormModal
                    isOpen={isEditModalOpen}
                    onClose={() => setIsEditModalOpen(false)}
                    mode="edit"
                    initialData={{
                        ...assignment,
                        submission_count: submissions?.length ?? assignment?.submission_count ?? 0
                    }}
                    classId={assignment?.class_id || assignment?.classId}
                    onSubmit={handleSaveEdit}
                    isSubmitting={isSavingEdit}
                    onDeleteExistingMaterial={handleDeleteMaterial}
                />
            )}

            {/* MODAL CHI TIẾT KHAI BÁO AI AUDIT LOG (5 TIÊU CHÍ RUBRICS) */}
            {selectedAuditSub && (
                <AIAuditDetailModal
                    isOpen={Boolean(selectedAuditSub)}
                    onClose={() => {
                        if (hoverAuditTimeoutRef.current) {
                            clearTimeout(hoverAuditTimeoutRef.current);
                            hoverAuditTimeoutRef.current = null;
                        }
                        setSelectedAuditSub(null);
                    }}
                    onMouseEnter={handleModalMouseEnter}
                    onMouseLeave={handleModalMouseLeave}
                    declarationData={
                        selectedAuditSub.declarations ||
                        selectedAuditSub.ai_declarations ||
                        selectedAuditSub.aiAuditLog ||
                        selectedAuditSub.ai_audit_log ||
                        selectedAuditSub.latest_note ||
                        selectedAuditSub.note
                    }
                    studentName={selectedAuditSub.student_name}
                    studentCode={selectedAuditSub.student_code}
                    assignment={assignment}
                />
            )}

            {/* MODAL XEM TRỰC TIẾP TÀI LIỆU HỌC TẬP / FILE ĐÍNH KÈM */}
            {selectedPreviewMaterial && (
                <MaterialPreviewModal
                    isOpen={Boolean(selectedPreviewMaterial)}
                    onClose={() => setSelectedPreviewMaterial(null)}
                    material={selectedPreviewMaterial}
                />
            )}
        </div>
    );
}
