import React, { useState, useEffect, useRef } from 'react';
import { Bot, ChevronLeft, ChevronRight, MessageCircle, Send, X } from 'lucide-react';
import { askAiChat } from '../../services/aiChat.service';
import { useSchool } from '../../contexts/SchoolContext';

const suggestions = ['Giải thích OOP là gì?', 'Bài tập sắp đến hạn?', 'Thông báo mới có gì?'];

export default function AIChatBox() {


  const { currentSchool } = useSchool();

  const schoolName = currentSchool?.schoolName || 'EDUX';

  const aiName = `${schoolName} AI`;

  const [open, setOpen] = useState(false);
  const [dockExpanded, setDockExpanded] = useState(false);
  const [tabHovered, setTabHovered] = useState(false);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    { role: 'assistant', text: 'Chào bạn! Mình có thể giải thích kiến thức học tập và tra dữ liệu lớp, bài tập, thông báo, flashcard.' },
  ]);

  const currentSchoolIdRef = useRef(currentSchool?.schoolId);
  const abortControllerRef = useRef(null);

  // Reset cuộc hội thoại & hủy các request đang bay khi chuyển trường để ngăn rò rỉ và Race Condition

  useEffect(() => {
    currentSchoolIdRef.current = currentSchool?.schoolId;

    // Hủy request đang thực hiện khi chuyển trường.
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    setLoading(false);
    setMessage('');

    setMessages([
      {
        role: 'assistant',
        text: 'Chào bạn! Mình có thể giải thích kiến thức học tập và tra dữ liệu lớp, bài tập, thông báo, flashcard.',
      },
    ]);
  }, [currentSchool?.schoolId]);

  const send = async (value = message) => {
    const text = value.trim();
    if (!text || loading) return;

    const requestSchoolId = currentSchool?.schoolId;
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setMessage('');
    setMessages((items) => [...items, { role: 'user', text }]);
    setLoading(true);

    try {
      const result = await askAiChat(text, { signal: controller.signal });
      // Kiểm tra race condition: Chỉ cập nhật nếu người dùng vẫn đang ở đúng trường đã gửi request
      if (currentSchoolIdRef.current === requestSchoolId) {
        setMessages((items) => [
          ...items,
          { role: 'assistant', text: result.answer || 'Mình chưa tìm thấy thông tin phù hợp.', source: result.source, model: result.model },
        ]);
      }
    } catch (error) {
      // Bỏ qua lỗi do chủ động hủy request khi chuyển trường
      if (error?.name === 'CanceledError' || error?.name === 'AbortError' || error?.code === 'ERR_CANCELED') {
        return;
      }
      if (currentSchoolIdRef.current === requestSchoolId) {
        setMessages((items) => [
          ...items,
          { role: 'assistant', text: error.code === 'ECONNABORTED' ? 'AI xử lý quá lâu. Vui lòng thử lại với câu hỏi ngắn hơn.' : (error.response?.data?.message || 'Không thể kết nối trợ lý. Vui lòng thử lại.') },
        ]);
      }
    } finally {
      if (currentSchoolIdRef.current === requestSchoolId) {
        setLoading(false);
      }
    }
  };

  const isCollapsedDock = !open && !dockExpanded;

  return (
    <div
      style={{
        position: 'fixed',
        right: isCollapsedDock ? 0 : 24,
        bottom: isCollapsedDock ? 28 : 24,
        zIndex: 120,
        fontFamily: 'var(--font-sans)',
        transition: 'all 0.22s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {open && (
        <section aria-label={`${aiName} Assistant`} style={{ width: 360, maxWidth: 'calc(100vw - 32px)', height: 480, marginBottom: 12, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 18, boxShadow: '0 16px 44px rgba(30, 20, 10, .18)' }}>
          <header style={{ padding: '14px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', color: 'white', background: 'var(--color-primary)' }}>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                minWidth: 0,
              }}
            >
              <Bot size={19} style={{ flexShrink: 0 }} />

              <strong
                title={aiName}
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {aiName}
              </strong>
            </div>


            <button type="button" onClick={() => setOpen(false)} aria-label="Đóng" style={{ color: 'white', background: 'transparent', border: 0, cursor: 'pointer' }}><X size={18} /></button>
          </header>
          <div style={{ flex: 1, padding: 14, overflowY: 'auto', background: 'var(--color-primary-bg)' }}>
            {messages.map((item, index) => (
              <div key={`${item.role}-${index}`} style={{ display: 'flex', justifyContent: item.role === 'user' ? 'flex-end' : 'flex-start', marginBottom: 10 }}>
                <div style={{ maxWidth: '84%', padding: '9px 11px', borderRadius: 12, whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 1.45, color: item.role === 'user' ? 'white' : 'var(--color-ink)', background: item.role === 'user' ? 'var(--color-primary)' : 'var(--color-surface)', border: item.role === 'user' ? 0 : '1px solid var(--color-border)' }}>
                  {item.text}
                  {item.source && <div title={item.model || undefined} style={{ marginTop: 6, fontSize: 10, color: 'var(--color-ink-muted)' }}>{{ollama: 'Qwen AI · Local', gemini: 'Gemini AI · Cloud', context: 'Dữ liệu hệ thống', fallback: 'Chưa kết nối được AI'}[item.source] || item.source}</div>}
                </div>
              </div>
            ))}
            {loading && <div style={{ color: 'var(--color-ink-muted)', fontSize: 12 }}>Đang xử lý yêu cầu AI...</div>}
            {messages.length === 1 && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>{suggestions.map((item) => <button key={item} type="button" onClick={() => send(item)} style={{ padding: '6px 9px', borderRadius: 999, border: '1px solid var(--color-border)', background: 'var(--color-surface)', color: 'var(--color-primary-dark)', cursor: 'pointer', fontSize: 11 }}>{item}</button>)}</div>}
          </div>
          <form onSubmit={(event) => { event.preventDefault(); send(); }} style={{ display: 'flex', gap: 8, padding: 10, borderTop: '1px solid var(--color-border)', background: 'var(--color-surface)' }}>
            <input value={message} onChange={(event) => setMessage(event.target.value)} maxLength={500} placeholder={`Hỏi ${aiName}...`} aria-label="Câu hỏi" style={{ minWidth: 0, flex: 1, padding: '9px 10px', borderRadius: 10, border: '1px solid var(--color-border)', outline: 'none', background: 'var(--color-primary-bg)' }} />
            <button type="submit" disabled={loading || !message.trim()} aria-label="Gửi" style={{ width: 38, border: 0, borderRadius: 10, color: 'white', background: 'var(--color-primary)', cursor: loading ? 'wait' : 'pointer', opacity: loading || !message.trim() ? .55 : 1 }}><Send size={16} /></button>
          </form>
        </section>
      )}
      {isCollapsedDock ? (
        <button
          type="button"
          onClick={() => {
            setTabHovered(false);
            setDockExpanded(true);
          }}
          onMouseEnter={() => setTabHovered(true)}
          onMouseLeave={() => setTabHovered(false)}
          aria-label="Mở trợ lý AI"
          title="Mở trợ lý AI"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            padding: '10px 8px 10px 10px',
            border: 0,
            borderRadius: '999px 0 0 999px',
            color: 'white',
            background: 'var(--color-primary)',
            boxShadow: '-4px 6px 16px rgba(245, 105, 27, 0.28)',
            cursor: 'pointer',
            transform: tabHovered ? 'translateX(-2px)' : 'translateX(0)',
            transition: 'all 0.2s ease',
          }}
        >
          <ChevronLeft size={18} />
          <Bot size={16} />
        </button>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-label="Mở EDUX AI"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '12px 16px',
              border: 0,
              borderRadius: 999,
              color: 'white',
              background: 'var(--color-primary)',
              boxShadow: '0 8px 22px rgba(245, 105, 27, .32)',
              cursor: 'pointer',
              fontWeight: 700,
            }}
          >
            <MessageCircle size={19} /> AI hỗ trợ
          </button>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setDockExpanded(false);
            }}
            aria-label="Thu gọn nút AI"
            title="Thu gọn vào mép màn hình"
            style={{
              width: 34,
              height: 34,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 999,
              border: '1px solid var(--color-border)',
              background: 'var(--color-surface)',
              color: 'var(--color-ink)',
              boxShadow: '0 6px 16px rgba(30, 20, 10, 0.12)',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
