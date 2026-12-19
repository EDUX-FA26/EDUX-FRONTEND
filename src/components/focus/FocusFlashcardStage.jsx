import React, { useState, useEffect, useCallback, useMemo, useRef, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Layers,
  X,
  Minimize2,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  RotateCcw,
  Trophy,
  Search,
  Play,
  ExternalLink,
  CheckCircle2,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import FlashcardService from '../../services/flashcard.service';
import MathText from '../common/MathText';

const TYPE_LABELS = {
  multiple_choice: 'Trắc nghiệm',
  true_false: 'Đúng / Sai',
  essay: 'Tự luận',
};

const DIFF_META = {
  easy: { label: 'Dễ', cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30' },
  medium: { label: 'Trung bình', cls: 'bg-amber-500/20 text-amber-300 border-amber-400/30' },
  hard: { label: 'Khó', cls: 'bg-rose-500/20 text-rose-300 border-rose-400/30' },
};

const RATINGS = [
  { key: 'again', shortcut: '1', label: 'Lại', emoji: '😔', cls: 'bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 border-rose-400/40' },
  { key: 'hard', shortcut: '2', label: 'Khó', emoji: '😓', cls: 'bg-amber-500/20 hover:bg-amber-500/35 text-amber-200 border-amber-400/40' },
  { key: 'good', shortcut: '3', label: 'Tốt', emoji: '😊', cls: 'bg-sky-500/20 hover:bg-sky-500/35 text-sky-200 border-sky-400/40' },
  { key: 'easy', shortcut: '4', label: 'Dễ', emoji: '🤩', cls: 'bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-200 border-emerald-400/40' },
];

/**
 * Khung học Flashcard nổi ở giữa Focus Room (React.memo để không bị re-render theo tick đồng hồ Pomodoro):
 * - Học SRS trực tiếp không rời phòng (giữ nguyên nhạc Lo-fi, âm thanh nền, đồng hồ Pomodoro).
 * - Optimistic Review (0ms chuyển thẻ tức thì, gửi API nền).
 * - Phím tắt Space (lật thẻ), 1-4 (chấm mức độ nhớ), ←/→ (chuyển thẻ).
 */
function FocusFlashcardStage({
  initialDeckId = null,
  minimized = false,
  hasActiveSession = false,
  onToggleMinimize,
  onStartDeckSession,
  onClose,
}) {
  const navigate = useNavigate();

  // Danh sách bộ thẻ
  const [decks, setDecks] = useState([]);
  const [loadingDecks, setLoadingDecks] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');

  // Bộ thẻ & hàng đợi đang học
  const [selectedDeckId, setSelectedDeckId] = useState(initialDeckId || null);
  const [deckInfo, setDeckInfo] = useState(null);
  const [queue, setQueue] = useState([]);
  const [loadingQueue, setLoadingQueue] = useState(false);
  const [error, setError] = useState(null);

  const [currentIdx, setCurrentIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [stats, setStats] = useState({ total: 0, again: 0, hard: 0, good: 0, easy: 0 });
  const [missedCards, setMissedCards] = useState([]);
  const completedRef = useRef(false);

  // Đồng bộ khi người dùng bấm "Ôn thẻ" của 1 deck cụ thể từ To-Do hoặc Presets
  useEffect(() => {
    if (initialDeckId) {
      setSelectedDeckId(initialDeckId);
    }
  }, [initialDeckId]);

  // Tải danh sách bộ thẻ có thể truy cập
  useEffect(() => {
    let cancelled = false;
    setLoadingDecks(true);
    FlashcardService.getDecks({ limit: 50 })
      .then((res) => {
        if (cancelled) return;
        const raw = res?.data;
        const list = Array.isArray(raw) ? raw : raw?.items || [];
        setDecks(list);
      })
      .catch(() => {
        if (!cancelled) setDecks([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingDecks(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Tải hàng đợi SRS cho bộ thẻ đang chọn
  const loadDeckStudy = useCallback(async (deckId) => {
    if (!deckId) return;
    setLoadingQueue(true);
    setError(null);
    setCompleted(false);
    completedRef.current = false;
    setCurrentIdx(0);
    setFlipped(false);
    setStats({ total: 0, again: 0, hard: 0, good: 0, easy: 0 });
    setMissedCards([]);

    try {
      const [deckRes, queueRes] = await Promise.all([
        FlashcardService.getDeckById(deckId),
        FlashcardService.getStudyQueue(deckId),
      ]);
      const d = deckRes?.data || null;
      const srsCards = queueRes?.data?.cards || [];
      const fallbackCards = Array.isArray(d?.cards) ? d.cards : [];
      setDeckInfo(d);
      setQueue(srsCards.length > 0 ? srsCards : fallbackCards);
    } catch (err) {
      setError(err?.response?.data?.message || 'Không thể tải bộ thẻ này.');
    } finally {
      setLoadingQueue(false);
    }
  }, []);

  useEffect(() => {
    if (selectedDeckId) {
      loadDeckStudy(selectedDeckId);
    } else {
      setDeckInfo(null);
      setQueue([]);
      setCompleted(false);
    }
  }, [selectedDeckId, loadDeckStudy]);

  const finishDeck = useCallback(async (deckId) => {
    if (completedRef.current) return;
    completedRef.current = true;
    setCompleted(true);
    if (deckId) {
      FlashcardService.completeDeck(deckId).catch(() => {});
    }
  }, []);

  // Đánh giá thẻ theo kiểu Optimistic UI (chuyển thẻ 0ms, gửi API SRS chạy nền)
  const handleRate = useCallback(
    (result) => {
      if (completed || queue.length === 0) return;
      const card = queue[currentIdx];
      if (!card) return;

      // Gửi kết quả SRS chạy nền (không chặn trải nghiệm lật thẻ)
      FlashcardService.submitReview(card.id, result).catch((err) => {
        console.warn('Submit flashcard review notice:', err?.message);
      });

      setStats((s) => ({ ...s, total: s.total + 1, [result]: s[result] + 1 }));

      if (result === 'again' || result === 'hard') {
        setMissedCards((prev) => (prev.some((c) => c.id === card.id) ? prev : [...prev, card]));
      }

      const nextIdx = currentIdx + 1;
      if (nextIdx >= queue.length) {
        finishDeck(selectedDeckId);
      } else {
        setCurrentIdx(nextIdx);
        setFlipped(false);
      }
    },
    [completed, queue, currentIdx, selectedDeckId, finishDeck]
  );

  const handlePrev = useCallback(() => {
    if (currentIdx > 0) {
      setCurrentIdx((i) => i - 1);
      setFlipped(false);
    }
  }, [currentIdx]);

  const handleNext = useCallback(() => {
    if (currentIdx < queue.length - 1) {
      setCurrentIdx((i) => i + 1);
      setFlipped(false);
    }
  }, [currentIdx, queue.length]);

  const handleRetryMissed = useCallback(() => {
    if (missedCards.length === 0) return;
    const retryList = [...missedCards];
    setQueue(retryList);
    setMissedCards([]);
    setCurrentIdx(0);
    setFlipped(false);
    setCompleted(false);
    completedRef.current = false;
    setStats({ total: 0, again: 0, hard: 0, good: 0, easy: 0 });
  }, [missedCards]);

  // Phím tắt Space (lật thẻ), 1-4 (đánh giá), ←/→ (chuyển thẻ) — bỏ qua khi đang gõ input
  useEffect(() => {
    if (minimized || !selectedDeckId || loadingQueue || completed || queue.length === 0) return undefined;

    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        setFlipped((f) => !f);
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
        return;
      }
      if (flipped) {
        const matched = RATINGS.find((r) => r.shortcut === e.key);
        if (matched) {
          e.preventDefault();
          handleRate(matched.key);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [minimized, selectedDeckId, loadingQueue, completed, queue.length, flipped, handlePrev, handleNext, handleRate]);

  // Danh sách môn lọc nhanh trong Deck Picker
  const subjectOptions = useMemo(() => {
    const map = new Map();
    for (const d of decks) {
      const id = d.subject_id || d.subjectId;
      if (id && !map.has(id)) {
        map.set(id, {
          id,
          code: d.subject_code || d.subjectCode || '',
          name: d.subject_name || d.subjectName || 'Môn học',
        });
      }
    }
    return [...map.values()];
  }, [decks]);

  const filteredDecks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return decks.filter((d) => {
      const sid = d.subject_id || d.subjectId;
      if (subjectFilter !== 'all' && sid !== subjectFilter) return false;
      if (!q) return true;
      return (
        String(d.title || '').toLowerCase().includes(q) ||
        String(d.subject_name || d.subjectName || '').toLowerCase().includes(q) ||
        String(d.subject_code || d.subjectCode || '').toLowerCase().includes(q)
      );
    });
  }, [decks, searchQuery, subjectFilter]);

  const currentCard = queue[currentIdx] || null;
  const activeDeckTitle =
    deckInfo?.title ||
    decks.find((d) => d.id === selectedDeckId)?.title ||
    'Flashcards';

  // ── TRẠNG THÁI THU GỌN (FLOATING PILL) ──
  if (minimized) {
    return (
      <div className="pointer-events-auto mx-auto mt-auto mb-2 animate-fade-in">
        <div className="flex items-center gap-2.5 rounded-2xl bg-[#181226]/90 backdrop-blur-2xl border border-purple-400/35 px-3.5 py-2 text-white shadow-2xl">
          <div className="flex h-7 w-7 items-center justify-center rounded-xl bg-purple-500/25 text-purple-300 shrink-0">
            <Layers size={15} />
          </div>
          <div className="min-w-0 max-w-[200px]">
            <p className="text-xs font-bold truncate text-white">{activeDeckTitle}</p>
            <p className="text-[10px] text-white/60 tabular-nums">
              {selectedDeckId && queue.length > 0
                ? `Thẻ ${Math.min(currentIdx + 1, queue.length)} / ${queue.length}`
                : 'Chọn bộ thẻ để ôn'}
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleMinimize}
            className="flex items-center gap-1 rounded-xl bg-purple-500/80 hover:bg-purple-500 px-2.5 py-1 text-[11px] font-bold text-white transition cursor-pointer"
          >
            <Maximize2 size={12} />
            <span>Mở tiếp</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Đóng Flashcards"
            className="p-1 text-white/50 hover:text-white rounded-lg hover:bg-white/10 transition cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>
      </div>
    );
  }

  const accuracyPct = stats.total > 0 ? Math.round(((stats.good + stats.easy) / stats.total) * 100) : 0;
  const progressPct = queue.length > 0 ? Math.round(((completed ? queue.length : currentIdx + 1) / queue.length) * 100) : 0;

  return (
    <div className="pointer-events-auto w-full max-w-[650px] mx-auto my-auto px-3 sm:px-4 animate-fade-in select-none">
      <div
        className="rounded-3xl bg-[#181226]/88 backdrop-blur-2xl border border-white/15 text-white shadow-2xl overflow-hidden flex flex-col"
        style={{
          boxShadow: '0 28px 60px -15px rgba(0,0,0,0.65), 0 0 0 1px rgba(255,255,255,0.06)',
        }}
      >
        {/* ── TOP TOOLBAR ── */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-purple-500/20 text-purple-300 border border-purple-400/25">
              <Layers size={16} />
            </div>

            {selectedDeckId ? (
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedDeckId(null)}
                    className="text-[11px] font-semibold text-purple-300 hover:text-white transition cursor-pointer shrink-0"
                  >
                    Bộ thẻ
                  </button>
                  <span className="text-white/30 text-xs">/</span>
                  <h3 className="text-xs sm:text-sm font-bold text-white truncate" title={activeDeckTitle}>
                    {activeDeckTitle}
                  </h3>
                </div>
                {queue.length > 0 && !completed && (
                  <p className="text-[10px] text-white/50 tabular-nums">
                    Thẻ {currentIdx + 1}/{queue.length} · Space lật thẻ · 1-4 đánh giá
                  </p>
                )}
              </div>
            ) : (
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-white tracking-wide">Flashcard Studio</h3>
                <p className="text-[10px] text-white/50">Ôn thẻ SRS ngay trong phòng học tập trung</p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Gợi ý 1 chạm chạy Pomodoro 15p gắn bộ thẻ này */}
            {selectedDeckId && !hasActiveSession && deckInfo && onStartDeckSession && (
              <button
                type="button"
                onClick={() => onStartDeckSession(deckInfo)}
                title="Bắt đầu phiên Pomodoro 15 phút gắn bộ thẻ này"
                className="hidden sm:flex items-center gap-1 rounded-xl bg-orange-500/20 hover:bg-orange-500/35 border border-orange-400/35 px-2.5 py-1.5 text-[11px] font-bold text-orange-200 transition active:scale-95 cursor-pointer"
              >
                <Play size={11} fill="currentColor" />
                <span>Pomodoro 15p</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMinimize}
              title="Thu gọn (giữ nguyên vị trí thẻ)"
              className="p-1.5 rounded-xl text-white/55 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <Minimize2 size={15} />
            </button>

            <button
              type="button"
              onClick={onClose}
              title="Đóng Flashcards (Esc)"
              className="p-1.5 rounded-xl text-white/55 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* ── VIEW 1: CHỌN BỘ THẺ (DECK PICKER) ── */}
        {!selectedDeckId && (
          <div className="p-4 sm:p-5 flex flex-col gap-3">
            {/* Thanh tìm kiếm + lọc môn */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm tên bộ thẻ hoặc môn học..."
                  className="w-full h-9 pl-8 pr-3 rounded-xl bg-white/[0.06] border border-white/10 text-xs text-white placeholder-white/40 outline-none focus:border-purple-400/60"
                />
              </div>

              {subjectOptions.length > 0 && (
                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="h-9 px-3 rounded-xl bg-[#251c36] border border-white/10 text-xs font-semibold text-white outline-none focus:border-purple-400/60 cursor-pointer"
                >
                  <option value="all">Tất cả môn ({decks.length})</option>
                  {subjectOptions.map((sj) => (
                    <option key={sj.id} value={sj.id}>
                      {sj.code ? `[${sj.code}] ` : ''}{sj.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {/* Lưới bộ thẻ */}
            {loadingDecks ? (
              <div className="py-12 text-center text-xs text-white/50 flex flex-col items-center gap-2">
                <Layers size={22} className="text-purple-400 animate-pulse" />
                <span>Đang tải danh sách bộ Flashcard…</span>
              </div>
            ) : filteredDecks.length === 0 ? (
              <div className="py-10 px-4 text-center rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5">
                <BookOpen size={22} className="mx-auto text-white/35" />
                <p className="text-xs text-white/65">
                  {decks.length === 0
                    ? 'Bạn chưa có bộ Flashcard nào khả dụng.'
                    : 'Không tìm thấy bộ thẻ khớp từ khóa.'}
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/student/flashcards')}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-300 hover:text-white bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/30 px-3 py-1.5 rounded-xl transition cursor-pointer"
                >
                  <span>Mở trang Flashcards</span>
                  <ExternalLink size={12} />
                </button>
              </div>
            ) : (
              <div
                className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[300px] overflow-y-auto pr-1"
                style={{ scrollbarWidth: 'thin', scrollbarColor: 'rgba(255,255,255,0.18) transparent' }}
              >
                {filteredDecks.map((d) => {
                  const cardCount = d.card_count ?? d.cardCount ?? 0;
                  const subjectCode = d.subject_code || d.subjectCode;
                  const subjectName = d.subject_name || d.subjectName;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setSelectedDeckId(d.id)}
                      className="group text-left p-3 rounded-2xl bg-white/[0.04] hover:bg-purple-500/15 border border-white/10 hover:border-purple-400/40 transition flex flex-col justify-between gap-2 cursor-pointer"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1.5">
                          {subjectCode || subjectName ? (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/25 text-indigo-200 border border-indigo-400/30 truncate max-w-[140px]">
                              {subjectCode || subjectName}
                            </span>
                          ) : (
                            <span className="text-[10px] text-white/40">Flashcard</span>
                          )}
                          <span className="text-[10px] font-mono text-white/55 shrink-0">
                            {cardCount} thẻ
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-bold text-white group-hover:text-purple-200 line-clamp-2 leading-snug">
                          {d.title}
                        </p>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-purple-300/80 group-hover:text-purple-200 font-semibold pt-1 border-t border-white/5">
                        <span>Ôn tập SRS ngay</span>
                        <ChevronRight size={14} className="group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ── VIEW 2: ĐANG HỌC BỘ THẺ (3D FLIP + SRS) ── */}
        {selectedDeckId && (
          <div className="p-4 sm:p-5 flex flex-col gap-3">
            {/* Thanh tiến độ mỏng */}
            {queue.length > 0 && (
              <div className="flex items-center gap-3">
                <div className="flex-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-purple-400 via-teal-400 to-emerald-400 transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                {stats.total > 0 && (
                  <div className="flex items-center gap-2 text-[10px] font-bold tabular-nums shrink-0">
                    <span className="text-emerald-300">✓ {stats.good + stats.easy}</span>
                    <span className="text-rose-300">↻ {stats.again + stats.hard}</span>
                  </div>
                )}
              </div>
            )}

            {loadingQueue ? (
              <div className="h-[260px] flex flex-col items-center justify-center gap-2 text-xs text-white/55">
                <Sparkles size={22} className="text-purple-400 animate-spin" />
                <span>Đang chuẩn bị hàng đợi thẻ SRS…</span>
              </div>
            ) : error ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-xs text-rose-300">{error}</p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => loadDeckStudy(selectedDeckId)}
                    className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
                  >
                    Thử lại
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDeckId(null)}
                    className="px-3 py-1.5 rounded-xl bg-purple-500/25 hover:bg-purple-500/40 text-xs font-bold cursor-pointer"
                  >
                    Chọn bộ thẻ khác
                  </button>
                </div>
              </div>
            ) : queue.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <CheckCircle2 size={28} className="mx-auto text-emerald-400" />
                <p className="text-sm font-bold text-white">Bộ thẻ này chưa có câu hỏi nào.</p>
                <button
                  type="button"
                  onClick={() => setSelectedDeckId(null)}
                  className="px-3.5 py-1.5 rounded-xl bg-purple-500/25 hover:bg-purple-500/40 text-xs font-bold text-purple-200 cursor-pointer"
                >
                  Chọn bộ thẻ khác
                </button>
              </div>
            ) : completed ? (
              /* ── MÀN HÌNH HOÀN THÀNH BỘ THẺ ── */
              <div className="py-4 flex flex-col items-center text-center gap-3.5 animate-fade-in">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 flex items-center justify-center text-[#181226] shadow-lg shadow-orange-500/25">
                  <Trophy size={28} />
                </div>
                <div>
                  <h4 className="text-base font-extrabold text-white">Hoàn thành lượt ôn thẻ!</h4>
                  <p className="text-xs text-white/60 mt-0.5">{activeDeckTitle}</p>
                </div>

                <div className="grid grid-cols-4 gap-2 w-full">
                  <div className="rounded-xl bg-white/[0.05] border border-white/10 py-2 px-2">
                    <div className="text-sm font-extrabold text-white font-mono">{stats.total}</div>
                    <div className="text-[10px] text-white/50">Đã ôn</div>
                  </div>
                  <div className="rounded-xl bg-white/[0.05] border border-white/10 py-2 px-2">
                    <div className={`text-sm font-extrabold font-mono ${accuracyPct >= 70 ? 'text-emerald-300' : 'text-amber-300'}`}>
                      {accuracyPct}%
                    </div>
                    <div className="text-[10px] text-white/50">Thuộc</div>
                  </div>
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/20 py-2 px-2">
                    <div className="text-sm font-extrabold text-emerald-300 font-mono">{stats.good + stats.easy}</div>
                    <div className="text-[10px] text-emerald-200/70">Tốt / Dễ</div>
                  </div>
                  <div className="rounded-xl bg-rose-500/10 border border-rose-400/20 py-2 px-2">
                    <div className="text-sm font-extrabold text-rose-300 font-mono">{stats.again + stats.hard}</div>
                    <div className="text-[10px] text-rose-200/70">Lại / Khó</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  {missedCards.length > 0 && (
                    <button
                      type="button"
                      onClick={handleRetryMissed}
                      className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#eb5e34] hover:bg-[#d9532b] text-white text-xs font-bold shadow-md transition active:scale-95 cursor-pointer"
                    >
                      <RotateCcw size={13} />
                      <span>Ôn lại {missedCards.length} thẻ hay quên</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => loadDeckStudy(selectedDeckId)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition cursor-pointer"
                  >
                    <RotateCcw size={13} />
                    <span>Học lại tất cả</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDeckId(null)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold transition cursor-pointer"
                  >
                    <Layers size={13} />
                    <span>Đổi bộ thẻ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/student/flashcards/${selectedDeckId}/test`)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-purple-500/25 hover:bg-purple-500/40 border border-purple-400/35 text-purple-200 text-xs font-bold transition cursor-pointer"
                  >
                    <span>Kiểm tra</span>
                    <ExternalLink size={12} />
                  </button>
                </div>
              </div>
            ) : currentCard ? (
              /* ── THẺ LẬT 3D (FRONT / BACK) ── */
              <>
                <div className="w-full" style={{ perspective: '1200px' }}>
                  <div
                    style={{
                      position: 'relative',
                      transformStyle: 'preserve-3d',
                      transition: 'transform 0.45s cubic-bezier(0.4, 0, 0.2, 1)',
                      transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                    }}
                    className="w-full h-[230px] sm:h-[260px]"
                  >
                    {/* ── MẶT TRƯỚC (CÂU HỎI) ── */}
                    <div
                      style={{ position: 'absolute', inset: 0, backfaceVisibility: 'hidden' }}
                      onClick={() => setFlipped(true)}
                      className="rounded-2xl bg-[#241b35]/90 hover:bg-[#291f3d]/95 border border-white/15 p-4 sm:p-5 flex flex-col justify-between cursor-pointer transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2 shrink-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-purple-500/20 text-purple-200 border border-purple-400/30">
                            {TYPE_LABELS[currentCard.type] || 'Câu hỏi'}
                          </span>
                          {currentCard.difficulty && DIFF_META[currentCard.difficulty] && (
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border ${DIFF_META[currentCard.difficulty].cls}`}>
                              {DIFF_META[currentCard.difficulty].label}
                            </span>
                          )}
                        </div>
                        <span className="flex items-center gap-1 text-[11px] text-white/45">
                          <Eye size={13} />
                          <span>Nhấn để xem đáp án</span>
                        </span>
                      </div>

                      <div className="relative flex-1 min-h-0 flex items-center justify-center px-8 sm:px-10 overflow-y-auto text-center">
                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handlePrev(); }}
                          disabled={currentIdx === 0}
                          aria-label="Thẻ trước"
                          className="absolute left-0 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 text-white/60 hover:text-white flex items-center justify-center disabled:opacity-20 disabled:pointer-events-none transition cursor-pointer"
                        >
                          <ChevronLeft size={16} />
                        </button>

                        <div className="text-sm sm:text-base font-semibold text-white leading-relaxed select-text">
                          <MathText content={currentCard.question} />
                        </div>

                        <button
                          type="button"
                          onClick={(e) => { e.stopPropagation(); handleNext(); }}
                          disabled={currentIdx >= queue.length - 1}
                          aria-label="Thẻ sau"
                          className="absolute right-0 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/5 hover:bg-white/15 text-white/60 hover:text-white flex items-center justify-center disabled:opacity-20 disabled:pointer-events-none transition cursor-pointer"
                        >
                          <ChevronRight size={16} />
                        </button>
                      </div>

                      <div className="text-center text-[10px] text-white/35 shrink-0">
                        Nhấn vào thẻ hoặc phím Space để lật
                      </div>
                    </div>

                    {/* ── MẶT SAU (ĐÁP ÁN & GIẢI THÍCH) ── */}
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        backfaceVisibility: 'hidden',
                        transform: 'rotateY(180deg)',
                      }}
                      onClick={() => setFlipped(false)}
                      className="rounded-2xl bg-[#271d3a]/95 border-2 border-teal-400/50 p-4 sm:p-5 flex flex-col justify-between cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 shrink-0">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-lg bg-teal-500/20 text-teal-200 border border-teal-400/35">
                          Đáp án
                        </span>
                        <span className="flex items-center gap-1 text-[11px] text-white/45">
                          <EyeOff size={13} />
                          <span>Lật lại câu hỏi</span>
                        </span>
                      </div>

                      <div className="flex-1 min-h-0 flex flex-col items-center justify-center gap-2.5 overflow-y-auto px-3 text-center my-1">
                        <div className="text-sm sm:text-base font-bold text-teal-200 leading-relaxed select-text">
                          <MathText content={currentCard.answer} />
                        </div>
                        {currentCard.explanation && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="w-full max-w-lg rounded-xl bg-black/30 border border-white/10 p-2.5 text-left select-text"
                          >
                            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300 mb-0.5">
                              Giải thích
                            </p>
                            <div className="text-xs text-white/80 leading-relaxed">
                              <MathText content={currentCard.explanation} />
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="text-center text-[10px] text-white/40 shrink-0">
                        Chọn mức độ nhớ bên dưới (phím 1–4)
                      </div>
                    </div>
                  </div>
                </div>

                {/* ── THANH ĐÁNH GIÁ SRS / NÚT LẬT THẺ ── */}
                {!flipped ? (
                  <button
                    type="button"
                    onClick={() => setFlipped(true)}
                    className="w-full py-2.5 rounded-2xl bg-purple-500/25 hover:bg-purple-500/40 border border-purple-400/40 text-white text-xs font-bold tracking-wide transition active:scale-[0.99] cursor-pointer"
                  >
                    Lật xem đáp án (Space)
                  </button>
                ) : (
                  <div className="grid grid-cols-4 gap-2">
                    {RATINGS.map((r) => (
                      <button
                        key={r.key}
                        type="button"
                        onClick={() => handleRate(r.key)}
                        className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl border text-xs font-bold transition active:scale-95 cursor-pointer ${r.cls}`}
                      >
                        <span className="text-sm">{r.emoji}</span>
                        <span>{r.label}</span>
                        <span className="hidden sm:inline text-[10px] opacity-55 font-mono">
                          [{r.shortcut}]
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(FocusFlashcardStage);
