import React, { useEffect } from "react";
import { useGetAuditSummary, useGetKeywordStats } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity, TrendingUp, Search, AlertCircle, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { Link } from "wouter";
import { Badge } from "@/components/ui/badge";

export default function Dashboard() {
  const { data: auditSummary, isLoading: auditsLoading } = useGetAuditSummary();
  const { data: keywordStats, isLoading: keywordsLoading } = useGetKeywordStats();

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Overview</h1>
        <p className="text-muted-foreground mt-1">Your site's SEO performance at a glance.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Average Health Score"
          value={auditSummary?.averageScore ? `${Math.round(auditSummary.averageScore)}/100` : "-"}
          description={auditSummary?.lastAuditScore ? `Last scan: ${Math.round(auditSummary.lastAuditScore)}` : "No scans yet"}
          icon={<Activity className="h-4 w-4 text-primary" />}
          loading={auditsLoading}
        />
        <MetricCard
          title="Tracked Keywords"
          value={keywordStats?.totalKeywords?.toString() || "0"}
          description={`${keywordStats?.top10Count || 0} in Top 10`}
          icon={<Search className="h-4 w-4 text-primary" />}
          loading={keywordsLoading}
        />
        <MetricCard
          title="Avg. Position"
          value={keywordStats?.averagePosition ? keywordStats.averagePosition.toFixed(1) : "-"}
          description={
            <span className="flex items-center gap-1 text-emerald-500">
              <ArrowUpRight className="h-3 w-3" /> {keywordStats?.improvingCount || 0} improving
            </span>
          }
          icon={<TrendingUp className="h-4 w-4 text-primary" />}
          loading={keywordsLoading}
        />
        <MetricCard
          title="Critical Issues"
          value={auditSummary?.topIssues?.length.toString() || "0"}
          description="Needs immediate attention"
          icon={<AlertCircle className="h-4 w-4 text-destructive" />}
          loading={auditsLoading}
          alert
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card className="bg-card border-border shadow-sm">
          <CardHeader>
            <CardTitle>Recent Score History</CardTitle>
            <CardDescription>Overall health progression</CardDescription>
          </CardHeader>
          <CardContent>
            {auditsLoading ? (
              <div className="h-[200px] flex items-end gap-2">
                {[1, 2, 3, 4, 5].map(i => (
                  <Skeleton key={i} className="w-full h-full rounded-t-sm" style={{ height: `${Math.random() * 100 + 20}%` }} />
                ))}
              </div>
            ) : auditSummary?.scoreHistory?.length ? (
              <div className="h-[200px] flex items-end gap-2">
                {auditSummary.scoreHistory.slice(-10).map((hist, i) => (
                  <div key={i} className="w-full relative group">
                    <div 
                      className="bg-primary/20 border-t-2 border-primary rounded-t-sm w-full transition-all group-hover:bg-primary/40" 
                      style={{ height: `${hist.score}%` }}
                    />
                    <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-popover text-popover-foreground text-xs p-1 rounded shadow-md whitespace-nowrap pointer-events-none z-10">
                      {hist.score} - {new Date(hist.date).toLocaleDateString()}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm border border-dashed rounded-md">
                No audit data available
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-card border-border shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Top Issues</CardTitle>
              <CardDescription>Most frequent problems found</CardDescription>
            </div>
            <Link href="/audit" className="text-xs text-primary hover:underline">
              Run Audit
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
              <div className="space-y-3">
                {auditSummary.topIssues.map((issue, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-secondary/50 rounded-md border border-border">
                    <AlertCircle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                    <span className="text-sm">{issue}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm border border-dashed rounded-md">
                No issues found. Looking good!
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
    <Card className={`border-border shadow-sm ${alert ? 'border-destructive/50 bg-destructive/5' : 'bg-card'}`}>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        {icon}
      </CardHeader>
      <CardContent>
        {loading ? (
          <>
            <Skeleton className="h-8 w-20 mb-1" />
            <Skeleton className="h-4 w-32" />
          </>
        ) : (
          <>
            <div className={`text-2xl font-bold ${alert && value !== "0" ? 'text-destructive' : ''}`}>{value}</div>
            <p className="text-xs text-muted-foreground mt-1">{description}</p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
