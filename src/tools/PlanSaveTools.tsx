import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  CheckCircle2,
  Circle,
  Cloud,
  FilePlus2,
  FolderHeart,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { uploadUserFileToStorage } from '../services/storageService';
import type { LibraryItem, PlannerTask } from '../types';

/* ---------------- 13. DAILY PLANNER ---------------- */
const PRIORITY_STYLE: Record<PlannerTask['priority'], string> = {
  high: 'bg-rose-500/20 text-rose-200 border-rose-400/35',
  medium: 'bg-amber-400/20 text-amber-200 border-amber-300/35',
  low: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/35',
};

export const PlannerTool: React.FC = () => {
  const { tasks, addTask, updateTask, deleteTask, routeContext, clearRouteContext, user, isSupabaseConfigured } = useApp();
  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState(new Date().toISOString().slice(0, 10));
  const [priority, setPriority] = useState<PlannerTask['priority']>('medium');
  const [category, setCategory] = useState('Personal');
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [filter, setFilter] = useState<'all' | 'active' | 'done'>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  useEffect(() => {
    if (routeContext?.toolId === 'planner' && routeContext.initialText) {
      setTitle(routeContext.initialText);
      clearRouteContext();
    }
  }, [routeContext, clearRouteContext]);

  const completedCount = tasks.filter((t) => t.completed).length;
  const pct = tasks.length ? Math.round((completedCount / tasks.length) * 100) : 0;

  const filtered = useMemo(() => {
    return tasks
      .filter((t) => (filter === 'all' ? true : filter === 'done' ? t.completed : !t.completed))
      .sort((a, b) => Number(a.completed) - Number(b.completed) || a.dueDate.localeCompare(b.dueDate));
  }, [tasks, filter]);

  // Next 14 days calendar grid
  const calendarDays = useMemo(() => {
    const days: string[] = [];
    const base = new Date();
    for (let i = 0; i < 14; i++) {
      const d = new Date(base);
      d.setDate(base.getDate() + i);
      days.push(d.toISOString().slice(0, 10));
    }
    return days;
  }, []);

  return (
    <div className="space-y-5">
      {/* Progress & Sync header */}
      <div className="rounded-2xl bg-purple-500/12 border border-purple-300/30 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-[200px] space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-purple-100">
              {completedCount}/{tasks.length} tasks completed ({pct}%)
            </span>
            <span className="inline-flex items-center gap-1.5 text-purple-200/80">
              <Cloud className="w-3.5 h-3.5" />
              {isSupabaseConfigured && user ? 'Synced with Supabase' : 'Local storage'}
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-purple-400 to-cyan-300 transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="flex rounded-xl bg-white/10 p-1 gap-1">
          <button
            type="button"
            onClick={() => setView('list')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              view === 'list' ? 'bg-purple-400 text-[#1b0b34]' : 'text-white/75'
            }`}
          >
            <List className="w-3.5 h-3.5" /> List
          </button>
          <button
            type="button"
            onClick={() => setView('calendar')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              view === 'calendar' ? 'bg-purple-400 text-[#1b0b34]' : 'text-white/75'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" /> 2-Week View
          </button>
        </div>
      </div>

      {/* Create task form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          addTask({ title: title.trim(), dueDate, priority, category, completed: false });
          setTitle('');
        }}
        className="grid grid-cols-1 sm:grid-cols-6 gap-2.5"
      >
        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a task or deadline..."
          className="sm:col-span-2 rounded-xl bg-white/8 border border-white/15 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-purple-300/60"
        />
        <input
          type="date"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
          className="rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white"
        />
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value as PlannerTask['priority'])}
          className="rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white"
        >
          <option value="high" className="bg-slate-900">High</option>
          <option value="medium" className="bg-slate-900">Medium</option>
          <option value="low" className="bg-slate-900">Low</option>
        </select>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl bg-white/8 border border-white/15 px-3 py-2 text-sm text-white"
        >
          {['Personal', 'Bills', 'Home', 'Health', 'Work', 'Learning'].map((c) => (
            <option key={c} value={c} className="bg-slate-900">{c}</option>
          ))}
        </select>
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-purple-400 to-indigo-400 text-[#1b0b34] font-bold text-sm py-2.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add
        </button>
      </form>

      {view === 'list' ? (
        <div className="space-y-3">
          <div className="flex gap-2">
            {(['all', 'active', 'done'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize cursor-pointer ${
                  filter === f ? 'bg-white/20 text-white' : 'bg-white/6 text-white/65'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          <div className="space-y-2.5">
            {filtered.map((task) => (
              <div
                key={task.id}
                className={`rounded-2xl p-3.5 border flex items-center justify-between gap-3 transition ${
                  task.completed
                    ? 'bg-white/4 border-white/8 opacity-70'
                    : 'bg-white/7 border-white/14'
                }`}
              >
                {editingId === task.id ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (editingTitle.trim()) {
                        updateTask(task.id, { title: editingTitle.trim() });
                      }
                      setEditingId(null);
                    }}
                    className="flex items-center gap-2 flex-1 min-w-0"
                  >
                    <input
                      type="text"
                      value={editingTitle}
                      onChange={(e) => setEditingTitle(e.target.value)}
                      autoFocus
                      className="flex-1 min-w-0 rounded-lg bg-white/12 border border-purple-300/50 px-2.5 py-1 text-sm text-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Save task title"
                      className="p-1.5 rounded-lg bg-emerald-400/25 text-emerald-200 hover:bg-emerald-400/40 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      aria-label="Cancel edit"
                      className="p-1.5 rounded-lg bg-white/10 text-white/70 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => updateTask(task.id, { completed: !task.completed })}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    {task.completed ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0" />
                    ) : (
                      <Circle className="w-5 h-5 text-purple-300 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold truncate ${task.completed ? 'line-through text-white/60' : 'text-white'}`}>
                        {task.title}
                      </p>
                      <p className="text-xs text-white/55">
                        Due {task.dueDate} · {task.category}
                      </p>
                    </div>
                  </button>
                )}
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${PRIORITY_STYLE[task.priority]}`}>
                    {task.priority}
                  </span>
                  {editingId !== task.id && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(task.id);
                        setEditingTitle(task.title);
                      }}
                      aria-label="Edit task"
                      className="p-1.5 text-white/45 hover:text-purple-200 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteTask(task.id)}
                    aria-label="Delete task"
                    className="p-1.5 text-white/45 hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            {filtered.length === 0 && (
              <p className="text-center text-sm text-white/50 py-6">No tasks match this filter.</p>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {calendarDays.map((day) => {
            const dayTasks = tasks.filter((t) => t.dueDate === day);
            const label = new Date(`${day}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' });
            return (
              <div key={day} className="rounded-xl bg-white/6 border border-white/12 p-2.5 min-h-[100px] space-y-1.5">
                <p className="text-[11px] font-bold text-purple-200">{label}</p>
                {dayTasks.map((dt) => (
                  <button
                    key={dt.id}
                    type="button"
                    onClick={() => updateTask(dt.id, { completed: !dt.completed })}
                    className={`w-full text-left rounded-lg px-2 py-1 text-[11px] truncate cursor-pointer ${
                      dt.completed ? 'bg-emerald-500/20 text-emerald-100 line-through' : 'bg-purple-500/25 text-white'
                    }`}
                  >
                    {dt.title}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* ---------------- 14. MY LIBRARY (Personal Vault) ---------------- */
const LIB_TYPES: Array<{ id: 'all' | LibraryItem['contentType']; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'document', label: 'Documents' },
  { id: 'recipe', label: 'Recipes' },
  { id: 'travel', label: 'Travel' },
  { id: 'scam-check', label: 'Scam Checks' },
  { id: 'learning', label: 'Learning' },
  { id: 'note', label: 'Notes' },
];

export const LibraryTool: React.FC = () => {
  const { library, addLibraryItem, deleteLibraryItem, user, isSupabaseConfigured, routeContext, clearRouteContext } = useApp();
  const [search, setSearch] = useState('');

  // Pre-fill vault search from voice command "Search for ..."
  useEffect(() => {
    if (routeContext?.toolId === 'library' && routeContext.initialText) {
      setSearch(routeContext.initialText);
      clearRouteContext();
    }
  }, [routeContext, clearRouteContext]);
  const [typeFilter, setTypeFilter] = useState<'all' | LibraryItem['contentType']>('all');
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [selectedItem, setSelectedItem] = useState<LibraryItem | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return library.filter((item) => {
      if (typeFilter !== 'all' && item.contentType !== typeFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.tags.some((tg) => tg.toLowerCase().includes(q))
      );
    });
  }, [library, search, typeFilter]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setUploadMsg('File exceeds 10 MB limit.');
      return;
    }

    let storagePath: string | undefined;
    if (isSupabaseConfigured && user) {
      const res = await uploadUserFileToStorage(user.id, file);
      if (res.error) {
        setUploadMsg(`Cloud upload failed: ${res.error}`);
        return;
      }
      storagePath = res.path;
      setUploadMsg(`Uploaded "${file.name}" to your private Supabase vault.`);
    } else {
      setUploadMsg(`Saved "${file.name}" metadata locally. Sign in with Supabase to store files in the cloud.`);
    }

    addLibraryItem({
      contentType: 'document',
      title: file.name,
      summary: `${Math.round(file.size / 1024)} KB · ${file.type || 'file'}`,
      tags: ['uploaded', storagePath ? 'cloud' : 'local'],
      fileName: file.name,
      fileSize: file.size,
      storagePath,
    });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-white/45 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved documents, recipes, trips, notes..."
            className="w-full rounded-xl bg-white/8 border border-white/15 pl-9 pr-3 py-2.5 text-sm text-white focus:outline-none focus:border-purple-300/60"
          />
        </div>
        <label className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 bg-gradient-to-r from-purple-400 to-indigo-400 text-[#1b0b34] font-bold text-xs cursor-pointer">
          <Upload className="w-4 h-4" />
          <span>Upload File</span>
          <input type="file" onChange={handleUpload} className="hidden" />
        </label>
      </div>

      {uploadMsg && (
        <p className="rounded-xl bg-purple-500/15 border border-purple-300/35 px-3.5 py-2 text-xs text-purple-100">
          {uploadMsg}
        </p>
      )}

      <div className="flex flex-wrap gap-1.5">
        {LIB_TYPES.map((lt) => (
          <button
            key={lt.id}
            type="button"
            onClick={() => setTypeFilter(lt.id)}
            className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer transition ${
              typeFilter === lt.id ? 'bg-purple-400 text-[#1b0b34]' : 'bg-white/8 text-white/70 hover:text-white'
            }`}
          >
            {lt.label}
          </button>
        ))}
      </div>

      {/* Quick Save Note */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!noteTitle.trim()) return;
          addLibraryItem({
            contentType: 'note',
            title: noteTitle.trim(),
            summary: (noteBody.trim() || noteTitle.trim()).slice(0, 140),
            body: noteBody.trim(),
            tags: ['note'],
          });
          setNoteTitle('');
          setNoteBody('');
        }}
        className="rounded-2xl bg-white/5 border border-white/12 p-3.5 grid grid-cols-1 sm:grid-cols-5 gap-2.5"
      >
        <input
          type="text"
          value={noteTitle}
          onChange={(e) => setNoteTitle(e.target.value)}
          placeholder="Quick note title"
          className="sm:col-span-2 rounded-xl bg-white/8 border border-white/12 px-3 py-2 text-sm text-white"
        />
        <input
          type="text"
          value={noteBody}
          onChange={(e) => setNoteBody(e.target.value)}
          placeholder="Details or link..."
          className="sm:col-span-2 rounded-xl bg-white/8 border border-white/12 px-3 py-2 text-sm text-white"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs py-2 cursor-pointer"
        >
          <FilePlus2 className="w-4 h-4" /> Save Note
        </button>
      </form>

      {/* Vault Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filtered.map((item) => (
          <div key={item.id} className="rounded-2xl bg-white/6 border border-white/12 p-4 flex flex-col justify-between gap-3">
            <button
              type="button"
              onClick={() => setSelectedItem(selectedItem?.id === item.id ? null : item)}
              className="text-left space-y-1.5 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-purple-500/25 border border-purple-300/30 px-2 py-0.5 text-[10px] font-bold uppercase text-purple-100">
                  {item.contentType}
                </span>
                <span className="text-[11px] text-white/45">
                  {new Date(item.createdAt).toLocaleDateString()}
                </span>
              </div>
              <h4 className="font-bold text-white text-sm">{item.title}</h4>
              <p className="text-xs text-white/70 line-clamp-2">{item.summary}</p>
              {selectedItem?.id === item.id && item.body && (
                <div className="mt-2 pt-2 border-t border-white/10 text-xs text-white/85 whitespace-pre-wrap">
                  {item.body}
                </div>
              )}
            </button>
            <div className="flex items-center justify-between">
              <div className="flex flex-wrap gap-1">
                {item.tags.slice(0, 3).map((tg) => (
                  <span key={tg} className="text-[10px] text-purple-200/75 bg-white/6 px-2 py-0.5 rounded-full">
                    #{tg}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => deleteLibraryItem(item.id)}
                aria-label="Delete saved item"
                className="p-1 text-white/40 hover:text-rose-300 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="md:col-span-2 rounded-2xl bg-white/4 border border-white/10 p-8 text-center text-white/50 text-sm">
            <FolderHeart className="w-8 h-8 mx-auto mb-2 text-purple-300/60" />
            No saved items match your search.
          </div>
        )}
      </div>
    </div>
  );
};
