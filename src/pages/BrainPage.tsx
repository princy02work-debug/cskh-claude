import { useState } from 'react';
import { ChevronDown, ChevronUp, Pencil, Plus, RotateCcw, Settings2, Trash2 } from 'lucide-react';
import type { Knowledge } from '../types';
import { useApp } from '../store';
import { CHATGPT_PROMPT, defaultCategories, defaultKnowledge } from '../data/defaults';
import { buildStyleProfile } from '../lib/style';
import { uid } from '../lib/utils';
import { ConfirmButton, CopyButton, Switch } from '../components/ui';

function Categories() {
  const { ws, update, toast } = useApp();
  const [name, setName] = useState('');
  const add = () => {
    if (!name.trim()) return;
    update((w) => ({ ...w, categories: [...w.categories, { id: uid(), name: name.trim() }] }));
    setName('');
  };
  return (
    <div className="space-y-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/50">
      {ws.categories.map((c) => (
        <div key={c.id} className="flex gap-2">
          <input className="input" aria-label="Tên phân loại" value={c.name} onChange={(e) => update((w) => ({ ...w, categories: w.categories.map((x) => (x.id === c.id ? { ...x, name: e.target.value } : x)) }))} />
          <ConfirmButton
            title="Xóa phân loại"
            className="btn-icon shrink-0"
            disabled={ws.categories.length <= 1}
            onConfirm={() =>
              update((w) => {
                const categories = w.categories.filter((x) => x.id !== c.id);
                return { ...w, categories, knowledge: w.knowledge.map((k) => (k.categoryId === c.id ? { ...k, categoryId: categories[0].id } : k)) };
              })
            }
          >
            <Trash2 size={15} />
          </ConfirmButton>
        </div>
      ))}
      <div className="flex gap-2">
        <input className="input" placeholder="Tên phân loại mới" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
        <button className="btn shrink-0" onClick={add}><Plus size={15} /> Thêm</button>
      </div>
      <ConfirmButton
        onConfirm={() => {
          update((w) => {
            const defaults = defaultCategories();
            const ids = new Set(defaults.map((d) => d.id));
            return { ...w, categories: defaults, knowledge: w.knowledge.map((k) => (ids.has(k.categoryId) ? k : { ...k, categoryId: 'other' })) };
          });
          toast('Đã khôi phục danh mục mặc định', 'success');
        }}
      >
        <RotateCcw size={15} /> Khôi phục danh mục
      </ConfirmButton>
    </div>
  );
}

