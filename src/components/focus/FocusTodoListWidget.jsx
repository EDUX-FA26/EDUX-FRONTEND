import React, { useState, useEffect, useCallback, useMemo, memo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Check, X, Plus, ChevronDown, ChevronRight, ChevronUp, Sparkles,
  Play, ExternalLink, BookOpen, Layers
} from 'lucide-react';
import TodoService from '../../services/todo.service';
import FocusPresetsPanel from './FocusPresetsPanel';

/** Icon 6 chấm kéo thả (Grip dots: cố định kích thước 8px x 12px không bao giờ bị phóng to) */
function GripDotsIcon({ className = 'text-white/35' }) {
  return (
    <svg
      width="8"
      height="12"
      viewBox="0 0 8 12"
      fill="currentColor"
      className={className}
      style={{
        width: '8px',
        height: '12px',
        minWidth: '8px',
        maxWidth: '8px',
        minHeight: '12px',
        maxHeight: '12px',
        flexShrink: 0,
        display: 'inline-block',
      }}
    >
      <circle cx="2" cy="2" r="1.1" />
      <circle cx="6" cy="2" r="1.1" />
      <circle cx="2" cy="6" r="1.1" />
      <circle cx="6" cy="6" r="1.1" />
      <circle cx="2" cy="10" r="1.1" />
      <circle cx="6" cy="10" r="1.1" />
    </svg>
  );
}

