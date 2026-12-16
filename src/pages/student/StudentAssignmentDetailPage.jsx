import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import AssignmentService from '../../services/assignment.service';
import SubmissionService from '../../services/submission.service';
import { formatDateDMY } from '../../helper/dateFormat';
import StudentAssignmentFlow, {
  INITIAL_DECLARATIONS
} from '../../components/student/StudentAssignmentFlow';
import StudentVersionSmashPanel from '../../components/version-smash/StudentVersionSmashPanel';
import { normalizeAuditData } from '../../helper/aiAuditHelper';

export default function StudentAssignmentDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const location = useLocation();

    const [assignment, setAssignment] = useState(null);
    const [submission, setSubmission] = useState(null);
    const [detailedSubmission, setDetailedSubmission] = useState(null);
    const [loading, setLoading] = useState(true);

    const fetchDetail = async () => {
        try {
            if (id) {
                // 1. Fetch real assignment detail
                try {
                    const res = await AssignmentService.getAssignmentDetail(id);
                    const data = res?.data || res;
                    if (data) setAssignment(data);
                } catch (e) {
                    console.error("Failed to fetch assignment detail:", e);
                }

                // 2. Fetch real student submission for this assignment
                try {
                    const subData = await SubmissionService.getMySubmissions({ assignment_id: id });
                    let sub = null;
                    if (subData && subData.data && subData.data.length > 0) {
                        sub = subData.data[0];
                    }

                    if (sub && sub.id) {
                        try {
                            const detail = await SubmissionService.getSubmissionById(sub.id, true);
                            if (detail?.success && detail?.data) {
                                setDetailedSubmission(detail.data);
                                sub = {
                                    ...sub,
                                    ...detail.data
                                };
                            }
                        } catch (err) {
                            console.error("Failed to fetch detailed submission:", err);
                        }
                        setSubmission(sub);
                    } else {
                        setSubmission(null);
                        setDetailedSubmission(null);
                    }
                } catch (e) {
                    console.error("Failed to fetch student submission:", e);
                    setSubmission(null);
                    setDetailedSubmission(null);
                }
            }
        } catch (error) {
            console.error("Failed to load assignment page:", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDetail();
    }, [id]);

    const title = submission?.assignment_title || assignment?.title || 'N/A';

    const rawEffectiveScore = submission?.score ?? detailedSubmission?.score ?? null;
    const effectiveScore = rawEffectiveScore != null ? Number(rawEffectiveScore) : null;
    const effectiveFeedback = submission?.feedback ?? detailedSubmission?.feedback ?? '';
    const isResubmitRequested =
        submission?.status?.toLowerCase() === 'resubmission_requested' ||
        submission?.status?.toLowerCase() === 'resubmit_requested' ||
        submission?.status?.toLowerCase() === 'resubmit requested' ||
        submission?.status?.toLowerCase() === 'resubmission requested' ||
        detailedSubmission?.status?.toLowerCase() === 'resubmission_requested' ||
        detailedSubmission?.status?.toLowerCase() === 'resubmit_requested' ||
        detailedSubmission?.status?.toLowerCase() === 'resubmit requested' ||
        detailedSubmission?.status?.toLowerCase() === 'resubmission requested';
    const isGraded = !isResubmitRequested && (
        effectiveScore != null ||
        submission?.status === 'graded' ||
        submission?.status === 'GRADED' ||
        submission?.status === 'Graded' ||
        detailedSubmission?.status === 'graded' ||
        detailedSubmission?.status === 'GRADED' ||
        detailedSubmission?.status === 'Graded'
    );

    const targetClassId =
        assignment?.class_id ||
        assignment?.classId ||
        assignment?.class?.id ||
        location.state?.classId ||
        location.state?.class_id ||
        assignment?.course_id ||
        assignment?.courseId;

    const handleBackToCourse = () => {
        if (targetClassId) {
            navigate(`/student/classes/${targetClassId}`);
        } else {
            navigate('/student/classes');
        }
    };

    // Format Assignment from DB for StudentAssignmentFlow
    const formattedAssignment = {
        id: id || '',
        title: title,
        courseCode: assignment?.course_code || assignment?.subject_code || assignment?.class_code || 'N/A',
        courseTitle: assignment?.course_name || assignment?.subject_name || assignment?.class_name || 'N/A',
        classId: targetClassId,
        class_id: targetClassId,
        dueDate: assignment?.deadline ? formatDateDMY(assignment.deadline) : 'N/A',
        deadlineRaw: assignment?.deadline || null,
        allowLateSubmission: Boolean(assignment?.allow_late_submission),
        content: assignment?.description || 'N/A',
        maxScore: assignment?.max_score != null ? Number(assignment.max_score) : 10,
        weight: assignment?.weight != null ? Number(assignment.weight) : null,
        instructor: {
            name: assignment?.lecturer_name || assignment?.lecturer?.name || 'N/A',
            role: 'Giảng viên'
        },
        additionalFiles: ((assignment?.materials && assignment.materials.length > 0) ? assignment.materials : (assignment?.attachments || []))
            .map(m => ({
                id: m.id,
                name: m.file_name,
                file_name: m.file_name,
                size: typeof m.file_size === 'number'
                    ? (m.file_size > 1048576 ? `${(m.file_size / 1048576).toFixed(1)} MB` : `${(m.file_size / 1024).toFixed(1)} KB`)
                    : (m.file_size || 'N/A'),
                file_size: m.file_size,
                file_type: m.file_type,
                url: m.url || m.preview_url || m.download_url || '#',
                download_url: m.download_url,
                preview_url: m.preview_url,
                materialId: m.id,
                assignmentId: assignment?.id || id
            })),
        score: effectiveScore,
        aiDeclarationRequired: assignment?.ai_declaration_required !== false,
        minAiInteractions: assignment?.min_ai_interactions != null ? Number(assignment.min_ai_interactions) : 1,
        maxAiInteractions: assignment?.max_ai_interactions != null ? Number(assignment.max_ai_interactions) : 20,
        rubric_configs: assignment?.rubric_configs || assignment?.rubricConfigs || [],
        rubricConfigs: assignment?.rubric_configs || assignment?.rubricConfigs || [],
    };

    // Format real Submission data from backend if present, else null
    let formattedSubmission = null;

    if (submission) {
        let submittedFile = null;
        const latestVer = detailedSubmission?.versions?.find(v => v.is_latest) || detailedSubmission?.versions?.[0];
        let files = [];
        if (latestVer?.files) {
            try {
                files = typeof latestVer.files === 'string' ? JSON.parse(latestVer.files) : latestVer.files;
            } catch (e) {}
        } else if (submission.latest_files) {
            try {
                files = typeof submission.latest_files === 'string' ? JSON.parse(submission.latest_files) : submission.latest_files;
            } catch (e) {}
        } else if (submission.file) {
            files = [submission.file];
        }

        if (files && files.length > 0) {
            const f = files[0];
            submittedFile = {
                id: f.id,
                name: f.name || f.filename || 'Submitted_File',
                size: Number(f.size || 0),
                type: f.type || f.mime_type || 'application/octet-stream',
                url: f.url || f.file_url
            };
        }

        // Parse declarations & scopes using normalizeAuditData
        let parsedDeclarations = INITIAL_DECLARATIONS;
        let parsedScopes = null;
        let auditNoAiUsed = false;
        let auditNoAiNote = null;
        try {
            const noteData = latestVer?.note || submission?.latest_note || submission?.note;
            if (noteData) {
                const normalized = normalizeAuditData(noteData);
                auditNoAiUsed = Boolean(normalized.no_ai_used || normalized.noAiUsed);
                auditNoAiNote = normalized.no_ai_note || normalized.noAiNote || null;
                if (normalized.scopes && normalized.scopes.length > 0) {
                    parsedScopes = normalized.scopes;
                    parsedDeclarations = normalized.scopes[0].declarations || parsedDeclarations;
                } else if (normalized.declarations) {
                    parsedDeclarations = normalized.declarations;
                }
            }
        } catch (e) {}

        const isNoAiUsed = Boolean(
            submission.no_ai_used === true ||
            submission.no_ai_used === 'true' ||
            submission.noAiUsed === true ||
            detailedSubmission?.no_ai_used === true ||
            detailedSubmission?.noAiUsed === true ||
            auditNoAiUsed
        );
        const noAiNote = submission.no_ai_note || submission.noAiNote || detailedSubmission?.no_ai_note || detailedSubmission?.noAiNote || auditNoAiNote || null;

        const isDraft = submission.status === 'draft';
        const submissionTime = submission.submitted_at || latestVer?.submitted_at;
        const editedTime = submission.updated_at || latestVer?.updated_at || submission.last_submitted_at;

        let statusText = 'Submitted';
        if (isResubmitRequested) {
            statusText = 'Resubmission Requested';
        } else if (isGraded) {
            statusText = 'Graded';
        } else if (isDraft) {
            statusText = 'Draft';
        }

        const resubmitReason = submission?.resubmit_reason || detailedSubmission?.resubmit_reason || null;
        const resubmitRequestedAt = submission?.resubmit_requested_at || detailedSubmission?.resubmit_requested_at || null;

        formattedSubmission = {
            id: submission.id,
            status: statusText,
            submittedAt: isDraft ? null : (submissionTime ? formatDateDMY(submissionTime) : 'N/A'),
            lastEditedAt: editedTime ? formatDateDMY(editedTime) : null,
            version: latestVer?.version_no || detailedSubmission?.versions?.length || submission.version || 1,
            file: submittedFile,
            feedback: effectiveFeedback || (isGraded ? 'Bài nộp đã được chấm điểm hoàn tất.' : isDraft ? '' : 'Chưa có nhận xét. Bài nộp đang chờ giảng viên chấm điểm.'),
            transparencyScore: isNoAiUsed ? 100 : (submission.transparencyScore || (parsedScopes ? 95 : null)),
            declarations: parsedDeclarations,
            scopes: parsedScopes || submission.scopes,
            no_ai_used: isNoAiUsed,
            noAiUsed: isNoAiUsed,
            no_ai_note: noAiNote,
            noAiNote: noAiNote,
            score: isResubmitRequested ? null : effectiveScore,
            previousScore: effectiveScore,
            resubmitReason,
            resubmitRequestedAt,
            grade: {
                score: isResubmitRequested ? null : effectiveScore,
                max_score: submission.max_score || detailedSubmission?.max_score || 10,
                feedback: effectiveFeedback
            }
        };
    }

    // Handle API Submit (Lưu nháp hoặc Nộp chính thức)
    const handleApiSubmit = async ({ assignmentId, file, declarations, scopes, isEdit, isDraft, no_ai_used, no_ai_note }) => {
        const rawFile = file instanceof File ? file : null;
        const notePayload = JSON.stringify({
            version: "2.0",
            scopes: scopes || [
              {
                id: "default",
                scope_title: "Khai báo tổng quan",
                scope_description: "",
                declarations,
              }
            ],
            declarations: declarations || scopes?.[0]?.declarations,
            isEdit,
            isDraft: Boolean(isDraft),
            savedAt: new Date().toISOString(),
            no_ai_used: Boolean(no_ai_used),
            no_ai_note: no_ai_note || null,
        });

        if (id) {
            const extra = { no_ai_used: Boolean(no_ai_used), no_ai_note: no_ai_note || null };
            if (isDraft) {
                await SubmissionService.saveDraft(id, rawFile, notePayload, extra);
            } else {
                await SubmissionService.submitFinal(id, rawFile, notePayload, extra);
            }
        }

        // Refresh submission data
        await fetchDetail();
        return true;
    };

    // Handle Silent Auto-Save Draft File
    const handleSaveDraftFile = async (file, onUploadProgress) => {
        if (!id) return null;
        return await SubmissionService.saveDraftFile(id, file, onUploadProgress);
    };

    // Handle Remove Draft File
    const handleRemoveDraftFile = async () => {
        if (!id) return null;
        return await SubmissionService.removeDraftFile(id);
    };

    // Handle Silent Auto-Save Draft Declarations
    const handleSaveDraftDeclarations = async ({ scopes, declarations, note, no_ai_used, no_ai_note }) => {
        if (!id) return null;
        return await SubmissionService.saveDraftDeclarations(id, {
            scopes,
            ai_declarations: declarations,
            note,
            no_ai_used: Boolean(no_ai_used),
            no_ai_note: no_ai_note || null,
        });
    };

    // Handle AI Pre-submission Sanity Check
    const handleRunSanityCheck = async (payload) => {
        if (!id) return null;
        return await SubmissionService.runSanityCheck(id, payload);
    };

    // Handle Supplement AI Declarations
    const handleSupplementDeclarations = async ({ scopes, declarations, note }) => {
        if (!id) return null;
        await SubmissionService.supplementDeclarations(id, { scopes, ai_declarations: declarations, note });
        await fetchDetail();
        return true;
    };

    if (loading) {
        return (
            <div
                className="w-full max-w-[1600px] mx-auto min-w-0 min-h-[calc(100vh-64px)] bg-[#F8FAFC] px-4 sm:px-5 lg:px-6 xl:px-8 pb-8 space-y-6 animate-pulse"
                style={{
                    marginTop: 'calc(-1 * var(--dashboard-header-height, 64px))',
                    paddingTop: '20px',
                }}
            >
                <div className="h-6 bg-slate-200 rounded w-1/4"></div>
                <div className="h-10 bg-slate-200 rounded w-1/2"></div>
                <div className="grid grid-cols-12 gap-4 lg:gap-6">
                    <div className="col-span-12 lg:col-span-4 h-96 bg-slate-200 rounded-3xl"></div>
                    <div className="col-span-12 lg:col-span-8 h-96 bg-slate-200 rounded-3xl"></div>
                </div>
            </div>
        );
    }

    return (
        <StudentAssignmentFlow
            initialAssignment={formattedAssignment}
            initialSubmission={formattedSubmission}
            onBackToCourse={handleBackToCourse}
            onSubmitApiHandler={handleApiSubmit}
            onSaveDraftFile={handleSaveDraftFile}
            onRemoveDraftFile={handleRemoveDraftFile}
            onSaveDraftDeclarations={handleSaveDraftDeclarations}
            onSupplementDeclarations={handleSupplementDeclarations}
            onRunSanityCheck={handleRunSanityCheck}
            rightColumnExtra={
                <StudentVersionSmashPanel
                    assignmentId={id}
                    deadlineRaw={formattedAssignment?.deadlineRaw}
                    isGraded={String(formattedSubmission?.status || '').toLowerCase() === 'graded'}
                    refreshKey={`${formattedSubmission?.version || 0}-${formattedSubmission?.submittedAt || ''}`}
                    onVersionSynced={fetchDetail}
                />
            }
        />
    );
}
