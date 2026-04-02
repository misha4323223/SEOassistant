import { useGetAuditSummary, useGetKeywordStats } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, TrendingUp, Search, AlertCircle, ArrowUpRight } from "lucide-react";
import { Link } from "wouter";

export default function Dashboard() {
  const { data: auditSummary, isLoading: auditsLoading } = useGetAuditSummary();
  const { data: keywordStats, isLoading: keywordsLoading } = useGetKeywordStats();

  return (
    <div className="space-y-6 md:space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Обзор</h1>
        <p className="text-muted-foreground mt-1 text-sm">SEO-показатели вашего сайта одним взглядом.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        <MetricCard
          title="Средний балл"
          value={auditSummary?.averageScore ? `${Math.round(auditSummary.averageScore)}/100` : "—"}
          description={auditSummary?.lastAuditScore ? `Последний: ${Math.round(auditSummary.lastAuditScore)}` : "Нет проверок"}
          icon={<Activity className="h-4 w-4 text-primary" />}
          loading={auditsLoading}
        />
        <MetricCard
          title="Ключевых слов"
          value={keywordStats?.totalKeywords?.toString() || "0"}
          description={`${keywordStats?.top10Count || 0} в топ-10`}
          icon={<Search className="h-4 w-4 text-primary" />}
          loading={keywordsLoading}
        />
        <MetricCard
          title="Средняя позиция"
          value={keywordStats?.averagePosition ? keywordStats.averagePosition.toFixed(1) : "—"}
          description={
            <span className="flex items-center gap-1 text-emerald-500">
              <ArrowUpRight className="h-3 w-3" /> {keywordStats?.improvingCount || 0} растёт
            </span>
          }
          icon={<TrendingUp className="h-4 w-4 text-primary" />}
          loading={keywordsLoading}
        />
        <MetricCard
          title="Критических ошибок"
          value={auditSummary?.topIssues?.length.toString() || "0"}
          description="Требует внимания"
          icon={<AlertCircle className="h-4 w-4 text-destructive" />}
          loading={auditsLoading}
          alert
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 md:gap-8">
        <Card className="bg-card border-border shadow-sm">
          <CardHeader>
            <CardTitle className="text-base md:text-lg">История баллов</CardTitle>
            <CardDescription>Динамика SEO-здоровья сайта</CardDescription>
          </CardHeader>
          <CardContent>
            {auditsLoading ? (
              <div className="h-[180px] md:h-[200px] flex items-end gap-2">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Skeleton key={i} className="w-full rounded-t-sm" style={{ height: `${40 + i * 10}%` }} />
                ))}
              </div>
            ) : auditSummary?.scoreHistory?.length ? (
              <div className="h-[180px] md:h-[200px] flex items-end gap-1.5">
                {auditSummary.scoreHistory.slice(-10).map((hist, i) => (
                  <div key={i} className="w-full relative group">
                    <div
                      className="bg-primary/20 border-t-2 border-primary rounded-t-sm w-full transition-all group-hover:bg-primary/40"
                      style={{ height: `${hist.score}%` }}
                    />
                    <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-popover text-popover-foreground text-xs p-1.5 rounded shadow-md whitespace-nowrap pointer-events-none z-10">
                      {hist.score} — {new Date(hist.date).toLocaleDateString("ru-RU")}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-[180px] md:h-[200px] flex items-center justify-center text-muted-foreground text-sm border border-dashed rounded-md">
                Нет данных аудита
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base md:text-lg">Частые проблемы</CardTitle>
              <CardDescription>Наиболее распространённые ошибки</CardDescription>
            </div>
            <Link href="/audit" className="text-xs text-primary hover:underline shrink-0">
              Запустить аудит
            </Link>
          </CardHeader>
          <CardContent>
            {auditsLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : auditSummary?.topIssues?.length ? (
              <div className="space-y-2">
                {auditSummary.topIssues.map((issue, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-secondary/50 rounded-md border border-border">
                    <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                    <span className="text-sm">{issue}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-[180px] md:h-[200px] flex items-center justify-center text-muted-foreground text-sm border border-dashed rounded-md">
                Проблем не найдено. Отлично!
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function MetricCard({ title, value, description, icon, loading, alert = false }: any) {
  return (
    <Card className={`border-border shadow-sm ${alert ? "border-destructive/50 bg-destructive/5" : "bg-card"}`}>
      <CardHeader className="flex flex-row items-center justify-between pb-2 pt-4 px-4">
        <CardTitle className="text-xs md:text-sm font-medium text-muted-foreground leading-tight">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent className="px-4 pb-4">
        {loading ? (
          <>
            <Skeleton className="h-7 w-16 mb-1" />
            <Skeleton className="h-3 w-24" />
          </>
        ) : (
          <>
            <div className={`text-xl md:text-2xl font-bold ${alert && value !== "0" ? "text-destructive" : ""}`}>{value}</div>
            <p className="text-xs text-muted-foreground mt-1">{description}</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
