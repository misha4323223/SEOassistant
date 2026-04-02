import React, { useState } from "react";
import { useListAudits, useRunAudit, useGetAudit, useDeleteAudit, getListAuditsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Search, Loader2, Trash2, ChevronRight, Activity, AlertTriangle, CheckCircle2, ArrowLeft } from "lucide-react";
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
    if (!targetUrl.startsWith("http")) {
      targetUrl = `https://${targetUrl}`;
    }
    runAudit.mutate({ data: { url: targetUrl } }, {
      onSuccess: (data) => {
        toast({ title: "Аудит завершён", description: `Страница ${targetUrl} успешно проверена.` });
        setUrl("");
        setSelectedAuditId(data.id);
        queryClient.invalidateQueries({ queryKey: getListAuditsQueryKey() });
      },
      onError: () => {
        toast({ title: "Ошибка аудита", description: "Не удалось выполнить проверку. Убедитесь, что URL доступен.", variant: "destructive" });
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

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Аудит страниц</h1>
        <p className="text-muted-foreground mt-1 text-sm">Введите адрес любой страницы вашего сайта для SEO-анализа.</p>
      </div>

      {/* URL Input Card */}
      <Card className="bg-card border-primary/30 shadow-sm">
        <CardContent className="pt-5 pb-5">
          <p className="text-xs text-muted-foreground mb-3 font-medium uppercase tracking-wider">Адрес страницы для проверки</p>
          <form onSubmit={handleRunAudit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                placeholder="например: mysite.ru или https://mysite.ru/about"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="pl-9 bg-secondary/50 border-border h-11 font-mono placeholder:font-sans placeholder:text-muted-foreground/60"
                data-testid="input-audit-url"
              />
            </div>
            <Button
              type="submit"
              size="lg"
              className="h-11 px-6 shrink-0"
              disabled={runAudit.isPending || !url}
              data-testid="button-run-audit"
            >
              {runAudit.isPending ? (
                <><Loader2 className="h-4 w-4 animate-spin mr-2" />Проверка...</>
              ) : (
                <><Activity className="h-4 w-4 mr-2" />Запустить аудит</>
              )}
            </Button>
          </form>
          <p className="text-xs text-muted-foreground mt-2">
            Можно вводить адрес как с https://, так и без него — например, <span className="font-mono text-foreground/70">mysite.ru/page</span>
          </p>
        </CardContent>
      </Card>

      {/* Split view: list + detail */}
      <div className="flex flex-col md:flex-row gap-4 md:gap-5">
        {/* List (hidden on mobile when audit is selected) */}
        <Card className={`md:w-1/3 flex flex-col overflow-hidden bg-card border-border ${selectedAudit || auditLoading ? "hidden md:flex" : "flex"}`} style={{ maxHeight: "60vh" }}>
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
                  data-testid={`audit-item-${audit.id}`}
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
                    variant="ghost"
                    size="icon"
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

        {/* Detail View */}
        <Card className={`md:w-2/3 flex flex-col overflow-hidden bg-card border-border ${selectedAudit || auditLoading ? "flex" : "hidden md:flex"}`} style={{ minHeight: "300px" }}>
          {auditLoading ? (
            <div className="p-6 space-y-4">
              <Skeleton className="h-8 w-3/4" />
              <div className="grid grid-cols-2 gap-3">
                {[1,2,3,4].map(i => <Skeleton key={i} className="h-20 w-full" />)}
              </div>
              <Skeleton className="h-40 w-full" />
            </div>
          ) : !selectedAudit ? (
            <div className="flex-1 flex items-center justify-center text-muted-foreground flex-col gap-4 p-8">
              <Activity className="h-12 w-12 opacity-20" />
              <p className="text-center">Выберите проверку из списка слева или запустите новый аудит</p>
            </div>
          ) : (
            <div className="overflow-y-auto flex-1 p-4 md:p-6 space-y-6">
              {/* Mobile back button */}
              <button
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground md:hidden"
                onClick={() => setSelectedAuditId(null)}
              >
                <ArrowLeft className="h-4 w-4" /> Назад к списку
              </button>

              <div className="flex flex-col sm:flex-row sm:items-start justify-between border-b border-border pb-5 gap-3">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <ScoreBadge score={selectedAudit.score} size="lg" />
                    <h2 className="text-lg md:text-2xl font-bold truncate max-w-[240px] md:max-w-[400px]" title={selectedAudit.url}>
                      {selectedAudit.url.replace(/^https?:\/\//, "")}
                    </h2>
                  </div>
                  <p className="text-sm text-muted-foreground font-mono">
                    Проверено {format(new Date(selectedAudit.createdAt), "d MMMM yyyy, HH:mm", { locale: ru })}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <div className="text-sm font-medium text-muted-foreground">Время загрузки</div>
                  <div className="font-mono text-lg text-primary">{selectedAudit.loadTime ? `${selectedAudit.loadTime} мс` : "Н/Д"}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <StatBox label="Длина title" value={selectedAudit.titleLength || 0} target="50–60" error={!selectedAudit.titleLength || selectedAudit.titleLength < 30 || selectedAudit.titleLength > 60} />
                <StatBox label="Длина description" value={selectedAudit.metaDescriptionLength || 0} target="150–160" error={!selectedAudit.metaDescriptionLength || selectedAudit.metaDescriptionLength < 70 || selectedAudit.metaDescriptionLength > 160} />
                <StatBox label="Кол-во слов" value={selectedAudit.wordCount} target=">300" error={selectedAudit.wordCount < 300} />
                <StatBox label="Без alt у картинок" value={selectedAudit.imagesWithoutAlt} target="0" error={selectedAudit.imagesWithoutAlt > 0} />
                <StatBox label="Тегов H1" value={selectedAudit.h1Count} target="1" error={selectedAudit.h1Count !== 1} />
                <StatBox label="Тегов H2" value={selectedAudit.h2Count} target=">0" />
              </div>

              <div className="space-y-3">
                <h3 className="text-base font-semibold flex items-center gap-2 border-b border-border pb-2">
                  <AlertTriangle className="h-4 w-4 text-destructive" /> Найденные проблемы
                </h3>
                <ul className="space-y-2">
                  {JSON.parse(selectedAudit.issues || "[]").map((issue: string, i: number) => (
                    <li key={i} className="flex gap-3 bg-destructive/5 p-3 rounded border border-destructive/20 text-sm">
                      <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
                      <span>{issue}</span>
                    </li>
                  ))}
                  {JSON.parse(selectedAudit.issues || "[]").length === 0 && (
                    <li className="text-muted-foreground text-sm italic">Серьёзных проблем не обнаружено.</li>
                  )}
                </ul>
              </div>

              <div className="space-y-3 pb-4">
                <h3 className="text-base font-semibold flex items-center gap-2 border-b border-border pb-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Рекомендации
                </h3>
                <ul className="space-y-2">
                  {JSON.parse(selectedAudit.recommendations || "[]").map((rec: string, i: number) => (
                    <li key={i} className="flex gap-3 bg-secondary/30 p-3 rounded border border-border text-sm">
                      <ChevronRight className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                      <span>{rec}</span>
                    </li>
                  ))}
                  {JSON.parse(selectedAudit.recommendations || "[]").length === 0 && (
                    <li className="text-muted-foreground text-sm italic">Конкретных рекомендаций нет.</li>
                  )}
                </ul>
              </div>
            </div>
          )}
        </Card>
      </div>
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

function StatBox({ label, value, target, error }: { label: string; value: string | number; target: string; error?: boolean }) {
  return (
    <div className={`p-3 rounded-lg border ${error ? "bg-destructive/5 border-destructive/30" : "bg-secondary/30 border-border"}`}>
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      <div className={`text-2xl font-bold font-mono ${error ? "text-destructive" : "text-foreground"}`}>{value}</div>
      <div className="text-[10px] text-muted-foreground mt-1 opacity-70">Норма: {target}</div>
    </div>
  );
}
