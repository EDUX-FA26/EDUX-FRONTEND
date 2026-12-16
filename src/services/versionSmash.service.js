import api from '../config/axios.config';

const VersionSmashService = {
    async uploadZip(assignmentId, file, releaseNote = '') {
        const formData = new FormData();
        formData.append('assignmentId', assignmentId);
        formData.append('releaseNote', releaseNote);
        formData.append('file', file);

        const res = await api.post('/versions/upload', formData, {
            schoolScoped: true,
            headers: { 'Content-Type': 'multipart/form-data' },
            timeout: 120000,
        });
        return res.data;
    },

    async getMyByAssignment(assignmentId) {
        const res = await api.get(`/versions/assignment/${assignmentId}/my`, {
            schoolScoped: true,
        });
        return res.data;
    },

    async getBySubmission(submissionId) {
        const res = await api.get(`/versions/submission/${submissionId}`, {
            schoolScoped: true,
        });
        return res.data;
    },

    async activateVersion(versionId) {
        const res = await api.patch(`/versions/${versionId}/activate`, {}, {
            schoolScoped: true,
        });
        return res.data;
    },

    async getDiffOverview(baseId, targetId) {
        const params = { targetId };
        if (baseId) params.baseId = baseId;
        const res = await api.get('/versions/diff', {
            params,
            schoolScoped: true,
        });
        return res.data;
    },

    async getSideBySideFileDiff(baseId, targetId, filePath, previousPath = null) {
        const params = { targetId, filePath };
        if (baseId) params.baseId = baseId;
        if (previousPath) params.previousPath = previousPath;
        const res = await api.get('/versions/diff/file', {
            params,
            schoolScoped: true,
        });
        return res.data;
    },

    async getSimilarityReport(versionId) {
        const res = await api.get(`/versions/${versionId}/similarity`, {
            schoolScoped: true,
        });
        return res.data;
    },
};

export default VersionSmashService;
