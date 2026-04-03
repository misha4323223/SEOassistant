import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Sparkles, Globe, Trash2, ChevronDown, ChevronUp,
  Code, CheckCircle, Clock, Eye, EyeOff, ArrowLeft
} from "lucide-react";

const API = import.meta.env.BASE_URL.replace(/\/$/, "").replace(/\/[^/]+$/, "");

interface SeoPage {
  id: number;
  pagePath: string;
  pageName: string;
  title: string | null;
  metaDescription: string | null;
  h1: string | null;
  ogTitle: string | null;
  ogDescription: string | null;
  canonical: string | null;
  jsonLd: string | null;
  status: string;
  updatedAt: string;
}

function charCount(val: string | null | undefined) {
  return val ? val.length : 0;
}

function CharBadge({ val, min, max }: { val: string | null | undefined; min: number; max: number }) {
  const n = charCount(val);
  if (!val) return <span className="text-xs text-muted-foreground">нет</span>;
  const ok = n >= min && n <= max;
  return (
    <span className={`text-xs font-mono ${ok ? "text-green-400" : "text-yellow-400"}`}>
      {n} симв.
    </span>
  );
}

export default function PagesManager() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);
  const [newPath, setNewPath] = useState("/");
  const [newName, setNewName] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editData, setEditData] = useState<Partial<SeoPage>>({});
  const [showCode, setShowCode] = useState(false);
  const [mobileView, setMobileView] = useState<"list" | "detail">("list");

  const { data: pages = [], isLoading } = useQuery<SeoPage[]>({
    queryKey: ["seo-pages"],
    queryFn: async () => {
      const r = await fetch(`${API}/api/pages`);
      return r.json();
    },
  });

  const addMutation = useMutation({
    mutationFn: async () => {
      const r = await fetch(`${API}/api/pages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pagePath: newPath, pageName: newName }),
      });
      return r.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["seo-pages"] });
      setShowAdd(false);
      setNewPath("/");
      setNewName("");
      toast({ title: "Страница добавлена" });
    },
  });

  const generateMutation = useMutation({
    mutationFn: async (id: number) => {
      const r = await fetch(`${API}/api/pages/${id}/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ siteDomain: "booomerangs.ru", siteDescription: "Официальный магазин мерча Booomerangs / BMGBRAND" }),
      });
      return r.json();
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["seo-pages"] });
      setEditData(data);
      setEditingId(data.id);
      toast({ title: "AI сгенерировал теги!", description: "Проверьте и опубликуйте" });
    },
    onError: () => toast({ title: "Ошибка генерации", variant: "destructive" }),
  });

  const saveMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<SeoPage> }) => {
      const r = await fetch(`${API}/api/pages/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      return r.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["seo-pages"] });
      setEditingId(null);
      toast({ title: "Сохранено" });
    },
  });

  const publishMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      const r = await fetch(`${API}/api/pages/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      return r.json();
    },
    onSuccess: (_, vars) => {
      qc.invalidateQueries({ queryKey: ["seo-pages"] });
      toast({ title: vars.status === "published" ? "Опубликовано — сайт получит новые теги" : "Снято с публикации" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await fetch(`${API}/api/pages/${id}`, { method: "DELETE" });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["seo-pages"] });
      if (expandedId !== null) { setExpandedId(null); setMobileView("list"); }
      toast({ title: "Страница удалена" });
    },
  });

  const startEdit = (page: SeoPage) => {
    setEditingId(page.id);
    setEditData({ ...page });
  };

  const selectedPage = pages.find(p => p.id === expandedId);

  const apiUrl = `${window.location.protocol}//${window.location.host}${API}/api/public/seo`;

  const integrationCode = `// Вставьте в серверный код вашего сайта (Node.js пример)
const res = await fetch('${apiUrl}?url=' + encodeURIComponent(req.path));
if (res.ok) {
  const seo = await res.json();
  // seo.title, seo.metaDescription, seo.h1, seo.canonical, seo.jsonLd
  // Вставляйте в <head> страницы:
  // <title>{seo.title}</title>
  // <meta name="description" content="{seo.metaDescription}" />
  // <link rel="canonical" href="{seo.canonical}" />
  // <script type="application/ld+json">{JSON.stringify(seo.jsonLd)}</script>
}`;

  const DetailPanel = ({ page }: { page: SeoPage }) => {
    const isEditing = editingId === page.id;
    const isGenerating = generateMutation.isPending && generateMutation.variables === page.id;

    return (
      <div className="flex flex-col h-full">
        <div className="flex items-center justify-between p-4 border-b border-border shrink-0">
          <div className="flex items-center gap-2">
            <button onClick={() => { setExpandedId(null); setMobileView("list"); }} className="md:hidden p-1 rounded hover:bg-secondary">
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <div className="font-semibold text-sm">{page.pageName}</div>
              <div className="text-xs text-muted-foreground font-mono">{page.pagePath}</div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={page.status === "published" ? "default" : "secondary"} className="text-xs">
              {page.status === "published" ? "Опубликовано" : "Черновик"}
            </Badge>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {isEditing ? (
            <>
              <div>
                <label className="text-xs text-muted-foreground uppercase tracking-wider">Title</label>
                <Input value={editData.title ?? ""} onChange={e => setEditData(d => ({ ...d, title: e.target.value }))} className="mt-1 bg-secondary border-border" placeholder="50-60 символов" />
                <CharBadge val={editData.title} min={50} max={60} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground uppercase tracking-wider">Meta Description</label>
                <Textarea value={editData.metaDescription ?? ""} onChange={e => setEditData(d => ({ ...d, metaDescription: e.target.value }))} className="mt-1 bg-secondary border-border resize-none" rows={3} placeholder="140-155 символов" />
                <CharBadge val={editData.metaDescription} min={140} max={155} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground uppercase tracking-wider">H1 заголовок</label>
                <Input value={editData.h1 ?? ""} onChange={e => setEditData(d => ({ ...d, h1: e.target.value }))} className="mt-1 bg-secondary border-border" placeholder="Главный заголовок страницы" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground uppercase tracking-wider">OG Title</label>
                <Input value={editData.ogTitle ?? ""} onChange={e => setEditData(d => ({ ...d, ogTitle: e.target.value }))} className="mt-1 bg-secondary border-border" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground uppercase tracking-wider">OG Description</label>
                <Textarea value={editData.ogDescription ?? ""} onChange={e => setEditData(d => ({ ...d, ogDescription: e.target.value }))} className="mt-1 bg-secondary border-border resize-none" rows={2} />
              </div>
              <div>
                <label className="text-xs text-muted-foreground uppercase tracking-wider">Canonical URL</label>
                <Input value={editData.canonical ?? ""} onChange={e => setEditData(d => ({ ...d, canonical: e.target.value }))} className="mt-1 bg-secondary border-border font-mono text-xs" />
              </div>
              <div>
                <label className="text-xs text-muted-foreground uppercase tracking-wider">JSON-LD (структурированные данные)</label>
                <Textarea value={editData.jsonLd ?? ""} onChange={e => setEditData(d => ({ ...d, jsonLd: e.target.value }))} className="mt-1 bg-secondary border-border resize-none font-mono text-xs" rows={6} placeholder='{"@context": "https://schema.org", ...}' />
              </div>
              <div className="flex gap-2 pt-2">
                <Button size="sm" onClick={() => saveMutation.mutate({ id: page.id, data: editData })} disabled={saveMutation.isPending}>Сохранить</Button>
                <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>Отмена</Button>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-3">
                {[
                  { label: "Title", value: page.title, min: 50, max: 60 },
                  { label: "Meta Description", value: page.metaDescription, min: 140, max: 155 },
                  { label: "H1", value: page.h1, min: 0, max: 999 },
                  { label: "OG Title", value: page.ogTitle, min: 0, max: 999 },
                  { label: "OG Description", value: page.ogDescription, min: 0, max: 999 },
                  { label: "Canonical", value: page.canonical, min: 0, max: 999 },
                ].map(({ label, value, min, max }) => (
                  <div key={label} className="bg-secondary/40 rounded-lg p-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs text-muted-foreground uppercase tracking-wider">{label}</span>
                      {min > 0 && <CharBadge val={value} min={min} max={max} />}
                    </div>
                    <p className={`text-sm ${value ? "text-foreground" : "text-muted-foreground italic"}`}>
                      {value || "не задано"}
                    </p>
                  </div>
                ))}
                {page.jsonLd && (
                  <div className="bg-secondary/40 rounded-lg p-3">
                    <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">JSON-LD</div>
                    <p className="text-xs font-mono text-green-400 line-clamp-3">{page.jsonLd}</p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {!isEditing && (
          <div className="p-4 border-t border-border flex flex-wrap gap-2 shrink-0">
            <Button size="sm" variant="outline" onClick={() => generateMutation.mutate(page.id)} disabled={isGenerating} className="gap-1">
              <Sparkles className="h-3 w-3" />
              {isGenerating ? "AI генерирует..." : "Сгенерировать AI"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => startEdit(page)} className="gap-1">
              Редактировать
            </Button>
            <Button
              size="sm"
              variant={page.status === "published" ? "secondary" : "default"}
              onClick={() => publishMutation.mutate({ id: page.id, status: page.status === "published" ? "draft" : "published" })}
              className="gap-1"
            >
              {page.status === "published" ? <><EyeOff className="h-3 w-3" />Снять</> : <><Eye className="h-3 w-3" />Опубликовать</>}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => deleteMutation.mutate(page.id)} className="gap-1 text-destructive hover:text-destructive">
              <Trash2 className="h-3 w-3" />
            </Button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="p-4 md:p-6 border-b border-border shrink-0">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Управление страницами</h1>
            <p className="text-muted-foreground text-sm mt-1">AI генерирует SEO-теги — разработчик подключает их через API</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button size="sm" variant="outline" onClick={() => setShowCode(!showCode)} className="gap-1">
              <Code className="h-4 w-4" />
              <span className="hidden sm:inline">Интеграция</span>
            </Button>
            <Button size="sm" onClick={() => setShowAdd(!showAdd)} className="gap-1">
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Добавить страницу</span>
            </Button>
          </div>
        </div>

        {showAdd && (
          <Card className="mt-4 bg-secondary/30 border-border">
            <CardContent className="p-4">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground mb-1 block">Путь страницы</label>
                  <Input value={newPath} onChange={e => setNewPath(e.target.value)} placeholder="/ или /catalog или /brand/gudtimes" className="bg-background border-border font-mono text-sm" />
                </div>
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground mb-1 block">Название (для вас)</label>
                  <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Главная, Каталог, Бренд Гудтаймс..." className="bg-background border-border" />
                </div>
                <div className="flex items-end gap-2">
                  <Button onClick={() => addMutation.mutate()} disabled={!newPath || !newName || addMutation.isPending}>Добавить</Button>
                  <Button variant="ghost" onClick={() => setShowAdd(false)}>Отмена</Button>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {showCode && (
          <Card className="mt-4 bg-secondary/30 border-border">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Globe className="h-4 w-4 text-primary" />
                Как подключить к сайту booomerangs.ru
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground">
                Разработчик добавляет один запрос на сервер. При загрузке каждой страницы сайт запрашивает актуальные SEO-теги из нашего API и вставляет их в <code className="bg-background px-1 rounded">&lt;head&gt;</code>.
              </p>
              <pre className="bg-background rounded-lg p-3 text-xs font-mono text-green-400 overflow-x-auto whitespace-pre-wrap break-all">
                {integrationCode}
              </pre>
              <div className="flex items-start gap-2 p-3 bg-primary/10 rounded-lg">
                <CheckCircle className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <p className="text-xs text-foreground">
                  Публикуйте теги здесь → разработчик подключает API → роботы видят правильный title, H1, canonical и JSON-LD на каждой странице.
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      <div className="flex flex-1 overflow-hidden">
        <div className={`${expandedId && mobileView === "detail" ? "hidden md:flex" : "flex"} w-full md:w-80 lg:w-96 flex-col border-r border-border overflow-y-auto`}>
          {isLoading ? (
            <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">Загрузка...</div>
          ) : pages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-48 gap-3 text-center p-6">
              <Globe className="h-10 w-10 text-muted-foreground/40" />
              <p className="text-muted-foreground text-sm">Добавьте первую страницу и AI сгенерирует для неё оптимальные SEO-теги</p>
              <Button size="sm" onClick={() => setShowAdd(true)} className="gap-1"><Plus className="h-4 w-4" />Добавить страницу</Button>
            </div>
          ) : (
            pages.map(page => (
              <button
                key={page.id}
                onClick={() => { setExpandedId(page.id); setMobileView("detail"); setEditingId(null); }}
                className={`w-full text-left p-4 border-b border-border hover:bg-secondary/50 transition-colors ${expandedId === page.id ? "bg-secondary/50 border-l-2 border-l-primary" : ""}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-medium text-sm truncate">{page.pageName}</div>
                    <div className="text-xs text-muted-foreground font-mono truncate">{page.pagePath}</div>
                  </div>
                  <div className="shrink-0 flex items-center gap-2">
                    {page.status === "published"
                      ? <CheckCircle className="h-4 w-4 text-green-400" />
                      : <Clock className="h-4 w-4 text-muted-foreground" />
                    }
                  </div>
                </div>
                {page.title && (
                  <p className="text-xs text-muted-foreground mt-1 truncate">{page.title}</p>
                )}
              </button>
            ))
          )}
        </div>

        <div className={`${expandedId && mobileView === "detail" ? "flex" : "hidden md:flex"} flex-1 flex-col overflow-hidden`}>
          {selectedPage ? (
            <DetailPanel page={selectedPage} />
          ) : (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-center p-6">
              <Globe className="h-12 w-12 text-muted-foreground/20" />
              <p className="text-muted-foreground text-sm">Выберите страницу слева для редактирования</p>
              <p className="text-xs text-muted-foreground">или добавьте новую</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