/** Nhánh nối hình chữ L trong cây phân cấp Tree View (└) */
function TreeBranchLIcon({ className = 'text-white/35' }) {
  return (
    <svg
      width="12"
      height="16"
      viewBox="0 0 12 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className={className}
      style={{
        width: '12px',
        height: '16px',
        minWidth: '12px',
        maxWidth: '12px',
        minHeight: '16px',
        maxHeight: '16px',
        flexShrink: 0,
        display: 'inline-block',
      }}
    >
      <path d="M3 0v9h7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const isUuid = (id) => typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

const ACTIVITY_META = {
  review: { label: 'Ôn tập', defaultMinutes: 25, badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/30' },
  practice: { label: 'Luyện tập', defaultMinutes: 30, badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/30' },
  diagnostic: { label: 'Khảo sát', defaultMinutes: 20, badgeClass: 'bg-purple-500/20 text-purple-200 border-purple-400/30' },
};

function getSuggestedMinutes(task, fallbackMinutes = 25) {
  const act = task?.studyPlanDay?.activity || task?.activity;
  if (task?.durationMinutes && Number(task.durationMinutes) >= 5) {
    return Math.min(60, Math.max(10, Number(task.durationMinutes)));
  }
  if (act && ACTIVITY_META[act]) return ACTIVITY_META[act].defaultMinutes;
  if (task?.flashcardDeck) return 15;
  return fallbackMinutes;
}

function getTodayVN() {
  try {
    return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/** Tách nhóm/cha từ description: [group:Tên Nhóm] Nội dung */
function parseTodoItem(item) {
  let group = null;
  let cleanDesc = item.description || '';
  const match = cleanDesc.match(/^\[group:(.+?)\]\s*/);
  if (match) {
    group = match[1];
    cleanDesc = cleanDesc.replace(/^\[group:(.+?)\]\s*/, '');
  } else if (item.sourceType === 'STUDY_PLANNER') {
    group = 'EduX Study Plan';
  }
  return {
    ...item,
    group,
    cleanDesc,
  };
}

function FocusTodoListWidget({
  activeTodoId,
  hasActiveSession = false,
  onSelectTodo,
  onQuickStartTodo,
  onOpenFlashcardDeck,
  onSessionTodoChange,
}) {
  const navigate = useNavigate();
  const [todos, setTodos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [showPresets, setShowPresets] = useState(false);
  const [isWidgetCollapsed, setIsWidgetCollapsed] = useState(() => {
    try {
      return localStorage.getItem('focus_room_todo_collapsed') === 'true';
    } catch {
      return false;
    }
  });

  const toggleWidgetCollapse = useCallback(() => {
    setIsWidgetCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('focus_room_todo_collapsed', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  // Danh sách các nhóm tuỳ chỉnh
  const [extraGroups, setExtraGroups] = useState(() => {
    try {
      const stored = localStorage.getItem('focus_room_extra_groups');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [startingPlanId, setStartingPlanId] = useState(null);
  const [showEduxToday, setShowEduxToday] = useState(true);

  // State thêm nhiệm vụ con / nhiệm vụ mới
  const [isAddingTask, setIsAddingTask] = useState(false);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskGroup, setNewTaskGroup] = useState('');

  // State thêm nhóm mới
  const [isAddingGroup, setIsAddingGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');

  // Presets & Gợi ý từ Study Planner 7 ngày
  const [suggestions, setSuggestions] = useState([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [customPresets, setCustomPresets] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('focus_todo_presets') || '[]');
    } catch {
      return [];
    }
  });

  // Tải danh sách todo từ backend (có fallback local storage khi offline)
  const loadTodos = useCallback(async () => {
    try {
      const res = await TodoService.list({ limit: 100 });
      const items = res.data?.items || [];
      setTodos(items.map(parseTodoItem));
      try {
        localStorage.setItem('focus_room_local_todos', JSON.stringify(items));
      } catch {}
    } catch (err) {
      console.warn('Backend Todo list không khả dụng, dùng dữ liệu lưu trữ nội bộ:', err);
      const saved = localStorage.getItem('focus_room_local_todos');
      if (saved) {
        setTodos(JSON.parse(saved).map(parseTodoItem));
      } else {
        setTodos([]);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // Tải gợi ý Study Planner 7 ngày
  const loadSuggestions = useCallback(async () => {
    setLoadingSuggestions(true);
    try {
      const res = await TodoService.getStudyPlanSuggestions();
      setSuggestions(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error('Lỗi tải gợi ý Study Plan:', err);
    } finally {
      setLoadingSuggestions(false);
    }
  }, []);

  // Nạp đồng thời Todo + Gợi ý EduX ngay khi mở Focus Room
  useEffect(() => {
    loadTodos();
    loadSuggestions();
  }, [loadTodos, loadSuggestions]);

  // Đồng bộ lưu trữ offline mỗi khi todos thay đổi
  const syncLocalTodos = (newTodos) => {
    try {
      localStorage.setItem('focus_room_local_todos', JSON.stringify(newTodos));
    } catch { }
  };

  useEffect(() => {
    if (showPresets) {
      loadSuggestions();
    }
  }, [showPresets, loadSuggestions]);

  // Gợi ý "EduX Hôm nay": các ngày Study Plan chưa thêm vào To-Do, ưu tiên ngày hôm nay / gần nhất
  const eduxTodaySuggestions = useMemo(() => {
    const today = getTodayVN();
    const unadded = suggestions.filter((s) => !s.todoId);
    if (unadded.length === 0) return [];
    const sorted = [...unadded].sort((a, b) => {
      const aToday = a.studyDate === today ? 0 : a.studyDate && a.studyDate < today ? 1 : 2;
      const bToday = b.studyDate === today ? 0 : b.studyDate && b.studyDate < today ? 1 : 2;
      if (aToday !== bToday) return aToday - bToday;
      return (a.day || 0) - (b.day || 0);
    });
    return sorted.slice(0, 3);
  }, [suggestions]);

  // Mở bài học trực tiếp (1-click Actionable Todo)
  const handleOpenResource = useCallback(
    (task, e) => {
      e?.stopPropagation();
      if (task.studyPlanDay) {
        const params = new URLSearchParams();
        if (task.subject?.id) params.set('subjectId', task.subject.id);
        if (task.studyPlanDay.day) params.set('day', String(task.studyPlanDay.day));
        if (task.studyPlanDay.id) params.set('planDayId', task.studyPlanDay.id);
        navigate(`/student/study-plan?${params.toString()}`);
        return;
      }
      if (task.flashcardDeck?.id) {
        if (onOpenFlashcardDeck) {
          onOpenFlashcardDeck(task.flashcardDeck.id);
        } else {
          navigate(`/student/flashcards/${task.flashcardDeck.id}/study`);
        }
        return;
      }
      if (task.subject?.id) {
        navigate(`/student/study-plan?subjectId=${task.subject.id}`);
      }
    },
    [navigate, onOpenFlashcardDeck]
  );

  // Bắt đầu nhanh phiên Focus cho 1 Todo có sẵn (tự gợi ý thời lượng & mục tiêu)
  const handleQuickStartTask = useCallback(
    (task, e) => {
      e?.stopPropagation();
      if (!isUuid(task.id)) return;
      if (onQuickStartTodo) {
        onQuickStartTodo({
          todoId: task.id,
          goalTitle: task.topic?.name || task.title,
          focusMinutes: getSuggestedMinutes(task),
        });
      } else {
        onSelectTodo?.(task.id);
      }
    },
    [onQuickStartTodo, onSelectTodo]
  );

  // 1 chạm từ thẻ "EduX Hôm nay": tạo Todo từ Study Plan rồi chạy phiên Focus luôn
  const handleStartFromSuggestion = useCallback(
    async (item, e) => {
      e?.stopPropagation();
      if (startingPlanId) return;
      setStartingPlanId(item.planDayId);
      try {
        const res = await TodoService.createFromStudyPlan(item.planDayId);
        const createdTodo = res.data?.todo;
        await Promise.all([loadTodos(), loadSuggestions()]);
        if (createdTodo?.id) {
          if (onQuickStartTodo && !hasActiveSession) {
            onQuickStartTodo({
              todoId: createdTodo.id,
              goalTitle: item.topic?.name || createdTodo.title,
              focusMinutes: getSuggestedMinutes(item),
            });
          } else {
            onSelectTodo?.(createdTodo.id);
          }
        }
      } catch (err) {
        console.error('Lỗi bắt đầu học từ gợi ý EduX:', err);
      } finally {
        setStartingPlanId(null);
      }
    },
    [startingPlanId, loadTodos, loadSuggestions, onQuickStartTodo, hasActiveSession, onSelectTodo]
  );

  // Phân loại Todos theo Cây Phân Cấp (Hierarchical Nested Groups & Tasks)
  const { standaloneTasks, groupedTasks, totalCount, completedCount } = useMemo(() => {
    const standalone = [];
    const groupsMap = {};

    extraGroups.forEach((g) => {
      groupsMap[g] = [];
    });

    let completed = 0;
    todos.forEach((t) => {
      if (t.status === 'COMPLETED') completed++;
      if (t.group) {
        if (!groupsMap[t.group]) groupsMap[t.group] = [];
        groupsMap[t.group].push(t);
      } else {
        standalone.push(t);
      }
    });

    return {
      standaloneTasks: standalone,
      groupedTasks: groupsMap,
      totalCount: todos.length,
      completedCount: completed,
    };
  }, [todos, extraGroups]);

  const handleSelectTask = (taskId) => {
    if (!taskId) return;
    if (!isUuid(taskId)) {
      console.warn('Nhiệm vụ chưa đồng bộ UUID lên máy chủ:', taskId);
      return;
    }
    onSelectTodo?.(taskId);
  };

  // Đổi trạng thái Todo (TODO <-> COMPLETED) có Rollback khi lỗi
  const handleToggleStatus = async (task, e) => {
    e?.stopPropagation();
    const previousTodos = [...todos];
    const nextStatus = task.status === 'COMPLETED' ? 'TODO' : 'COMPLETED';
    const updated = todos.map((t) =>
      t.id === task.id
        ? { ...t, status: nextStatus, completedAt: nextStatus === 'COMPLETED' ? new Date().toISOString() : null }
        : t
    );
    setTodos(updated);
    syncLocalTodos(updated);

    try {
      if (isUuid(task.id)) {
        await TodoService.changeStatus(task.id, nextStatus);
      }
    } catch (err) {
      console.warn('Change status error, rolling back:', err.message);
      setTodos(previousTodos);
      syncLocalTodos(previousTodos);
    }
  };

  // Xoá Todo có Rollback khi lỗi
  const handleDeleteTask = async (taskId, e) => {
    e?.stopPropagation();
    const previousTodos = [...todos];
    const updated = todos.filter((t) => t.id !== taskId);
    setTodos(updated);
    syncLocalTodos(updated);
    if (activeTodoId === taskId && onSessionTodoChange) {
      onSessionTodoChange(null);
    }

    try {
      if (isUuid(taskId)) {
        await TodoService.remove(taskId);
      }
    } catch (err) {
      console.warn('Remove todo error, rolling back:', err.message);
      setTodos(previousTodos);
      syncLocalTodos(previousTodos);
    }
  };

  // Xoá Group
  const handleDeleteGroup = async (groupName, e) => {
    e?.stopPropagation();
    const nextGroups = extraGroups.filter((g) => g !== groupName);
    setExtraGroups(nextGroups);
    localStorage.setItem('focus_room_extra_groups', JSON.stringify(nextGroups));

    const updated = todos.filter((t) => t.group !== groupName);
    setTodos(updated);
    syncLocalTodos(updated);

    const tasksToDelete = todos.filter((t) => t.group === groupName);
    for (const t of tasksToDelete) {
      try {
        await TodoService.remove(t.id);
      } catch { }
    }
  };

  // Tạo Task mới
  const handleCreateTask = async (e) => {
    e?.preventDefault();
    if (!newTaskTitle.trim()) {
      setIsAddingTask(false);
      return;
    }

    const title = newTaskTitle.trim();
    const group = newTaskGroup.trim();
    const description = group ? `[group:${group}]` : undefined;

    const tempId = 'task-' + Date.now();
    const newTask = {
      id: tempId,
      title,
      description: description || '',
      group: group || null,
      status: 'TODO',
      priority: 'MEDIUM',
    };

    const nextTodos = [...todos, newTask];
    setTodos(nextTodos);
    syncLocalTodos(nextTodos);

    if (group) {
      setCollapsedGroups((prev) => ({ ...prev, [group]: false }));
      if (!extraGroups.includes(group)) {
        const nextG = [...extraGroups, group];
        setExtraGroups(nextG);
        localStorage.setItem('focus_room_extra_groups', JSON.stringify(nextG));
      }
    }
    setNewTaskTitle('');
    setNewTaskGroup('');
    setIsAddingTask(false);

    try {
      const res = await TodoService.create({
        title,
        description,
        priority: 'MEDIUM',
      });
      if (res.data?.id) {
        setTodos((prev) => {
          const fresh = prev.map((t) => (t.id === tempId ? parseTodoItem(res.data) : t));
          syncLocalTodos(fresh);
          return fresh;
        });
      }
    } catch (err) {
      console.warn('Tạo Todo offline:', err.response?.data || err.message);
    }
  };

  // Tạo Group mới
  const handleCreateGroup = (e) => {
    e?.preventDefault();
    if (!newGroupName.trim()) {
      setIsAddingGroup(false);
      return;
    }
    const groupName = newGroupName.trim();
    if (!extraGroups.includes(groupName)) {
      const nextGroups = [...extraGroups, groupName];
      setExtraGroups(nextGroups);
      localStorage.setItem('focus_room_extra_groups', JSON.stringify(nextGroups));
    }
    setNewTaskGroup(groupName);
    setIsAddingGroup(false);
    setIsAddingTask(true);
    setNewGroupName('');
  };

  // Thêm gợi ý từ Study Planner 7 ngày
  const handleAddFromPlan = async (planDayId) => {
    try {
      await TodoService.createFromStudyPlan(planDayId);
      await Promise.all([loadTodos(), loadSuggestions()]);
    } catch (err) {
      console.error('Lỗi thêm gợi ý Study Plan vào Todo:', err);
    }
  };

  // Thêm hàng loạt nhiều ngày Study Plan
  const handleBulkAddFromPlan = async (planDayIds = []) => {
    if (!planDayIds.length) return;
    await Promise.allSettled(planDayIds.map((id) => TodoService.createFromStudyPlan(id)));
    await Promise.all([loadTodos(), loadSuggestions()]);
  };

  // Thêm Todo từ Chủ đề cần ôn hoặc Flashcard Deck (có thể bắt đầu phiên học luôn)
  const handleAddResourceTodo = async (payload, autoStartMinutes = null) => {
    let createdTodo = null;
    try {
      const res = await TodoService.create(payload);
      createdTodo = res.data;
      await loadTodos();
    } catch (err) {
      const existingId = err?.response?.data?.data?.existingId;
      if (existingId) {
        createdTodo = { id: existingId, title: payload.title };
      } else {
        console.error('Lỗi thêm gợi ý EduX vào Todo:', err);
        return;
      }
    }

    if (autoStartMinutes && createdTodo?.id) {
      if (onQuickStartTodo && !hasActiveSession) {
        onQuickStartTodo({
          todoId: createdTodo.id,
          goalTitle: payload.title,
          focusMinutes: autoStartMinutes,
        });
      } else {
        onSelectTodo?.(createdTodo.id);
      }
    }
  };

  // Lưu To-Do-List hiện tại thành Preset (inline, không dùng prompt/alert)
  const handleSaveAsPreset = (name) => {
    const cleanName = String(name || '').trim();
    if (!cleanName) return;

    const presetTasks = todos.map((t) => ({
      title: t.title,
      group: t.group || null,
      priority: t.priority,
    }));

    const nextPresets = [...customPresets, { id: Date.now(), name: cleanName, tasks: presetTasks }];
    setCustomPresets(nextPresets);
    try {
      localStorage.setItem('focus_todo_presets', JSON.stringify(nextPresets));
    } catch {}
  };

  // Xoá Custom Preset
  const handleDeletePreset = (presetId) => {
    const nextPresets = customPresets.filter((p) => p.id !== presetId);
    setCustomPresets(nextPresets);
    try {
      localStorage.setItem('focus_todo_presets', JSON.stringify(nextPresets));
    } catch {}
  };

  // Áp dụng Preset
  const handleApplyPreset = async (preset) => {
    if (!preset.tasks || preset.tasks.length === 0) return;
    try {
      await Promise.allSettled(
        preset.tasks.map((t) =>
          TodoService.create({
            title: t.title,
            description: t.group ? `[group:${t.group}]` : undefined,
            priority: t.priority || 'MEDIUM',
          })
        )
      );
      await loadTodos();
      setShowPresets(false);
    } catch (err) {
      console.error('Lỗi áp dụng Preset:', err.response?.data || err.message);
    }
  };

  const toggleGroupCollapse = (groupName) => {
    setCollapsedGroups((prev) => ({
      ...prev,
      [groupName]: !prev[groupName],
    }));
  };

  return (
    <div className="relative">
      {isWidgetCollapsed ? (
        <button
          type="button"
          onClick={toggleWidgetCollapse}
          className="
            flex items-center gap-2.5 px-3.5 py-2 rounded-2xl
            bg-[#181226]/85 hover:bg-[#201833]/95
            border border-white/15 hover:border-white/25
            text-white shadow-2xl backdrop-blur-2xl
            transition-all duration-200 active:scale-95 group select-none
          "
          style={{
            boxShadow: '0 16px 32px -8px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.06)',
          }}
          title="Mở danh sách việc cần làm (To-Do-List)"
        >
          <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-xs font-semibold tracking-wide text-white/90 group-hover:text-white">
            To-Do-List
          </span>
          <span className="text-[11px] font-mono text-white/60 bg-white/10 px-2 py-0.5 rounded-full tabular-nums">
            {completedCount}/{totalCount}
          </span>
          <ChevronDown size={14} className="text-white/60 group-hover:text-white group-hover:translate-y-0.5 transition-transform" />
        </button>
      ) : (
        <>
          {/* ── BẢNG TO-DO-LIST (Hierarchical Tree View chuẩn 100% theo ảnh) ── */}
          <div
            className="
              w-[320px] sm:w-[350px]
              rounded-2xl
              bg-[#181226]/85 backdrop-blur-2xl
              border border-white/10
              text-white
              shadow-2xl
              select-none
              overflow-hidden
              transition-all
            "
            style={{
              boxShadow: '0 24px 48px -12px rgba(0,0,0,0.5), 0 0 0 1px rgba(255,255,255,0.06)',
              padding: '16px 20px',
            }}
          >
            {/* Header: To-Do-List (completed/total) + Presets button + Thu gọn */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-1.5 min-w-0">
                <span className="text-base font-semibold text-white tracking-wide">To-Do-List</span>
                <span className="text-xs text-white/50 tabular-nums">
                  ({completedCount}/{totalCount})
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setShowPresets((prev) => !prev)}
                  className={`
                    rounded-full px-3.5 py-0.5 text-xs font-normal border transition-all active:scale-95
                    ${showPresets
                      ? 'bg-white text-[#181226] border-white shadow-sm'
                      : 'border-white/35 text-white/80 hover:text-white hover:border-white/70 bg-transparent hover:bg-white/10'
                    }
                  `}
                >
                  Presets
                </button>

                <button
                  type="button"
                  onClick={toggleWidgetCollapse}
                  className="p-1 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition active:scale-95"
                  title="Thu gọn To-Do-List"
                >
                  <ChevronUp size={16} />
                </button>
              </div>
            </div>

        {/* Divider thanh mảnh dưới Header */}
        <div className="w-full h-[1px] bg-white/15 mt-3 mb-2" />

        {/* Danh sách nhiệm vụ lồng nhau (Hierarchical Tree View List) */}
        <div
          className="max-h-[380px] overflow-y-auto space-y-1.5 pr-1 font-sans"
          style={{
            scrollbarWidth: 'thin',
            scrollbarColor: 'rgba(255,255,255,0.15) transparent',
          }}
        >
          {/* ── THẺ GỢI Ý "EDUX HÔM NAY" (Hướng 1 & 2) ── */}
          {eduxTodaySuggestions.length > 0 && (
            <div className="mb-2 rounded-xl border border-amber-400/25 bg-gradient-to-br from-amber-500/12 via-purple-500/10 to-teal-500/10 p-2.5">
              <div
                onClick={() => setShowEduxToday((v) => !v)}
                className="flex items-center justify-between gap-2 cursor-pointer"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <Sparkles size={13} className="text-amber-300 shrink-0" />
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-200 truncate">
                    EduX Hôm nay
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-amber-400/20 text-amber-200">
                    {eduxTodaySuggestions.length}
                  </span>
                </div>
                <span className="text-white/50">
                  {showEduxToday ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                </span>
              </div>

              {showEduxToday && (
                <div className="mt-2 space-y-1.5">
                  {eduxTodaySuggestions.map((item) => {
                    const meta = ACTIVITY_META[item.activity] || ACTIVITY_META.review;
                    const mins = getSuggestedMinutes(item);
                    const isStarting = startingPlanId === item.planDayId;
                    return (
                      <div
                        key={item.planDayId}
                        className="rounded-lg bg-black/25 hover:bg-black/35 border border-white/10 px-2.5 py-2 transition"
                      >
                        <div className="flex items-center justify-between gap-1.5 mb-1">
                          <div className="flex items-center gap-1 min-w-0 flex-wrap">
                            {item.subject?.code && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/25 text-indigo-200 border border-indigo-400/30 leading-none">
                                {item.subject.code}
                              </span>
                            )}
                            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border leading-none ${meta.badgeClass}`}>
                              {meta.label} · N{item.day}
                            </span>
                          </div>
                          <span className="text-[10px] text-white/50 font-mono shrink-0">
                            {mins}p
                          </span>
                        </div>

                        <p
                          className="text-xs font-medium text-white/90 truncate"
                          title={item.topic?.name || item.reason}
                        >
                          {item.topic?.name || item.reason || 'Nhiệm vụ học tập cá nhân hóa'}
                        </p>

                        <div className="mt-1.5 flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAddFromPlan(item.planDayId)}
                            className="text-[10px] font-semibold text-white/70 hover:text-white bg-white/10 hover:bg-white/15 px-2 py-0.5 rounded-md transition cursor-pointer"
                            title="Thêm vào danh sách To-Do"
                          >
                            + To-Do
                          </button>
                          <button
                            type="button"
                            disabled={Boolean(startingPlanId)}
                            onClick={(e) => handleStartFromSuggestion(item, e)}
                            className="flex items-center gap-1 text-[10px] font-bold text-[#181226] bg-[#2dd4bf] hover:bg-[#5eead4] px-2 py-0.5 rounded-md transition active:scale-95 disabled:opacity-50 cursor-pointer"
                            title={`Tạo To-Do và bắt đầu phiên tập trung ${mins} phút`}
                          >
                            <Play size={10} fill="currentColor" />
                            <span>{isStarting ? 'Đang mở...' : `Học ngay (${mins}p)`}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {loading ? (
            <div className="py-6 text-center text-xs text-white/40">Đang tải danh sách...</div>
          ) : todos.length === 0 && Object.keys(groupedTasks).length === 0 ? (
            <div className="py-5 text-center text-xs text-white/45 space-y-2">
              <p className="italic">Chưa có nhiệm vụ nào trong To-Do.</p>
              <button
                type="button"
                onClick={() => navigate('/student/study-plan')}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-300 hover:text-amber-200 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/25 px-3 py-1 rounded-full transition cursor-pointer"
              >
                <Sparkles size={12} />
                <span>Mở EduX Study Plan</span>
                <ExternalLink size={11} />
              </button>
            </div>
          ) : (
            <>
              {/* Hàm render 1 dòng Todo dùng chung (có badge EduX + 1-click Mở bài / Chạy Pomodoro) */}
              {(() => {
                const renderTaskRow = (task, nested = false) => {
                  const isCompleted = task.status === 'COMPLETED';
                  const isLinked = activeTodoId === task.id;
                  const actMeta = task.studyPlanDay?.activity
                    ? ACTIVITY_META[task.studyPlanDay.activity]
                    : null;
                  const hasResource = Boolean(task.studyPlanDay || task.flashcardDeck || task.subject);
                  const resourceLabel = task.studyPlanDay
                    ? 'Làm bài'
                    : task.flashcardDeck
                      ? 'Ôn thẻ'
                      : 'EduX';
                  const suggestedMins = getSuggestedMinutes(task);
                  const showMetaRow = Boolean(
                    task.subject || task.studyPlanDay || task.flashcardDeck || (isLinked && hasActiveSession)
                  );

                  return (
                    <div
                      key={task.id}
                      onClick={() => handleSelectTask(task.id)}
                      className={`
                        group relative rounded-lg transition-colors cursor-pointer
                        ${nested ? 'py-1.5 pl-4 pr-1' : 'py-1.5 px-1'}
                        ${isLinked
                          ? 'bg-teal-400/15 ring-1 ring-teal-400/35'
                          : 'hover:bg-white/5'
                        }
                      `}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          {nested && <TreeBranchLIcon />}
                          <GripDotsIcon />

                          {/* Checkbox vuông bo viền */}
                          <button
                            type="button"
                            onClick={(e) => handleToggleStatus(task, e)}
                            style={{
                              width: '16px',
                              height: '16px',
                              minWidth: '16px',
                              minHeight: '16px',
                              flexShrink: 0,
                            }}
                            className={`
                              rounded flex items-center justify-center transition-all cursor-pointer
                              ${isCompleted
                                ? 'bg-[#2dd4bf] border border-[#2dd4bf] shadow-sm text-[#181226]'
                                : 'border-[1.5px] border-white/50 bg-transparent hover:border-white'
                              }
                            `}
                          >
                            {isCompleted && <Check size={11} strokeWidth={3} />}
                          </button>

                          {/* Chấm ưu tiên cao */}
                          {!isCompleted && task.priority === 'HIGH' && (
                            <span
                              className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"
                              title="Ưu tiên cao"
                            />
                          )}

                          {/* Tiêu đề nhiệm vụ */}
                          <span
                            className={`
                              text-sm truncate select-none leading-snug
                              ${isCompleted
                                ? 'line-through text-[#2dd4bf]'
                                : 'text-white/90 group-hover:text-white'
                              }
                            `}
                            title={task.title}
                          >
                            {task.title}
                          </span>
                        </div>

                        {/* Nút hành động nhanh (Play / Xoá) */}
                        <div className="flex items-center gap-0.5 shrink-0">
                          {!isCompleted && !hasActiveSession && isUuid(task.id) && (
                            <button
                              type="button"
                              onClick={(e) => handleQuickStartTask(task, e)}
                              title={`Bắt đầu phiên tập trung (${suggestedMins} phút)`}
                              className="opacity-70 group-hover:opacity-100 text-teal-300 hover:text-[#181226] hover:bg-teal-300 rounded p-1 transition cursor-pointer"
                            >
                              <Play size={11} fill="currentColor" />
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={(e) => handleDeleteTask(task.id, e)}
                            title="Xoá nhiệm vụ"
                            className="text-white/25 hover:text-white transition p-0.5 cursor-pointer"
                          >
                            <X size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Dòng badge ngữ cảnh EduX + nút 1 chạm mở bài học */}
                      {showMetaRow && (
                        <div className={`mt-1 flex items-center justify-between gap-1.5 flex-wrap ${nested ? 'pl-8' : 'pl-6'}`}>
                          <div className="flex items-center gap-1 flex-wrap min-w-0">
                            {isLinked && hasActiveSession && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-teal-400/20 text-teal-200 border border-teal-400/35 leading-none">
                                Đang học
                              </span>
                            )}
                            {task.subject && (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-indigo-500/25 text-indigo-200 border border-indigo-400/30 leading-none truncate max-w-[90px]">
                                {task.subject.code || task.subject.name}
                              </span>
                            )}
                            {actMeta && task.studyPlanDay && (
                              <span className={`text-[9px] font-semibold px-1.5 py-0.5 rounded border leading-none ${actMeta.badgeClass}`}>
                                {actMeta.label} · N{task.studyPlanDay.day}
                              </span>
                            )}
                            {task.studyPlanDay?.submitted && (
                              <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 leading-none">
                                Đã nộp
                              </span>
                            )}
                            {task.flashcardDeck && (
                              <span className="inline-flex items-center gap-0.5 text-[9px] font-semibold px-1.5 py-0.5 rounded bg-purple-500/25 text-purple-200 border border-purple-400/30 leading-none">
                                <Layers size={9} />
                                Flashcard
                              </span>
                            )}
                          </div>

                          {hasResource && (
                            <button
                              type="button"
                              onClick={(e) => handleOpenResource(task, e)}
                              title={`Mở ${resourceLabel} ngay`}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-200 hover:text-white bg-amber-500/15 hover:bg-amber-500/30 border border-amber-400/30 px-1.5 py-0.5 rounded-md transition cursor-pointer shrink-0"
                            >
                              {task.flashcardDeck ? <Layers size={10} /> : <BookOpen size={10} />}
                              <span>{resourceLabel}</span>
                              <ExternalLink size={9} />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                };

                return (
                  <>
                    {/* 1. Nhiệm vụ độc lập cấp cao nhất */}
                    {standaloneTasks.map((task) => renderTaskRow(task, false))}

                    {/* 2. Nhóm nhiệm vụ cấp cha & Các nhiệm vụ con phân nhánh (Tree View) */}
                    {Object.entries(groupedTasks).map(([groupName, groupItems]) => {
                      const isCollapsed = collapsedGroups[groupName];
                      const groupCompleted = groupItems.filter((t) => t.status === 'COMPLETED').length;
                      const isEduxGroup = groupName === 'EduX Study Plan';

                      return (
                        <div key={groupName} className="pt-0.5">
                          {/* Header Nhóm */}
                          <div
                            onClick={() => toggleGroupCollapse(groupName)}
                            className="group flex items-center justify-between gap-2 py-1.5 px-1 rounded-lg hover:bg-white/5 cursor-pointer text-white/90"
                          >
                            <div className="flex items-center gap-1.5 min-w-0 flex-1">
                              <GripDotsIcon />
                              <span className="shrink-0 text-white/60">
                                {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
                              </span>
                              {isEduxGroup && <Sparkles size={13} className="text-amber-300 shrink-0" />}
                              <span className={`text-sm font-semibold truncate ${isEduxGroup ? 'text-amber-100' : 'text-white'}`}>
                                {groupName}
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="text-xs text-white/45 font-mono tabular-nums">
                                ({groupCompleted}/{groupItems.length})
                              </span>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setNewTaskGroup(groupName);
                                    setIsAddingTask(true);
                                  }}
                                  title={`Thêm nhánh con vào ${groupName}`}
                                  className="opacity-60 hover:opacity-100 text-white/50 hover:text-white p-0.5 transition"
                                >
                                  <Plus size={13} />
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteGroup(groupName, e)}
                                  title={`Xoá nhóm ${groupName}`}
                                  className="text-white/25 hover:text-white transition p-0.5"
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Danh sách nhiệm vụ con phân nhánh (Nested Tasks với L-Branch └) */}
                          {!isCollapsed && (
                            <div className="space-y-0.5 mt-0.5">
                              {groupItems.length === 0 ? (
                                <div
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setNewTaskGroup(groupName);
                                    setIsAddingTask(true);
                                  }}
                                  className="pl-5 py-1 text-xs text-white/35 italic hover:text-white/60 cursor-pointer flex items-center gap-1"
                                >
                                  <TreeBranchLIcon />
                                  <span>+ Thêm nhiệm vụ vào {groupName}...</span>
                                </div>
                              ) : (
                                groupItems.map((task) => renderTaskRow(task, true))
                              )}

                              {/* Inline input thêm nhiệm vụ con vào nhóm */}
                              {isAddingTask && newTaskGroup === groupName && (
                                <form onSubmit={handleCreateTask} className="pl-4 pr-1 py-1 flex items-center gap-1.5 animate-fade-in">
                                  <TreeBranchLIcon />
                                  <GripDotsIcon />
                                  <div
                                    style={{ width: '16px', height: '16px', minWidth: '16px', minHeight: '16px' }}
                                    className="rounded border border-dashed border-white/40 shrink-0"
                                  />
                                  <input
                                    type="text"
                                    autoFocus
                                    value={newTaskTitle}
                                    onChange={(e) => setNewTaskTitle(e.target.value)}
                                    placeholder={`Thêm vào ${groupName}... (Enter)`}
                                    className="flex-1 bg-black/40 border border-teal-400/60 rounded px-2 py-0.5 text-xs text-white placeholder-white/40 outline-none"
                                  />
                                  <button type="submit" className="text-xs text-teal-300 font-bold hover:text-white px-1">Lưu</button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setIsAddingTask(false);
                                      setNewTaskTitle('');
                                      setNewTaskGroup('');
                                    }}
                                    className="text-white/40 hover:text-white"
                                  >
                                    <X size={13} />
                                  </button>
                                </form>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </>
                );
              })()}
            </>
          )}

          {/* Form thêm nhiệm vụ độc lập ở cấp ngoài cùng */}
          {isAddingTask && !newTaskGroup && (
            <form onSubmit={handleCreateTask} className="mt-2 pt-1 flex items-center gap-1.5 px-1 animate-fade-in">
              <GripDotsIcon />
              <div
                style={{ width: '16px', height: '16px', minWidth: '16px', minHeight: '16px' }}
                className="rounded border border-dashed border-white/40 shrink-0"
              />
              <input
                type="text"
                autoFocus
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Tên nhiệm vụ mới... (Enter)"
                className="flex-1 bg-black/40 border border-teal-400/60 rounded px-2 py-1 text-xs text-white placeholder-white/40 outline-none"
              />
              <button
                type="submit"
                className="bg-teal-500 hover:bg-teal-400 text-[#181226] px-2 py-1 rounded text-xs font-bold transition"
              >
                Lưu
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAddingTask(false);
                  setNewTaskTitle('');
                }}
                className="text-white/50 hover:text-white p-1"
              >
                <X size={14} />
              </button>
            </form>
          )}

          {/* Form thêm nhóm cha mới */}
          {isAddingGroup && (
            <form onSubmit={handleCreateGroup} className="mt-2 pt-1 flex items-center gap-1.5 px-1 animate-fade-in">
              <input
                type="text"
                autoFocus
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="Tên nhóm mới (vd: Study Mode)..."
                className="flex-1 bg-black/40 border border-purple-400/60 rounded px-2 py-1 text-xs text-white placeholder-white/40 outline-none"
              />
              <button
                type="submit"
                className="bg-purple-500 hover:bg-purple-400 text-white px-2 py-1 rounded text-xs font-bold transition"
              >
                Tạo
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAddingGroup(false);
                  setNewGroupName('');
                }}
                className="text-white/50 hover:text-white p-1"
              >
                <X size={14} />
              </button>
            </form>
          )}
        </div>

        {/* Divider thanh ngang hai bên có dấu bằng ở giữa: ── = ── */}
        <div className="flex items-center gap-2 my-2.5 text-white/25">
          <div className="flex-1 h-[1px] bg-white/15" />
          <span className="text-[11px] font-mono select-none px-1 text-white/35 leading-none">
            =
          </span>
          <div className="flex-1 h-[1px] bg-white/15" />
        </div>

        {/* Bottom Actions: + New Task và + New Group */}
        <div className="flex items-center justify-between text-xs text-white/50 pt-0.5 px-0.5">
          <button
            type="button"
            onClick={() => {
              setNewTaskGroup('');
              setIsAddingTask(true);
              setIsAddingGroup(false);
            }}
            className="flex items-center gap-1.5 hover:text-white transition py-0.5 px-1 rounded hover:bg-white/5 select-none"
          >
            <Plus size={13} />
            <span>New Task</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsAddingGroup(true);
              setIsAddingTask(false);
            }}
            className="flex items-center gap-1.5 hover:text-white transition py-0.5 px-1 rounded hover:bg-white/5 select-none"
          >
            <Plus size={13} />
            <span>New Group</span>
          </button>
        </div>
      </div>

      {/* ── BẢNG PRESETS & GỢI Ý EDUX (Mở ra bên trái To-Do-List) ── */}
      {showPresets && (
        <FocusPresetsPanel
          suggestions={suggestions}
          loadingSuggestions={loadingSuggestions}
          todos={todos}
          hasActiveSession={hasActiveSession}
          customPresets={customPresets}
          onSavePreset={handleSaveAsPreset}
          onApplyPreset={handleApplyPreset}
          onDeletePreset={handleDeletePreset}
          onAddFromPlan={handleAddFromPlan}
          onBulkAddFromPlan={handleBulkAddFromPlan}
          onStartFromPlan={handleStartFromSuggestion}
          onAddResourceTodo={handleAddResourceTodo}
          onOpenFlashcardDeck={onOpenFlashcardDeck}
          onRefreshSuggestions={loadSuggestions}
          onClose={() => setShowPresets(false)}
        />
      )}
        </>
      )}
    </div>
  );
}

export default memo(FocusTodoListWidget);
