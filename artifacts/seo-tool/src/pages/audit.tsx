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
  Search, Loader2, Trash2, ChevronRight, Activity, AlertTriangle,
  CheckCircle2, ArrowLeft, Globe, Image, Link2, ShieldCheck, ShieldX,
  FileCode, Share2, Eye, Info,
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
        toast({ title: "Аудит завершён", description: `Страница проверена. Балл: ${data.score}/100` });
        setUrl("");
        setSelectedAuditId(data.id);
        queryClient.invalidateQueries({ queryKey: getListAuditsQueryKey() });
      },
      onError: () => {
        toast({ title: "Ошибка аудита", description: "Не удалось загрузить страницу. Проверьте URL.", variant: "destructive" });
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

  const showDetail = selectedAudit || auditLoading;

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Аудит страниц</h1>
        <p className="text-muted-foreground mt-1 text-sm">Введите адрес любой страницы вашего сайта для полного SEO-анализа.</p>
      </div>

      {/* URL Input */}
      <Card className="bg-card border-primary/30 shadow-sm">
        <CardContent className="pt-4 pb-4">
          <p className="text-xs text-muted-foreground mb-2.5 font-semibold uppercase tracking-wider">
            Адрес страницы для проверки
          </p>
          <form onSubmit={handleRunAudit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="например: mysite.ru или https://mysite.ru/about"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="pl-9 bg-secondary/50 border-border h-11 font-mono placeholder:font-sans placeholder:text-muted-foreground/60"
              />
            </div>
            <Button type="submit" size="lg" className="h-11 px-6 shrink-0" disabled={runAudit.isPending || !url}>
              {runAudit.isPending
                ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Проверка...</>
                : <><Activity className="h-4 w-4 mr-2" />Запустить аудит</>}
            </Button>
          </form>
          <p className="text-xs text-muted-foreground mt-2">
            Вводите с https:// или без — например, <span className="font-mono text-foreground/60">mysite.ru/page</span>
          </p>
        </CardContent>
      </Card>

      {/* Split view */}
      <div className="flex flex-col md:flex-row gap-4 md:gap-5">
        {/* History list */}
        <Card
          className={`md:w-1/3 flex flex-col overflow-hidden bg-card border-border ${showDetail ? "hidden md:flex" : "flex"}`}
          style={{ maxHeight: "60vh" }}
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
                  <div className="overflow-hidden">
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
                    className="h-8 w-8 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity shrink-0"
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

        {/* Detail view */}
        <Card
          className={`md:w-2/3 flex flex-col overflow-hidden bg-card border-border ${showDetail ? "flex" : "hidden md:flex"}`}
          style={{ minHeight: "300px" }}
        >
          {auditLoading ? (
            <div className="p-6 space-y-4">
              <Skeleton className="h-8 w-3/4" />
              <Skeleton className="h-20 w-full" />
              <div className="grid grid-cols-3 gap-3">{[1,2,3].map(i=><Skeleton key={i} className="h-20"/>)}</div>
              <Skeleton className="h-40 w-full" />
            </div>
          ) : !selectedAudit ? (
            <div className="flex-1 flex items-center justify-center text-muted-foreground flex-col gap-4 p-8">
              <Activity className="h-12 w-12 opacity-20" />
              <p className="text-center text-sm">Выберите проверку слева или запустите новый аудит</p>
            </div>
          ) : (
            <div className="overflow-y-auto flex-1">
              <AuditDetail audit={selectedAudit} onBack={() => setSelectedAuditId(null)} />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function AuditDetail({ audit, onBack }: { audit: any; onBack: () => void }) {
  const issues: string[] = JSON.parse(audit.issues || "[]");
  const recommendations: string[] = JSON.parse(audit.recommendations || "[]");

  const titleOk = audit.titleLength >= 30 && audit.titleLength <= 60;
  const descOk = audit.metaDescriptionLength >= 70 && audit.metaDescriptionLength <= 160;
  const h1Ok = audit.h1Count === 1;

  // Google SERP preview
  const previewTitle = audit.title
    ? (audit.title.length > 60 ? audit.title.slice(0, 57) + "..." : audit.title)
    : "Заголовок страницы не указан";
  const previewDesc = audit.metaDescription
    ? (audit.metaDescription.length > 160 ? audit.metaDescription.slice(0, 157) + "..." : audit.metaDescription)
    : "Мета-описание не указано — Google сгенерирует его автоматически из текста страницы.";
  const previewUrl = audit.url.replace(/^https?:\/\//, "").split("?")[0];

  return (
    <div className="p-4 md:p-6 space-y-6">
      {/* Mobile back */}
      <button className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground md:hidden" onClick={onBack}>
        <ArrowLeft className="h-4 w-4" /> Назад к списку
      </button>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-border pb-4 gap-3">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <ScoreBadge score={audit.score} size="lg" />
            <h2 className="text-base md:text-xl font-bold truncate max-w-[240px] md:max-w-sm" title={audit.url}>
              {audit.url.replace(/^https?:\/\//, "")}
            </h2>
          </div>
          <p className="text-xs text-muted-foreground font-mono">
            Проверено {format(new Date(audit.createdAt), "d MMMM yyyy, HH:mm", { locale: ru })}
          </p>
        </div>
        <div className="flex gap-4 text-sm">
          <div>
            <div className="text-xs text-muted-foreground">Загрузка</div>
            <div className="font-mono font-bold text-primary">{audit.loadTime ? `${audit.loadTime} мс` : "—"}</div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground">Слов</div>
            <div className="font-mono font-bold">{audit.wordCount}</div>
          </div>
        </div>
      </div>

      {/* Google Preview */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
          <Eye className="h-3.5 w-3.5" /> Превью в Google
        </h3>
        <div className="rounded-lg border border-border bg-background p-4">
          <div className="text-xs text-green-600 dark:text-green-400 font-mono mb-0.5 truncate">{previewUrl}</div>
          <div className={`text-base font-medium mb-1 ${!audit.title ? "text-muted-foreground italic" : "text-blue-500 dark:text-blue-400"}`}>
            {previewTitle}
          </div>
          <div className={`text-sm leading-snug ${!audit.metaDescription ? "text-muted-foreground italic" : "text-foreground/80"}`}>
            {previewDesc}
          </div>
        </div>
      </div>

      {/* Stats grid */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Ключевые метрики</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <StatBox label="Title" value={audit.titleLength ?? "—"} suffix="симв." target="50–60" ok={titleOk} missing={!audit.title} />
          <StatBox label="Description" value={audit.metaDescriptionLength ?? "—"} suffix="симв." target="150–160" ok={descOk} missing={!audit.metaDescription} />
          <StatBox label="Слов на странице" value={audit.wordCount} target=">300" ok={audit.wordCount >= 300} />
          <StatBox label="Тегов H1" value={audit.h1Count} target="1" ok={h1Ok} />
          <StatBox label="Тегов H2" value={audit.h2Count} target=">0" ok={audit.h2Count > 0} />
          <StatBox label="Картинок без alt" value={audit.imagesWithoutAlt} target="0" ok={audit.imagesWithoutAlt === 0} invertOk />
        </div>
      </div>

      {/* Actual title & description texts */}
      {(audit.title || audit.metaDescription) && (
        <div className="space-y-3">
          <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
            <Info className="h-3.5 w-3.5" /> Фактические тексты
          </h3>
          {audit.title && (
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground flex justify-between">
                <span>Title тег</span>
                <span className={titleOk ? "text-emerald-500" : "text-yellow-500"}>{audit.titleLength} символов</span>
              </div>
              <div className="p-3 bg-secondary/30 rounded border border-border text-sm font-medium break-words">
                {audit.title}
              </div>
            </div>
          )}
          {audit.metaDescription && (
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground flex justify-between">
                <span>Meta description</span>
                <span className={descOk ? "text-emerald-500" : "text-yellow-500"}>{audit.metaDescriptionLength} символов</span>
              </div>
              <div className="p-3 bg-secondary/30 rounded border border-border text-sm break-words leading-relaxed">
                {audit.metaDescription}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Issues */}
      {issues.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-sm font-semibold flex items-center gap-2 border-b border-border pb-2">
            <AlertTriangle className="h-4 w-4 text-destructive" />
            Найденные проблемы <span className="text-destructive ml-1 font-mono">{issues.length}</span>
          </h3>
          <ul className="space-y-2">
            {issues.map((issue, i) => (
              <li key={i} className="flex gap-3 bg-destructive/5 p-3 rounded border border-destructive/20 text-sm">
                <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
                <span>{issue}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Recommendations */}
      {recommendations.length > 0 && (
        <div className="space-y-2 pb-4">
          <h3 className="text-sm font-semibold flex items-center gap-2 border-b border-border pb-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            Рекомендации <span className="text-emerald-500 ml-1 font-mono">{recommendations.length}</span>
          </h3>
          <ul className="space-y-2">
            {recommendations.map((rec, i) => (
              <li key={i} className="flex gap-3 bg-secondary/30 p-3 rounded border border-border text-sm">
                <ChevronRight className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {issues.length === 0 && (
        <div className="flex items-center gap-3 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-emerald-500 text-sm font-medium">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          Серьёзных проблем не обнаружено — страница хорошо оптимизирована!
        </div>
      )}
    </div>
  );
}

function ScoreBadge({ score, size = "md" }: { score: number; size?: "md" | "lg" }) {
  let color = "bg-emerald-500/20 text-emerald-500 border-emerald-500/30";
  if (score < 50) color = "bg-destructive/20 text-destructive border-destructive/30";
  else if (score < 80) color = "bg-yellow-500/20 text-yellow-500 border-yellow-500/30";
  const sizeClasses = size === "lg" ? "text-xl px-3 py-1" : "text-xs px-2 py-0.5";
  return <Badge className={`font-mono border font-bold ${color} ${sizeClasses}`}>{score}</Badge>;
}

function StatBox({
  label, value, suffix = "", target, ok, missing = false, invertOk = false
}: {
  label: string; value: string | number; suffix?: string; target: string;
  ok?: boolean; missing?: boolean; invertOk?: boolean;
}) {
  const isOk = invertOk ? !ok : ok;
  let borderColor = "border-border bg-secondary/30";
  let valueColor = "text-foreground";

  if (missing) {
    borderColor = "border-destructive/30 bg-destructive/5";
    valueColor = "text-destructive";
  } else if (ok === false && !invertOk) {
    borderColor = "border-yellow-500/30 bg-yellow-500/5";
    valueColor = "text-yellow-500";
  } else if (ok === true && !invertOk) {
    borderColor = "border-emerald-500/20 bg-emerald-500/5";
    valueColor = "text-emerald-500";
  } else if (invertOk && ok === true) {
    borderColor = "border-destructive/30 bg-destructive/5";
    valueColor = "text-destructive";
  } else if (invertOk && ok === false) {
    borderColor = "border-emerald-500/20 bg-emerald-500/5";
    valueColor = "text-emerald-500";
  }

  return (
    <div className={`p-3 rounded-lg border ${borderColor}`}>
      <div className="text-xs text-muted-foreground mb-1 leading-tight">{label}</div>
      <div className={`text-xl font-bold font-mono ${valueColor}`}>
        {missing ? "—" : value}{suffix && !missing ? <span className="text-sm font-normal ml-1">{suffix}</span> : null}
      </div>
      <div className="text-[10px] text-muted-foreground mt-1 opacity-70">Норма: {target}</div>
    </div>
  );
}
