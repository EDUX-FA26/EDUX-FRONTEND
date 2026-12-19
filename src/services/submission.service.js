import api from '../config/axios.config';

/**
 * Cấu hình riêng cho các tác vụ AI chạy lâu (auditRubric, AST viva, sanity-check):
 * - Nới timeout lên 270000ms (270 giây) cho Local AI
 * - Nếu có VITE_API_BASE_URL trên production, gọi trực tiếp Backend để tránh giới hạn timeout của Vercel Rewrite Proxy
 */
function buildLongRunningAiConfig(extraConfig = {}) {
    const directBase = import.meta.env.VITE_API_BASE_URL?.trim();
    const config = {
        schoolScoped: true,
        timeout: 270000,
        ...extraConfig,
    };
    if (directBase && import.meta.env.PROD) {
        const normalized = directBase.replace(/\/+$/, '');
        config.baseURL = normalized.endsWith('/api') ? normalized : `${normalized}/api`;
    }
    return config;
}

const SubmissionService = {
    /**
     * Nộp bài hoặc lưu nháp bài tập (tương thích ngược)
     */
    async submitAssignment(assignmentId, file, note, isDraft = false, extra = {}) {
        if (isDraft) {
            return this.saveDraft(assignmentId, file, note, extra);
        }
        return this.submitFinal(assignmentId, file, note, extra);
    },

    /**
     * 1. Lưu bản nháp bài nộp (Save Draft - legacy)
     */
    async saveDraft(assignmentId, file, note, extra = {}) {
        const formData = new FormData();
        if (file) formData.append('files', file);
        if (note) formData.append('note', note);
        formData.append('is_draft', 'true');
        if (extra?.no_ai_used !== undefined) {
            formData.append('no_ai_used', String(extra.no_ai_used));
        }
        if (extra?.no_ai_note !== undefined && extra?.no_ai_note !== null) {
            formData.append('no_ai_note', extra.no_ai_note);
        }

        const response = await api.post(`/submissions/${assignmentId}/draft`, formData, {
            headers: {
                'Content-Type': 'multipart/form-data'
            },
            schoolScoped: true
        });
        return response.data;
    },

    /**
     * 1a. Silent Auto-Save Draft File (Upload ngầm)
     */
    async saveDraftFile(assignmentId, file, onUploadProgress) {
        const formData = new FormData();
        if (file) formData.append('file', file);

        const response = await api.post(`/submissions/${assignmentId}/draft-file`, formData, {
            headers: {
                'Content-Type': 'multipart/form-data'
            },
            onUploadProgress,
            schoolScoped: true
        });
        return response.data;
    },

    /**
     * 1b. Xóa file trong bản nháp ngầm
     */
    async removeDraftFile(assignmentId) {
        const response = await api.delete(`/submissions/${assignmentId}/draft-file`, {
            schoolScoped: true
        });
        return response.data;
    },

    /**
     * 1c. Silent Auto-Save Draft Declarations (Debounce text khai báo AI)
     */
    async saveDraftDeclarations(assignmentId, payload = {}) {
        const response = await api.patch(`/submissions/${assignmentId}/draft-declarations`, payload, {
            schoolScoped: true
        });
        return response.data;
    },

    /**
     * 1d. Bổ sung khai báo AI sau khi giảng viên bật AI Audit Log
     */
    async supplementDeclarations(assignmentId, payload = {}) {
        const response = await api.patch(`/submissions/${assignmentId}/supplement-declarations`, payload, {
            schoolScoped: true
        });
        return response.data;
    },

    /**
     * 2. Nộp bài chính thức (Submit Final)
     */
    async submitFinal(assignmentId, file, note, extra = {}) {
        const formData = new FormData();
        if (file) formData.append('files', file);
        if (note) formData.append('note', note);
        if (extra?.no_ai_used !== undefined) {
            formData.append('no_ai_used', String(extra.no_ai_used));
        }
        if (extra?.no_ai_note !== undefined && extra?.no_ai_note !== null) {
            formData.append('no_ai_note', extra.no_ai_note);
        }

        const response = await api.post(`/submissions/${assignmentId}/submit-final`, formData, {
            headers: {
                'Content-Type': 'multipart/form-data'
            },
            schoolScoped: true
        });
        return response.data;
    },

    /**
     * Lấy bài nộp của chính sinh viên cho 1 bài tập cụ thể
     */
    async getMySubmissionByAssignment(assignmentId) {
        const response = await api.get(`/submissions/assignments/${assignmentId}/my-submission`, {
            schoolScoped: true
        });
        return response.data;
    },

    async getAssignmentSubmissions(assignmentId, query = {}) { 
        const params = new URLSearchParams(query).toString(); 
        const url = params ? `/submissions/assignments/${assignmentId}?${params}` : `/submissions/assignments/${assignmentId}`; 
        const response = await api.get(url, { schoolScoped: true }); 
        return response.data; 
    },

    async getSubmissionById(id, includeHistory = false) {
        const response = await api.get(`/submissions/${id}?include_history=${includeHistory}`, {
            schoolScoped: true
        });
        return response.data;
    },

    async getSubmissionFile(submissionId, fileId) {
        const response = await api.get(`/submissions/${submissionId}/files/${fileId}`, {
            schoolScoped: true
        });
        return response.data;
    },

    async getSubmissionFileContent(submissionId, fileId) {
        const query = fileId ? `?fileId=${fileId}` : '';
        const response = await api.get(`/submissions/${submissionId}/file-content${query}`, {
            schoolScoped: true
        });
        return response.data;
    },

    async auditRubric(submissionId, payload = {}) {
        const response = await api.post(
            `/submissions/${submissionId}/ai-rubric`,
            payload,
            buildLongRunningAiConfig()
        );
        return response.data;
    },

    /**
     * 3. AI Pre-submission Sanity Check (Chẩn đoán nhanh bài nháp)
     */
    async runSanityCheck(assignmentId, payload = {}) {
        const response = await api.post(
            `/submissions/${assignmentId}/sanity-check`,
            payload,
            buildLongRunningAiConfig()
        );
        return response.data;
    },

    async getMySubmissions(query = {}) {
        const params = new URLSearchParams(query).toString();
        const url = params ? `/submissions/my-submissions?${params}` : '/submissions/my-submissions';
        const response = await api.get(url, { schoolScoped: true });
        return response.data;
    },

    /**
     * Review / status-update a submission (Giảng viên: request resubmit, v.v.)
     * PATCH /submissions/:id/review
     */
    async reviewSubmission(submissionId, payload = {}) {
        const response = await api.patch(`/submissions/${submissionId}/review`, payload, {
            schoolScoped: true,
        });
        return response.data;
    },

    /**
     * Shorthand: yêu cầu sinh viên nộp lại bài
     * PATCH /submissions/:id/review  { status: 'resubmission_requested', resubmit_reason, note }
     */
    async requestResubmit(submissionId, reason = '') {
        return this.reviewSubmission(submissionId, {
            status: 'resubmission_requested',
            resubmit_reason: reason,
            note: reason,
        });
    },
};

export default SubmissionService;
