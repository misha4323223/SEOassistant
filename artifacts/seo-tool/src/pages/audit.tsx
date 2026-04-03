import React, { useState } from "react";
import { useListAudits, useRunAudit, useGetAudit, useDeleteAudit, getListAuditsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import {
  Search, Loader2, Trash2, Activity, AlertTriangle,
  CheckCircle2, ArrowLeft, Eye, Sparkles, ChevronDown, ChevronUp, Info,
} from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";

export default function PageAudit() {
  const [url, setUrl] = useState("");
  const [selectedAuditId, setSelectedAuditId] = useState<number | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: audits, isLoading: auditsLoading } = useListAudits();
  const runAudit = useRunAudit();
  const deleteAudit = useDeleteAudit();

  const { data: selectedAudit, isLoading: auditLoading } = useGetAudit(selectedAuditId!, {
    query: { enabled: !!selectedAuditId },
  });

  const handleRunAudit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;
    let targetUrl = url.trim();
    if (!targetUrl.startsWith("http")) targetUrl = `https://${targetUrl}`;
    runAudit.mutate({ data: { url: targetUrl } }, {
      onSuccess: (data) => {
        toast({ title: "Аудит завершён", description: `Балл: ${data.score}/100 — AI-анализ готов` });
        setUrl("");
        setSelectedAuditId(data.id);
        queryClient.invalidateQueries({ queryKey: getListAuditsQueryKey() });
      },
      onError: () => {
        toast({ title: "Ошибка", description: "Не удалось загрузить страницу. Проверьте URL.", variant: "destructive" });
      },
    });
  };

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteAudit.mutate({ id }, {
      onSuccess: () => {
        if (selectedAuditId === id) setSelectedAuditId(null);
        queryClient.invalidateQueries({ queryKey: getListAuditsQueryKey() });
        toast({ title: "Аудит удалён" });
      },
    });
  };

  const showDetail = selectedAudit || auditLoading || runAudit.isPending;

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Аудит страниц</h1>
        <p className="text-muted-foreground mt-1 text-sm">
          Полный SEO-анализ с AI-рекомендациями для продвижения в Яндексе и Google.
        </p>
      </div>

      {/* URL Input */}
      <Card className="bg-card border-primary/30">
        <CardContent className="pt-4 pb-4">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2.5">
            Адрес страницы для проверки
          </p>
          <form onSubmit={handleRunAudit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="например: mysite.ru или https://mysite.ru/about"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="pl-9 bg-secondary/50 h-11 font-mono placeholder:font-sans placeholder:text-muted-foreground/60"
              />
            </div>
            <Button type="submit" size="lg" className="h-11 px-6 shrink-0" disabled={runAudit.isPending || !url}>
              {runAudit.isPending
                ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Анализирую...</>
                : <><Activity className="h-4 w-4 mr-2" />Запустить аудит</>}
            </Button>
          </form>
          <p className="text-xs text-muted-foreground mt-2">
            Можно вводить без https:// — например,{" "}
            <span className="font-mono text-foreground/60">mysite.ru/page</span>.
            Анализ занимает ~30 сек — не закрывайте страницу, GPT формирует подробные рекомендации.
          </p>
        </CardContent>
      </Card>

      {/* Split view */}
      <div className="flex flex-col md:flex-row gap-4">
        {/* History */}
        <Card
          className={`md:w-80 flex-shrink-0 flex flex-col overflow-hidden bg-card border-border ${showDetail ? "hidden md:flex" : "flex"}`}
          style={{ maxHeight: "65vh" }}
        >
          <CardHeader className="py-3 px-4 border-b border-border shrink-0 bg-secondary/20">
            <CardTitle className="text-sm">История проверок</CardTitle>
          </CardHeader>
          <div className="overflow-y-auto flex-1 p-2 space-y-1">
            {auditsLoading ? (
              Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)
            ) : audits?.length === 0 ? (
              <div className="text-center p-8 text-muted-foreground text-sm">Проверок ещё нет</div>
            ) : (
              audits?.map((audit) => (
                <div
                  key={audit.id}
                  onClick={() => setSelectedAuditId(audit.id)}
                  className={`p-3 rounded-md cursor-pointer border transition-colors flex items-center justify-between group ${
                    selectedAuditId === audit.id
                      ? "bg-primary/10 border-primary/50"
                      : "bg-card border-transparent hover:bg-secondary/50"
                  }`}
                >
                  <div className="overflow-hidden min-w-0">
                    <div className="flex items-center gap-2">
                      <ScoreBadge score={audit.score} />
                      <span className="font-mono text-xs text-muted-foreground truncate">
                        {audit.url.replace(/^https?:\/\//, "")}
                      </span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1 ml-10">
                      {format(new Date(audit.createdAt), "d MMM, HH:mm", { locale: ru })}
                    </div>
                  </div>
                  <Button
                    variant="ghost" size="icon"
                    className="h-8 w-8 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity shrink-0 ml-2"
                    onClick={(e) => handleDelete(audit.id, e)}
                    disabled={deleteAudit.isPending}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Detail */}
        <div className={`flex-1 min-w-0 ${showDetail ? "block" : "hidden md:block"}`}>
          {auditLoading || runAudit.isPending ? (
            <AuditSkeleton scanning={runAudit.isPending} />
          ) : !selectedAudit ? (
            <Card className="bg-card border-border" style={{ minHeight: "300px" }}>
              <div className="flex-1 flex items-center justify-center text-muted-foreground flex-col gap-4 p-12">
                <Activity className="h-12 w-12 opacity-20" />
                <p className="text-center text-sm">Выберите проверку слева или запустите новый аудит</p>
              </div>
            </Card>
          ) : (
            <AuditDetail audit={selectedAudit} onBack={() => setSelectedAuditId(null)} />
          )}
        </div>
      </div>
    </div>
  );
}

function AuditSkeleton({ scanning }: { scanning: boolean }) {
  return (
    <Card className="bg-card border-border p-6 space-y-5">
      {scanning && (
        <div className="flex items-center gap-3 p-4 rounded-lg bg-primary/10 border border-primary/30 text-primary text-sm font-medium">
          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          Загружаю страницу и анализирую SEO... GPT формирует рекомендации (~15 сек)
        </div>
      )}
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-24 w-full" />
      <div className="grid grid-cols-3 gap-3">{[1,2,3,4,5,6].map(i=><Skeleton key={i} className="h-20"/>)}</div>
      <Skeleton className="h-32 w-full" />
      <Skeleton className="h-32 w-full" />
    </Card>
  );
}

function AuditDetail({ audit, onBack }: { audit: any; onBack: () => void }) {
  const issues: string[] = JSON.parse(audit.issues || "[]");
  const recommendations: string[] = JSON.parse(audit.recommendations || "[]");

  // Split priority plan from other recommendations
  const priorityRec = recommendations.find(r => r.startsWith("🎯"));
  const otherRecs = recommendations.filter(r => !r.startsWith("🎯"));

  const titleOk = !!(audit.titleLength && audit.titleLength >= 30 && audit.titleLength <= 60);
  const descOk = !!(audit.metaDescriptionLength && audit.metaDescriptionLength >= 70 && audit.metaDescriptionLength <= 160);

  const previewTitle = audit.title
    ? (audit.title.length > 60 ? audit.title.slice(0, 57) + "..." : audit.title)
    : "Заголовок страницы не указан";
  const previewDesc = audit.metaDescription
    ? (audit.metaDescription.length > 160 ? audit.metaDescription.slice(0, 157) + "..." : audit.metaDescription)
    : "Мета-описание не указано — Google и Яндекс сгенерируют его автоматически.";
  const previewUrl = audit.url.replace(/^https?:\/\//, "").split("?")[0];

  return (
    <div className="space-y-5">
      {/* Mobile back */}
      <button className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground md:hidden" onClick={onBack}>
        <ArrowLeft className="h-4 w-4" /> Назад к списку
      </button>

      {/* Score header */}
      <Card className="bg-card border-border p-4 md:p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <ScoreBadge score={audit.score} size="lg" />
              <span className="font-bold text-base md:text-xl truncate max-w-xs" title={audit.url}>
                {audit.url.replace(/^https?:\/\//, "")}
              </span>
            </div>
            <p className="text-xs text-muted-foreground font-mono">
              {format(new Date(audit.createdAt), "d MMMM yyyy, HH:mm", { locale: ru })}
            </p>
          </div>
          <div className="flex gap-5 text-sm shrink-0">
            <Metric label="Загрузка" value={audit.loadTime ? `${audit.loadTime} мс` : "—"} />
            <Metric label="Слов" value={audit.wordCount} />
            <Metric label="Проблем" value={issues.length} alert={issues.length > 0} />
          </div>
        </div>
      </Card>

      {/* Priority plan from AI */}
      {priorityRec && (
        <Card className="bg-primary/5 border-primary/30 p-4 md:p-5">
          <div className="flex gap-3">
            <Sparkles className="h-5 w-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-primary uppercase tracking-wider mb-2">
                Приоритетный план от AI
              </p>
              <p className="text-sm leading-relaxed">{priorityRec.replace(/^🎯\s*ПРИОРИТЕТНЫЙ ПЛАН:\s*/i, "")}</p>
            </div>
          </div>
        </Card>
      )}

      {/* Google/Yandex preview */}
      <Card className="bg-card border-border p-4 md:p-5">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2 mb-3">
          <Eye className="h-3.5 w-3.5" /> Превью в поисковой выдаче
        </p>
        <div className="rounded-lg border border-border bg-background p-4">
          <div className="text-xs text-green-600 dark:text-green-400 font-mono mb-0.5 truncate">{previewUrl}</div>
          <div className={`text-[15px] font-medium mb-1 leading-snug ${!audit.title ? "text-muted-foreground italic" : "text-blue-400 dark:text-blue-400"}`}>
            {previewTitle}
          </div>
          <div className={`text-sm leading-relaxed ${!audit.metaDescription ? "text-muted-foreground italic" : "text-foreground/75"}`}>
            {previewDesc}
          </div>
        </div>
        {(!audit.title || !audit.metaDescription) && (
          <p className="text-xs text-yellow-500 mt-2 flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 shrink-0" />
            Отсутствующие теги снижают CTR (кликабельность) в поиске
          </p>
        )}
      </Card>

      {/* Metrics */}
      <Card className="bg-card border-border p-4 md:p-5">
        <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Ключевые метрики</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <StatBox label="Title" value={audit.titleLength ?? "—"} suffix="симв." target="50–60"
            ok={audit.title ? titleOk : undefined} missing={!audit.title} />
          <StatBox label="Description" value={audit.metaDescriptionLength ?? "—"} suffix="симв." target="150–160"
            ok={audit.metaDescription ? descOk : undefined} missing={!audit.metaDescription} />
          <StatBox label="Слов на странице" value={audit.wordCount} target=">300" ok={audit.wordCount >= 300} />
          <StatBox label="Тегов H1" value={audit.h1Count} target="1" ok={audit.h1Count === 1} />
          <StatBox label="Тегов H2" value={audit.h2Count} target=">0" ok={audit.h2Count > 0} />
          <StatBox label="Картинок без alt" value={audit.imagesWithoutAlt} target="0"
            ok={audit.imagesWithoutAlt === 0} invertOk />
        </div>
      </Card>

      {/* Actual texts */}
      {(audit.title || audit.metaDescription) && (
        <Card className="bg-card border-border p-4 md:p-5">
          <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2 mb-3">
            <Info className="h-3.5 w-3.5" /> Фактические тексты тегов
          </p>
          <div className="space-y-3">
            {audit.title && (
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-muted-foreground font-medium">Title</span>
                  <span className={titleOk ? "text-emerald-500" : "text-yellow-500"}>{audit.titleLength} символов</span>
                </div>
                <div className="p-3 bg-secondary/40 rounded border border-border text-sm font-medium break-words">
                  {audit.title}
                </div>
              </div>
            )}
            {audit.metaDescription && (
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-muted-foreground font-medium">Meta description</span>
                  <span className={descOk ? "text-emerald-500" : "text-yellow-500"}>{audit.metaDescriptionLength} символов</span>
                </div>
                <div className="p-3 bg-secondary/40 rounded border border-border text-sm break-words leading-relaxed">
                  {audit.metaDescription}
                </div>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Issues */}
      {issues.length > 0 && (
        <Card className="bg-card border-border p-4 md:p-5">
          <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            Найденные проблемы
            <Badge variant="outline" className="text-destructive border-destructive/40 font-mono text-xs ml-1">
              {issues.length}
            </Badge>
          </h3>
          <div className="space-y-3">
            {issues.map((issue, i) => (
              <ExpandableItem key={i} index={i + 1} text={issue} type="issue" />
            ))}
          </div>
        </Card>
      )}

      {/* Recommendations */}
      {otherRecs.length > 0 && (
        <Card className="bg-card border-border p-4 md:p-5">
          <h3 className="text-sm font-semibold flex items-center gap-2 mb-3">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            Как исправить и улучшить
            <Badge variant="outline" className="text-emerald-500 border-emerald-500/40 font-mono text-xs ml-1">
              {otherRecs.length}
            </Badge>
          </h3>
          <div className="space-y-3">
            {otherRecs.map((rec, i) => (
              <ExpandableItem key={i} index={i + 1} text={rec} type="rec" />
            ))}
          </div>
        </Card>
      )}

      {issues.length === 0 && (
        <Card className="bg-emerald-500/10 border-emerald-500/30 p-4">
          <div className="flex items-center gap-3 text-emerald-500 text-sm font-medium">
            <CheckCircle2 className="h-5 w-5 shrink-0" />
            Серьёзных проблем не обнаружено — страница хорошо оптимизирована!
          </div>
        </Card>
      )}
    </div>
  );
}

function ExpandableItem({ index, text, type }: { index: number; text: string; type: "issue" | "rec" }) {
  const [expanded, setExpanded] = useState(true);
  const isLong = text.length > 200;
  const preview = isLong && !expanded ? text.slice(0, 200) + "…" : text;

  const borderClass = type === "issue"
    ? "border-destructive/20 bg-destructive/5"
    : "border-border bg-secondary/30";
  const numClass = type === "issue"
    ? "bg-destructive/20 text-destructive"
    : "bg-primary/20 text-primary";

  return (
    <div className={`rounded-lg border p-3 ${borderClass}`}>
      <div className="flex gap-3">
        <span className={`shrink-0 h-5 w-5 rounded-full text-[10px] font-bold flex items-center justify-center mt-0.5 ${numClass}`}>
          {index}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-sm leading-relaxed break-words">{preview}</p>
          {isLong && (
            <button
              onClick={() => setExpanded(!expanded)}
              className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground mt-1.5 transition-colors"
            >
              {expanded
                ? <><ChevronUp className="h-3 w-3" />Свернуть</>
                : <><ChevronDown className="h-3 w-3" />Читать полностью</>}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ScoreBadge({ score, size = "md" }: { score: number; size?: "md" | "lg" }) {
  let color = "bg-emerald-500/20 text-emerald-500 border-emerald-500/30";
  if (score < 50) color = "bg-destructive/20 text-destructive border-destructive/30";
  else if (score < 80) color = "bg-yellow-500/20 text-yellow-500 border-yellow-500/30";
  const sz = size === "lg" ? "text-xl px-3 py-1" : "text-xs px-2 py-0.5";
  return <Badge className={`font-mono border font-bold ${color} ${sz}`}>{score}</Badge>;
}

function Metric({ label, value, alert }: { label: string; value: any; alert?: boolean }) {
  return (
    <div className="text-center">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className={`font-mono font-bold text-base ${alert ? "text-destructive" : "text-foreground"}`}>{value}</div>
    </div>
  );
}

function StatBox({ label, value, suffix = "", target, ok, missing = false, invertOk = false }: {
  label: string; value: any; suffix?: string; target: string;
  ok?: boolean; missing?: boolean; invertOk?: boolean;
}) {
  let border = "border-border bg-secondary/30";
  let val = "text-foreground";
  if (missing) { border = "border-destructive/30 bg-destructive/5"; val = "text-destructive"; }
  else if (!invertOk && ok === true) { border = "border-emerald-500/20 bg-emerald-500/5"; val = "text-emerald-500"; }
  else if (!invertOk && ok === false) { border = "border-yellow-500/30 bg-yellow-500/5"; val = "text-yellow-500"; }
  else if (invertOk && value > 0) { border = "border-destructive/30 bg-destructive/5"; val = "text-destructive"; }
  else if (invertOk && value === 0) { border = "border-emerald-500/20 bg-emerald-500/5"; val = "text-emerald-500"; }

  return (
    <div className={`p-3 rounded-lg border ${border}`}>
      <div className="text-xs text-muted-foreground mb-1 leading-tight">{label}</div>
      <div className={`text-xl font-bold font-mono ${val}`}>
        {missing ? "—" : value}
        {!missing && suffix ? <span className="text-sm font-normal ml-1 opacity-70">{suffix}</span> : null}
      </div>
      <div className="text-[10px] text-muted-foreground mt-1 opacity-60">Норма: {target}</div>
    </div>
  );
}
