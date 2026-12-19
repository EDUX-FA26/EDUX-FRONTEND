import React, { useState, useEffect, useMemo, useCallback, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Sparkles,
  BookmarkCheck,
  Play,
  ExternalLink,
  Trash2,
  Layers,
  BookOpen,
  Check,
  RefreshCw,
  FolderHeart,
} from 'lucide-react';
import ClassService from '../../services/class.service';
import LearningService from '../../services/learning.service';
import FlashcardService from '../../services/flashcard.service';
import { formatShortDate } from '../../helper/focusFormat';

const ACTIVITY_LABEL = {
  review: 'Ôn tập lý thuyết',
  practice: 'Luyện tập giải đề',
  diagnostic: 'Khảo sát năng lực',
};

function getTodayVN() {
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function FocusPresetsPanel({
  suggestions = [],
  loadingSuggestions = false,
  todos = [],
  hasActiveSession = false,
  customPresets = [],
  onSavePreset,
  onApplyPreset,
  onDeletePreset,
  onAddFromPlan,
  onBulkAddFromPlan,
  onStartFromPlan,
  onAddResourceTodo,
  onOpenFlashcardDeck,
  onRefreshSuggestions,
  onClose,
}) {
  const navigate = useNavigate();

  // Tab chính: 'edux' | 'custom'
  const [activeTab, setActiveTab] = useState('edux');
  // Sub-tab trong Gợi ý EduX: 'plan' | 'extras'
  const [eduxSubTab, setEduxSubTab] = useState('plan');
  // Lọc theo môn học trong Study Plan
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState('all');

  // Inline save preset
  const [isSavingPreset, setIsSavingPreset] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState('');

  // Loading states
  const [busyKey, setBusyKey] = useState(null);
  const [bulkAdding, setBulkAdding] = useState(false);

  // Dữ liệu bổ sung từ EduX: Môn học, Review Topics, Flashcards
  const [subjects, setSubjects] = useState([]);
  const [genSubjectId, setGenSubjectId] = useState('');
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [genError, setGenError] = useState('');

  const [reviewTopics, setReviewTopics] = useState([]);
  const [flashcardDecks, setFlashcardDecks] = useState([]);
  const [loadingExtras, setLoadingExtras] = useState(true);

  const showToast = useCallback((msg) => {
    setFeedbackMsg(msg);
    setTimeout(() => {
      setFeedbackMsg((cur) => (cur === msg ? '' : cur));
    }, 2600);
  }, []);

  // Tải môn học, Review Topics và Flashcard Decks khi mở Presets
  useEffect(() => {
    let cancelled = false;

    async function loadEduxExtras() {
      setLoadingExtras(true);
      try {
        const [classesRes, decksRes] = await Promise.allSettled([
          ClassService.getMyClasses(),
          FlashcardService.getDecks({ limit: 8 }),
        ]);

        // 1. Môn học đang tham gia
        const subjectMap = new Map();
        if (classesRes.status === 'fulfilled') {
          const raw = classesRes.value?.data;
          const classes = Array.isArray(raw) ? raw : raw?.data || [];
          for (const cls of classes) {
            if (cls.subject_id && !subjectMap.has(cls.subject_id)) {
              subjectMap.set(cls.subject_id, {
                id: cls.subject_id,
                name: cls.subject_name || 'Môn học',
                code: cls.subject_code || '',
              });
            }
          }
        }
        const subjectList = [...subjectMap.values()];
        if (!cancelled) {
          setSubjects(subjectList);
          if (subjectList.length > 0) {
            setGenSubjectId((prev) => prev || subjectList[0].id);
          }
        }

        // 2. Flashcard Decks
        if (decksRes.status === 'fulfilled' && !cancelled) {
          const rawDecks = decksRes.value?.data;
          const deckList = Array.isArray(rawDecks) ? rawDecks : rawDecks?.items || [];
          setFlashcardDecks(deckList.slice(0, 8));
        }

        // 3. Review Topics (chủ đề cần ôn theo từng môn)
        if (subjectList.length > 0) {
          const reviewResults = await Promise.allSettled(
            subjectList.slice(0, 5).map((sj) =>
              LearningService.getStudentReviewTopics(sj.id).then((res) => ({
                subject: sj,
                items: Array.isArray(res?.data) ? res.data : [],
              }))
            )
          );
          const seenTopic = new Set();
          const mergedTopics = [];
          for (const r of reviewResults) {
            if (r.status !== 'fulfilled') continue;
            for (const item of r.value.items) {
              const tId = item.topicId || item.topic_id;
              if (!tId || seenTopic.has(tId)) continue;
              seenTopic.add(tId);
              mergedTopics.push({
                id: item.id || tId,
                topicId: tId,
                topicName: item.topicName || item.topic_name || 'Chủ đề cần ôn',
                priority: String(item.priority || 'HIGH').toUpperCase(),
                reason: item.reason || 'Chủ đề được gợi ý ôn tập trọng tâm',
                subject: r.value.subject,
              });
            }
          }
          if (!cancelled) setReviewTopics(mergedTopics);
        }
      } catch (err) {
        console.warn('Không tải được gợi ý mở rộng EduX:', err);
      } finally {
        if (!cancelled) setLoadingExtras(false);
      }
    }

    loadEduxExtras();
    return () => {
      cancelled = true;
    };
  }, []);

  // Danh sách môn có trong Study Plan suggestions
  const planSubjects = useMemo(() => {
    const map = new Map();
    for (const s of suggestions) {
      if (s.subject?.id && !map.has(s.subject.id)) {
        map.set(s.subject.id, s.subject);
      }
    }
    return [...map.values()];
  }, [suggestions]);

  // Reset bộ lọc nếu môn đang chọn không còn trong danh sách
  useEffect(() => {
    if (
      selectedSubjectFilter !== 'all' &&
      !planSubjects.some((s) => s.id === selectedSubjectFilter)
    ) {
      setSelectedSubjectFilter('all');
    }
  }, [planSubjects, selectedSubjectFilter]);

  const filteredSuggestions = useMemo(() => {
    if (selectedSubjectFilter === 'all') return suggestions;
    return suggestions.filter((s) => s.subject?.id === selectedSubjectFilter);
  }, [suggestions, selectedSubjectFilter]);

  const unaddedFiltered = useMemo(
    () => filteredSuggestions.filter((s) => !s.todoId),
    [filteredSuggestions]
  );

  const totalUnaddedPlan = useMemo(
    () => suggestions.filter((s) => !s.todoId).length,
    [suggestions]
  );

  // Kiểm tra Todo đang mở gắn với topicId / flashcardDeckId
  const openTopicTodoMap = useMemo(() => {
    const map = new Map();
    for (const t of todos) {
      if (t.status !== 'COMPLETED' && t.topic?.id) map.set(t.topic.id, t);
    }
    return map;
  }, [todos]);

  const openDeckTodoMap = useMemo(() => {
    const map = new Map();
    for (const t of todos) {
      if (t.status !== 'COMPLETED' && t.flashcardDeck?.id) map.set(t.flashcardDeck.id, t);
    }
    return map;
  }, [todos]);

  const todayStr = getTodayVN();

  // Tạo nhanh Study Plan 7 ngày trực tiếp từ Presets
  const handleGeneratePlanNow = async () => {
    if (!genSubjectId || generatingPlan) return;
    setGeneratingPlan(true);
    setGenError('');
    try {
      await LearningService.generateStudyPlan(genSubjectId);
      await onRefreshSuggestions?.();
      showToast('Đã tạo lộ trình 7 ngày thành công!');
    } catch (err) {
      setGenError(
        err?.response?.data?.message || 'Chưa đủ dữ liệu bài học để tạo lộ trình cho môn này.'
      );
    } finally {
      setGeneratingPlan(false);
    }
  };

  // Thêm hàng loạt các ngày Study Plan
  const handleBulkAdd = async (count) => {
    const targets = unaddedFiltered.slice(0, count).map((s) => s.planDayId);
    if (targets.length === 0 || bulkAdding) return;
    setBulkAdding(true);
    try {
      await onBulkAddFromPlan?.(targets);
      showToast(`Đã thêm ${targets.length} ngày vào To-Do!`);
    } finally {
      setBulkAdding(false);
    }
  };

  const handleSavePresetSubmit = (e) => {
    e.preventDefault();
    const trimmed = presetNameInput.trim();
    if (!trimmed) return;
    onSavePreset?.(trimmed);
    setPresetNameInput('');
    setIsSavingPreset(false);
    showToast(`Đã lưu preset "${trimmed}"`);
  };

  const handleAddSinglePlan = async (planDayId) => {
    if (busyKey) return;
    setBusyKey(`add-plan-${planDayId}`);
    try {
      await onAddFromPlan?.(planDayId);
    } finally {
      setBusyKey(null);
    }
  };

  const handleStartPlan = async (item) => {
    if (busyKey) return;
    setBusyKey(`start-plan-${item.planDayId}`);
    try {
      await onStartFromPlan?.(item);
      onClose?.();
    } finally {
      setBusyKey(null);
    }
  };

  const handleResourceAction = async (key, payload, autoStartMinutes = null) => {
    if (busyKey) return;
    setBusyKey(key);
    try {
      await onAddResourceTodo?.(payload, autoStartMinutes);
      if (autoStartMinutes) {
        onClose?.();
      } else {
        showToast('Đã thêm vào To-Do!');
      }
    } finally {
      setBusyKey(null);
    }
  };

  const extrasCount = reviewTopics.length + flashcardDecks.length;

  return (
    <div
      className="
        absolute right-[335px] sm:right-[365px] top-0 z-50
        w-[340px] sm:w-[375px]
        rounded-3xl
        border border-[#decaba]
        bg-[#faf5eb]
        text-[#45362e]
        shadow-2xl
        animate-fade-in
        select-none
        overflow-hidden
      "
      style={{
        padding: '20px 22px 18px 22px',
        boxShadow: '0 24px 48px -12px rgba(20,10,5,.4), 0 4px 12px rgba(0,0,0,.1)',
        maxHeight: 'calc(100vh - 110px)',
      }}
    >
      {/* Góc gấp giấy (vintage dog-ear folds) */}
      <div
        className="pointer-events-none absolute top-0 right-0 h-4 w-4 rounded-bl-md border-l border-b border-[#decaba] bg-[#ede0d0] shadow-sm"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-0 left-0 h-4 w-4 rounded-tr-md border-r border-t border-[#decaba] bg-[#ede0d0] shadow-sm"
        aria-hidden="true"
      />

      {/* Header + 2 Tab chính */}
      <div className="mb-3">
        <div className="flex items-center justify-between mb-2.5">
          <h3 className="text-base font-bold text-[#45362e] tracking-tight flex items-center gap-1.5">
            <Sparkles size={16} className="text-[#eb5e34]" />
            <span>Presets & Gợi ý</span>
          </h3>
          <button
            type="button"
            onClick={() => onRefreshSuggestions?.()}
            disabled={loadingSuggestions}
            title="Làm mới gợi ý"
            className="p-1.5 rounded-lg text-[#8c7463] hover:text-[#45362e] hover:bg-[#ede0d0] transition cursor-pointer disabled:opacity-40"
          >
            <RefreshCw size={14} className={loadingSuggestions ? 'animate-spin' : ''} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#ede0d0]/80 border border-[#decaba]">
          <button
            type="button"
            onClick={() => setActiveTab('edux')}
            className={`py-1.5 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'edux'
                ? 'bg-[#faf5eb] text-[#45362e] shadow-xs'
                : 'text-[#765b49] hover:text-[#45362e]'
            }`}
          >
            <Sparkles size={13} className="text-[#eb5e34]" />
            <span>Gợi ý EduX</span>
            {totalUnaddedPlan + extrasCount > 0 && (
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#eb5e34]/15 text-[#c24621] font-mono">
                {totalUnaddedPlan + extrasCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('custom')}
            className={`py-1.5 px-2 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'custom'
                ? 'bg-[#faf5eb] text-[#45362e] shadow-xs'
                : 'text-[#765b49] hover:text-[#45362e]'
            }`}
          >
            <FolderHeart size={13} className="text-[#765b49]" />
            <span>Preset của tôi</span>
            {customPresets.length > 0 && (
              <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-[#decaba] text-[#45362e] font-mono">
                {customPresets.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Inline feedback toast */}
      {feedbackMsg && (
        <div className="mb-2.5 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-teal-600/15 border border-teal-600/30 text-teal-800 text-[11px] font-semibold animate-fade-in">
          <Check size={13} className="shrink-0" />
          <span className="truncate">{feedbackMsg}</span>
        </div>
      )}

      {/* Nội dung cuộn được */}
      <div
        className="overflow-y-auto pr-1 space-y-2.5"
        style={{
          maxHeight: 'calc(100vh - 285px)',
          scrollbarWidth: 'thin',
          scrollbarColor: '#d7c4b1 transparent',
        }}
      >
        {/* ════════════════ TAB 1: GỢI Ý EDUX ════════════════ */}
        {activeTab === 'edux' && (
          <>
            {/* Sub-tabs: Study Plan | Ôn tập & Flashcard */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setEduxSubTab('plan')}
                className={`flex-1 py-1 px-2.5 rounded-lg text-[11px] font-bold border transition cursor-pointer flex items-center justify-center gap-1 ${
                  eduxSubTab === 'plan'
                    ? 'bg-[#45362e] text-[#faf5eb] border-[#45362e]'
                    : 'bg-[#f3e9db] text-[#765b49] border-[#decaba] hover:bg-[#ede0d0]'
                }`}
              >
                <BookOpen size={12} />
                <span>Study Plan ({suggestions.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setEduxSubTab('extras')}
                className={`flex-1 py-1 px-2.5 rounded-lg text-[11px] font-bold border transition cursor-pointer flex items-center justify-center gap-1 ${
                  eduxSubTab === 'extras'
                    ? 'bg-[#45362e] text-[#faf5eb] border-[#45362e]'
                    : 'bg-[#f3e9db] text-[#765b49] border-[#decaba] hover:bg-[#ede0d0]'
                }`}
              >
                <Layers size={12} />
                <span>Ôn tập & Thẻ ({extrasCount})</span>
              </button>
            </div>

            {/* ── SUB-TAB A: STUDY PLAN 7 NGÀY ── */}
            {eduxSubTab === 'plan' && (
              <>
                {loadingSuggestions ? (
                  <div className="py-6 text-center text-xs text-[#8c7463]">
                    Đang tải gợi ý từ Study Plan...
                  </div>
                ) : suggestions.length === 0 ? (
                  <div className="p-3.5 rounded-2xl bg-[#f3e9db] border border-[#decaba] space-y-2.5">
                    <p className="text-xs font-semibold text-[#45362e] leading-relaxed">
                      Chưa có ngày học chưa hoàn thành trong Study Plan.
                    </p>

                    {subjects.length > 0 ? (
                      <div className="space-y-2">
                        <label className="block text-[11px] font-semibold text-[#765b49]">
                          Tạo nhanh lộ trình 7 ngày cho môn:
                        </label>
                        <select
                          value={genSubjectId}
                          onChange={(e) => {
                            setGenSubjectId(e.target.value);
                            setGenError('');
                          }}
                          className="w-full h-8.5 px-2.5 rounded-xl bg-[#faf5eb] border border-[#d7c4b1] text-xs font-semibold text-[#45362e] outline-none cursor-pointer"
                        >
                          {subjects.map((sj) => (
                            <option key={sj.id} value={sj.id}>
                              {sj.code ? `[${sj.code}] ` : ''}
                              {sj.name}
                            </option>
                          ))}
                        </select>

                        {genError && (
                          <p className="text-[11px] text-rose-700 leading-snug">{genError}</p>
                        )}

                        <button
                          type="button"
                          onClick={handleGeneratePlanNow}
                          disabled={generatingPlan || !genSubjectId}
                          className="w-full py-2 rounded-xl bg-[#eb5e34] hover:bg-[#d9532b] text-white text-xs font-bold shadow-xs transition active:scale-95 disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5"
                        >
                          <Sparkles size={13} />
                          <span>{generatingPlan ? 'Đang tạo lộ trình...' : 'Tạo lộ trình 7 ngày ngay'}</span>
                        </button>
                      </div>
                    ) : null}

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-[#decaba]/70">
                      <button
                        type="button"
                        onClick={() => {
                          onClose?.();
                          navigate('/student/study-plan');
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#c24621] hover:underline cursor-pointer"
                      >
                        <span>Mở EduX Study Plan</span>
                        <ExternalLink size={11} />
                      </button>

                      {extrasCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setEduxSubTab('extras')}
                          className="text-[11px] font-bold text-teal-800 hover:underline cursor-pointer"
                        >
                          Xem {extrasCount} ôn tập & thẻ →
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Bộ lọc nhanh theo môn học */}
                    {planSubjects.length > 1 && (
                      <div className="flex items-center gap-1 overflow-x-auto pb-1">
                        <button
                          type="button"
                          onClick={() => setSelectedSubjectFilter('all')}
                          className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                            selectedSubjectFilter === 'all'
                              ? 'bg-[#eb5e34] text-white border-[#eb5e34]'
                              : 'bg-[#f3e9db] text-[#765b49] border-[#decaba] hover:bg-[#ede0d0]'
                          }`}
                        >
                          Tất cả ({suggestions.length})
                        </button>
                        {planSubjects.map((sj) => (
                          <button
                            key={sj.id}
                            type="button"
                            onClick={() => setSelectedSubjectFilter(sj.id)}
                            className={`shrink-0 px-2.5 py-0.5 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                              selectedSubjectFilter === sj.id
                                ? 'bg-[#eb5e34] text-white border-[#eb5e34]'
                                : 'bg-[#f3e9db] text-[#765b49] border-[#decaba] hover:bg-[#ede0d0]'
                            }`}
                          >
                            {sj.code || sj.name}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Thanh thêm hàng loạt (Batch add) */}
                    {unaddedFiltered.length > 1 && (
                      <div className="flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#ede0d0]/70 border border-[#decaba]">
                        <span className="text-[11px] font-semibold text-[#6d584c]">
                          Thêm nhanh vào To-Do:
                        </span>
                        <div className="flex items-center gap-1.5">
                          {unaddedFiltered.length > 3 && (
                            <button
                              type="button"
                              disabled={bulkAdding}
                              onClick={() => handleBulkAdd(3)}
                              className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-[#faf5eb] hover:bg-white text-[#45362e] border border-[#d7c4b1] transition cursor-pointer disabled:opacity-50"
                            >
                              +3 ngày tới
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={bulkAdding}
                            onClick={() => handleBulkAdd(unaddedFiltered.length)}
                            className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-[#eb5e34] hover:bg-[#d9532b] text-white transition cursor-pointer disabled:opacity-50"
                          >
                            {bulkAdding ? 'Đang thêm...' : `+ Tất cả (${unaddedFiltered.length})`}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Danh sách thẻ ngày học */}
                    <div className="space-y-2">
                      {filteredSuggestions.map((item) => {
                        const alreadyAdded = Boolean(item.todoId);
                        const isToday = item.studyDate === todayStr;
                        const isOverdue = Boolean(item.studyDate && item.studyDate < todayStr);
                        const mins = item.durationMinutes || 25;
                        const isBusyAdd = busyKey === `add-plan-${item.planDayId}`;
                        const isBusyStart = busyKey === `start-plan-${item.planDayId}`;

                        return (
                          <div
                            key={item.planDayId}
                            className="p-2.5 rounded-xl bg-[#f3e9db] hover:bg-[#ede0d0] border border-[#e4d3c2] transition shadow-xs"
                          >
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-[#e5d5c2] text-[#45362e]">
                                  Ngày {item.day}
                                </span>
                                {isToday ? (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#eb5e34]/15 text-[#c24621]">
                                    Hôm nay
                                  </span>
                                ) : isOverdue ? (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-700">
                                    Quá hạn · {formatShortDate(item.studyDate)}
                                  </span>
                                ) : item.studyDate ? (
                                  <span className="text-[10px] text-[#8c7463]">
                                    {formatShortDate(item.studyDate)}
                                  </span>
                                ) : null}
                              </div>
                              <span className="text-[11px] font-semibold text-[#765b49] shrink-0">
                                {mins} phút
                              </span>
                            </div>

                            <p className="text-xs font-bold text-[#45362e] truncate">
                              {item.subject?.code ? `[${item.subject.code}] ` : ''}
                              {item.subject?.name || 'Môn học'}
                            </p>
                            <p
                              className="text-[11px] text-[#765b49] truncate mt-0.5"
                              title={item.topic?.name || item.reason}
                            >
                              {item.topic?.name || item.reason || 'Kế hoạch ôn tập trọng tâm'}
                            </p>

                            <div className="mt-2 flex items-center justify-between gap-1.5 pt-1.5 border-t border-[#decaba]/60">
                              <span className="text-[10px] text-[#8c7463] truncate">
                                {ACTIVITY_LABEL[item.activity] || 'Ôn tập'}
                              </span>

                              <div className="flex items-center gap-1.5 shrink-0">
                                {alreadyAdded ? (
                                  <span className="text-[10px] font-bold text-teal-700 flex items-center gap-0.5">
                                    <BookmarkCheck size={12} />
                                    Đã có
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={Boolean(busyKey)}
                                    onClick={() => handleAddSinglePlan(item.planDayId)}
                                    className="text-[10px] font-bold bg-[#faf5eb] hover:bg-white text-[#5c4636] border border-[#d7c4b1] px-2 py-0.5 rounded-lg transition active:scale-95 disabled:opacity-50 cursor-pointer"
                                  >
                                    {isBusyAdd ? '...' : '+ To-Do'}
                                  </button>
                                )}

                                {!hasActiveSession && (
                                  <button
                                    type="button"
                                    disabled={Boolean(busyKey)}
                                    onClick={() => handleStartPlan(item)}
                                    className="flex items-center gap-1 text-[10px] font-bold bg-[#eb5e34] hover:bg-[#d9532b] text-white px-2 py-0.5 rounded-lg shadow-xs transition active:scale-95 disabled:opacity-50 cursor-pointer"
                                    title={`Bắt đầu ngay phiên Pomodoro ${mins} phút`}
                                  >
                                    <Play size={9} fill="currentColor" />
                                    <span>{isBusyStart ? '...' : 'Học ngay'}</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </>
            )}

            {/* ── SUB-TAB B: CHỦ ĐỀ CẦN ÔN & FLASHCARD ── */}
            {eduxSubTab === 'extras' && (
              <div className="space-y-3">
                {loadingExtras ? (
                  <div className="py-6 text-center text-xs text-[#8c7463]">
                    Đang tải chủ đề cần ôn & Flashcard...
                  </div>
                ) : extrasCount === 0 ? (
                  <div className="p-4 text-center text-xs text-[#8c7463] bg-[#f3e9db] rounded-2xl border border-[#decaba] space-y-2">
                    <p>Chưa có chủ đề cần ôn hoặc bộ Flashcard nào cho các môn hiện tại.</p>
                    <button
                      type="button"
                      onClick={() => {
                        onClose?.();
                        navigate('/student/flashcards');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#c24621] hover:underline cursor-pointer"
                    >
                      <span>Khám phá Flashcards</span>
                      <ExternalLink size={11} />
                    </button>
                  </div>
                ) : (
                  <>
                    {/* 1. Chủ đề cần ôn từ EduX */}
                    {reviewTopics.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#8c7463] flex items-center gap-1">
                          <BookOpen size={11} className="text-[#eb5e34]" />
                          Chủ đề cần ôn tập ({reviewTopics.length})
                        </span>

                        {reviewTopics.map((rt) => {
                          const existing = openTopicTodoMap.get(rt.topicId);
                          const addKey = `add-rt-${rt.topicId}`;
                          const startKey = `start-rt-${rt.topicId}`;
                          const todoPayload = {
                            title: `Ôn tập – ${rt.topicName}`,
                            description: rt.reason || '',
                            priority: rt.priority === 'HIGH' ? 'HIGH' : 'MEDIUM',
                            subjectId: rt.subject?.id,
                            topicId: rt.topicId,
                          };

                          return (
                            <div
                              key={rt.id}
                              className="p-2.5 rounded-xl bg-[#f3e9db] hover:bg-[#ede0d0] border border-[#e4d3c2] transition"
                            >
                              <div className="flex items-center justify-between gap-1 mb-0.5">
                                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#e5d5c2] text-[#45362e]">
                                  {rt.subject?.code || rt.subject?.name}
                                </span>
                                {rt.priority === 'HIGH' && (
                                  <span className="text-[10px] font-bold text-rose-700">
                                    Ưu tiên cao
                                  </span>
                                )}
                              </div>
                              <p className="text-xs font-bold text-[#45362e] truncate">
                                {rt.topicName}
                              </p>
                              {rt.reason && (
                                <p className="text-[10px] text-[#765b49] line-clamp-1 mt-0.5">
                                  {rt.reason}
                                </p>
                              )}

                              <div className="mt-2 flex items-center justify-end gap-1.5 pt-1 border-t border-[#decaba]/60">
                                {existing ? (
                                  <span className="text-[10px] font-bold text-teal-700 flex items-center gap-0.5">
                                    <BookmarkCheck size={12} />
                                    Đã có
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={Boolean(busyKey)}
                                    onClick={() => handleResourceAction(addKey, todoPayload, null)}
                                    className="text-[10px] font-bold bg-[#faf5eb] hover:bg-white text-[#5c4636] border border-[#d7c4b1] px-2 py-0.5 rounded-lg transition cursor-pointer disabled:opacity-50"
                                  >
                                    {busyKey === addKey ? '...' : '+ To-Do'}
                                  </button>
                                )}

                                {!hasActiveSession && (
                                  <button
                                    type="button"
                                    disabled={Boolean(busyKey)}
                                    onClick={() => handleResourceAction(startKey, todoPayload, 25)}
                                    className="flex items-center gap-1 text-[10px] font-bold bg-[#eb5e34] hover:bg-[#d9532b] text-white px-2 py-0.5 rounded-lg transition cursor-pointer disabled:opacity-50"
                                  >
                                    <Play size={9} fill="currentColor" />
                                    <span>{busyKey === startKey ? '...' : 'Học 25p'}</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* 2. Bộ Flashcard của môn học */}
                    {flashcardDecks.length > 0 && (
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#8c7463] flex items-center gap-1">
                          <Layers size={11} className="text-purple-700" />
                          Bộ Flashcard ôn nhanh ({flashcardDecks.length})
                        </span>

                        {flashcardDecks.map((deck) => {
                          const existing = openDeckTodoMap.get(deck.id);
                          const addKey = `add-deck-${deck.id}`;
                          const startKey = `start-deck-${deck.id}`;
                          const cardCount = deck.card_count ?? deck.cardCount;
                          const todoPayload = {
                            title: `Ôn Flashcard – ${deck.title}`,
                            priority: 'MEDIUM',
                            subjectId: deck.subject_id || deck.subjectId || undefined,
                            flashcardDeckId: deck.id,
                          };

                          return (
                            <div
                              key={deck.id}
                              className="p-2.5 rounded-xl bg-[#f3e9db] hover:bg-[#ede0d0] border border-[#e4d3c2] transition"
                            >
                              <div className="flex items-center justify-between gap-1.5">
                                <p className="text-xs font-bold text-[#45362e] truncate">
                                  {deck.title}
                                </p>
                                {cardCount != null && (
                                  <span className="text-[10px] text-[#765b49] font-mono shrink-0">
                                    {cardCount} thẻ
                                  </span>
                                )}
                              </div>

                              <div className="mt-2 flex items-center justify-between gap-1.5 pt-1 border-t border-[#decaba]/60">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose?.();
                                    if (onOpenFlashcardDeck) {
                                      onOpenFlashcardDeck(deck.id);
                                    } else {
                                      navigate(`/student/flashcards/${deck.id}/study`);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 text-[10px] font-bold text-[#765b49] hover:text-[#45362e] cursor-pointer"
                                >
                                  <span>Ôn thẻ</span>
                                  <ExternalLink size={10} />
                                </button>

                                <div className="flex items-center gap-1.5">
                                  {existing ? (
                                    <span className="text-[10px] font-bold text-teal-700 flex items-center gap-0.5">
                                      <BookmarkCheck size={12} />
                                      Đã có
                                    </span>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={Boolean(busyKey)}
                                      onClick={() => handleResourceAction(addKey, todoPayload, null)}
                                      className="text-[10px] font-bold bg-[#faf5eb] hover:bg-white text-[#5c4636] border border-[#d7c4b1] px-2 py-0.5 rounded-lg transition cursor-pointer disabled:opacity-50"
                                    >
                                      {busyKey === addKey ? '...' : '+ To-Do'}
                                    </button>
                                  )}

                                  {!hasActiveSession && (
                                    <button
                                      type="button"
                                      disabled={Boolean(busyKey)}
                                      onClick={() => handleResourceAction(startKey, todoPayload, 15)}
                                      className="flex items-center gap-1 text-[10px] font-bold bg-[#eb5e34] hover:bg-[#d9532b] text-white px-2 py-0.5 rounded-lg transition cursor-pointer disabled:opacity-50"
                                    >
                                      <Play size={9} fill="currentColor" />
                                      <span>{busyKey === startKey ? '...' : 'Học 15p'}</span>
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </>
        )}

        {/* ════════════════ TAB 2: PRESET CỦA TÔI ════════════════ */}
        {activeTab === 'custom' && (
          <div className="space-y-2.5">
            {isSavingPreset ? (
              <form
                onSubmit={handleSavePresetSubmit}
                className="p-2.5 rounded-xl bg-[#f3e9db] border border-[#decaba] space-y-2 animate-fade-in"
              >
                <label className="block text-[11px] font-bold text-[#5c4636]">
                  Đặt tên cho bộ Preset ({todos.length} nhiệm vụ):
                </label>
                <input
                  type="text"
                  autoFocus
                  value={presetNameInput}
                  onChange={(e) => setPresetNameInput(e.target.value)}
                  placeholder="VD: Ôn thi cuối kỳ, Sáng thứ 2..."
                  className="w-full h-8.5 px-2.5 rounded-lg bg-[#faf5eb] border border-[#d7c4b1] text-xs text-[#45362e] outline-none focus:border-[#eb5e34]"
                />
                <div className="flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsSavingPreset(false);
                      setPresetNameInput('');
                    }}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-[#765b49] hover:bg-[#ede0d0] cursor-pointer"
                  >
                    Huỷ
                  </button>
                  <button
                    type="submit"
                    disabled={!presetNameInput.trim()}
                    className="px-3 py-1 rounded-lg bg-[#eb5e34] hover:bg-[#d9532b] text-white text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Lưu Preset
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                disabled={todos.length === 0}
                onClick={() => {
                  setPresetNameInput('Study Session Preset');
                  setIsSavingPreset(true);
                }}
                className="w-full flex items-center justify-center gap-1.5 text-xs font-bold text-[#5c4636] hover:text-[#45362e] py-2 px-3 rounded-xl bg-[#f3e9db] hover:bg-[#ede0d0] border border-dashed border-[#cbb59f] transition disabled:opacity-45 cursor-pointer"
              >
                <Plus size={14} />
                <span>Lưu To-Do hiện tại làm Preset ({todos.length})</span>
              </button>
            )}

            {customPresets.length === 0 ? (
              <div className="py-5 px-3 text-center text-xs text-[#8c7463] bg-[#f3e9db]/60 rounded-xl border border-[#decaba]">
                Chưa có Preset nào được lưu. Lưu danh sách công việc thường dùng để tái sử dụng chỉ với 1 chạm!
              </div>
            ) : (
              <div className="space-y-1.5">
                {customPresets.map((preset) => (
                  <div
                    key={preset.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#f3e9db] hover:bg-[#ede0d0] border border-[#e4d3c2] text-xs transition"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[#45362e] truncate">{preset.name}</p>
                      <p className="text-[10px] text-[#8c7463]">
                        {preset.tasks?.length || 0} nhiệm vụ
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onApplyPreset?.(preset)}
                        className="text-[11px] font-bold bg-[#eb5e34] hover:bg-[#d9532b] text-white px-2.5 py-1 rounded-lg transition cursor-pointer"
                      >
                        Áp dụng
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePreset?.(preset.id)}
                        title="Xoá Preset"
                        className="p-1 text-[#967d6c] hover:text-rose-700 rounded-lg hover:bg-rose-500/10 transition cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Nút Close tròn màu cam ở đáy */}
      <div className="pt-3 mt-2.5 flex justify-center border-t border-[#decaba]">
        <button
          type="button"
          onClick={onClose}
          className="
            px-9 py-1.5 rounded-full
            bg-[#eb5e34] hover:bg-[#d9532b]
            text-white text-xs font-bold tracking-wide
            shadow-md transition active:scale-95 cursor-pointer
          "
        >
          Close
        </button>
      </div>
    </div>
  );
}

export default memo(FocusPresetsPanel);