function KnowledgeCard({ block }: { block: Knowledge }) {
  const { ws, update } = useApp();
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState<Knowledge | null>(null);
  const category = ws.categories.find((c) => c.id === block.categoryId)?.name ?? 'Khác';
  const patch = (p: Partial<Knowledge>) => update((w) => ({ ...w, knowledge: w.knowledge.map((k) => (k.id === block.id ? { ...k, ...p } : k)) }));

  return (
    <article className="card p-3">
      <div className="flex items-start gap-3">
        <div className="mt-0.5"><Switch label={`Bật hoặc tắt khối ${block.title}`} checked={block.enabled} onChange={(enabled) => patch({ enabled })} /></div>
        <button className="min-w-0 flex-1 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="block font-semibold">{block.title}</span>
          <span className="text-xs text-slate-500">{category}{!block.enabled && ' · Đang tắt'}</span>
        </button>
        <button className="btn btn-icon" title="Chỉnh sửa" aria-label="Chỉnh sửa" onClick={() => { setEdit(edit ? null : block); setOpen(true); }}><Pencil size={15} /></button>
        <ConfirmButton title="Xóa khối" className="btn-icon" onConfirm={() => update((w) => ({ ...w, knowledge: w.knowledge.filter((k) => k.id !== block.id) }))}><Trash2 size={15} /></ConfirmButton>
        <button className="btn btn-icon" aria-label={open ? 'Thu gọn' : 'Mở rộng'} onClick={() => setOpen(!open)}>{open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}</button>
      </div>
      {open && !edit && <p className="mt-3 whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">{block.content}</p>}
      {edit && (
        <div className="mt-3 space-y-2">
          <input className="input" aria-label="Tiêu đề" value={edit.title} onChange={(e) => setEdit({ ...edit, title: e.target.value })} />
          <select className="input" aria-label="Phân loại" value={edit.categoryId} onChange={(e) => setEdit({ ...edit, categoryId: e.target.value })}>
            {ws.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <textarea className="input min-h-[220px]" aria-label="Nội dung" value={edit.content} onChange={(e) => setEdit({ ...edit, content: e.target.value })} />
          <div className="flex gap-2">
            <button className="btn btn-primary" disabled={!edit.title.trim() || !edit.content.trim()} onClick={() => { patch({ title: edit.title, categoryId: edit.categoryId, content: edit.content }); setEdit(null); }}>Lưu thay đổi</button>
            <button className="btn" onClick={() => setEdit(null)}>Hủy</button>
          </div>
        </div>
      )}
    </article>
  );
}

export default function BrainPage() {
  const { ws, update, toast } = useApp();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [manage, setManage] = useState(false);
  const selected = ws.categories.some((c) => c.id === categoryId) ? categoryId : (ws.categories[0]?.id ?? '');
  const style = buildStyleProfile(ws.used);

  const add = () => {
    if (!content.trim()) return toast('Hãy dán nội dung trí tuệ.', 'error');
    update((w) => ({
      ...w,
      knowledge: [{ id: uid(), title: title.trim() || content.trim().split('\n')[0].slice(0, 60), categoryId: selected, content: content.trim(), enabled: true }, ...w.knowledge],
    }));
    setTitle('');
    setContent('');
    toast('Đã nạp trí tuệ, áp dụng ngay cho lần tạo tiếp theo', 'success');
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,9fr)_minmax(0,11fr)]">
      <div className="space-y-4">
        <section className="card p-4">
          <h2 className="font-semibold">Bước 1: Nhờ ChatGPT tổng hợp phong cách làm việc cũ</h2>
          <p className="muted mb-2">Sao chép đoạn dưới, gửi cho ChatGPT, rồi dán kết quả vào ô bên dưới.</p>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-sans text-sm dark:bg-slate-950">{CHATGPT_PROMPT}</pre>
          <div className="mt-2"><CopyButton text={CHATGPT_PROMPT} /></div>
        </section>

        <section className="card space-y-2 p-4">
          <h2 className="font-semibold">Dán trí tuệ vào dùng ngay</h2>
          <input className="input" placeholder="Tiêu đề (tùy chọn)" value={title} onChange={(e) => setTitle(e.target.value)} />
          <div className="flex gap-2">
            <select className="input" aria-label="Phân loại trí tuệ" value={selected} onChange={(e) => setCategoryId(e.target.value)}>
              {ws.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button className="btn shrink-0" aria-expanded={manage} onClick={() => setManage(!manage)}><Settings2 size={15} /> Sửa / Thêm phân loại</button>
          </div>
          {manage && <Categories />}
          <textarea className="input min-h-[140px]" placeholder="Dán nội dung kiến thức, quy trình hoặc phong cách viết" value={content} onChange={(e) => setContent(e.target.value)} />
          <p className="text-xs text-slate-500">Không dán thông tin cá nhân của khách: nội dung này được gửi tới nhà cung cấp AI.</p>
          <button className="btn btn-primary" onClick={add}><Plus size={15} /> Nạp trí tuệ</button>
        </section>

        <section className="card p-4">
          <h2 className="font-semibold">Hồ sơ phong cách cá nhân</h2>
          {style ? (
            <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-slate-500">Học từ</dt><dd>{style.samples} câu gần nhất</dd>
              <dt className="text-slate-500">Trung bình</dt><dd>{style.avgSentences} câu, {style.avgWords} từ</dd>
              <dt className="text-slate-500">Giọng hay dùng</dt><dd>{style.tone}</dd>
              <dt className="text-slate-500">Độ dài hay dùng</dt><dd>{style.length}</dd>
              <dt className="text-slate-500">Mở đầu</dt><dd>{style.openings.map((o) => `“${o}…”`).join(', ')}</dd>
              <dt className="text-slate-500">Dùng “Dear Valued Customer”</dt><dd>{style.dearRatio}%</dd>
            </dl>
          ) : (
            <p className="muted mt-1">Hồ sơ tự hình thành khi bạn bấm Copy, Đã dùng hoặc Lưu mẫu lúc trực chat.</p>
          )}
          {ws.used.length > 0 && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-medium">Danh sách chống lặp ({ws.used.length}/15)</summary>
              <ul className="mt-2 space-y-1.5">
                {ws.used.map((u) => <li key={u.text} className="rounded-lg bg-slate-50 p-2 dark:bg-slate-950">{u.text}</li>)}
              </ul>
              <ConfirmButton className="mt-2" onConfirm={() => update((w) => ({ ...w, used: [] }))}>Xóa dữ liệu đã học</ConfirmButton>
            </details>
          )}
        </section>
      </div>

      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Khối trí tuệ ({ws.knowledge.filter((k) => k.enabled).length}/{ws.knowledge.length} đang bật)</h2>
          <ConfirmButton
            onConfirm={() => {
              update((w) => {
                const defaults = defaultKnowledge();
                const missing = defaultCategories().filter((c) => !w.categories.some((x) => x.id === c.id) && defaults.some((d) => d.categoryId === c.id));
                return { ...w, categories: [...w.categories, ...missing], knowledge: [...defaults, ...w.knowledge.filter((k) => !defaults.some((d) => d.id === k.id))] };
              });
              toast('Đã khôi phục 4 khối nghiệp vụ mặc định', 'success');
            }}
          >
            <RotateCcw size={15} /> Khôi phục 4 khối gốc
          </ConfirmButton>
        </div>
        {ws.knowledge.map((k) => <KnowledgeCard key={k.id} block={k} />)}
        {!ws.knowledge.length && <p className="muted card p-6 text-center">Chưa có khối trí tuệ nào.</p>}
      </section>
    </div>
  );
}
