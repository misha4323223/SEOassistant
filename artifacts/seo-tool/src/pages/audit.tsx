import React, { useState } from "react";
import { useListAudits, useRunAudit, useGetAudit, useDeleteAudit, getListAuditsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Search, Loader2, Trash2, ChevronRight, Activity, AlertTriangle, CheckCircle2 } from "lucide-react";
import { format } from "date-fns";

export default function PageAudit() {
  const [url, setUrl] = useState("");
  const [selectedAuditId, setSelectedAuditId] = useState<number | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: audits, isLoading: auditsLoading } = useListAudits();
  const runAudit = useRunAudit();
  const deleteAudit = useDeleteAudit();
  
  const { data: selectedAudit, isLoading: auditLoading } = useGetAudit(selectedAuditId!, {
    query: {
      enabled: !!selectedAuditId,
    }
  });

  const handleRunAudit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;

    // Basic URL validation
    let targetUrl = url;
    if (!targetUrl.startsWith('http')) {
      targetUrl = `https://${targetUrl}`;
    }

    runAudit.mutate({ data: { url: targetUrl } }, {
      onSuccess: (data) => {
        toast({ title: "Audit complete", description: `Scanned ${targetUrl} successfully.` });
        setUrl("");
        setSelectedAuditId(data.id);
        queryClient.invalidateQueries({ queryKey: getListAuditsQueryKey() });
      },
      onError: () => {
        toast({ title: "Audit failed", description: "Could not complete the audit. Check the URL.", variant: "destructive" });
      }
    });
  };

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteAudit.mutate({ id }, {
      onSuccess: () => {
        if (selectedAuditId === id) setSelectedAuditId(null);
        queryClient.invalidateQueries({ queryKey: getListAuditsQueryKey() });
        toast({ title: "Audit deleted" });
      }
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 h-[calc(100vh-8rem)] flex flex-col">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Page Audit</h1>
        <p className="text-muted-foreground mt-1">Scan any URL for SEO issues and technical performance.</p>
      </div>

      <Card className="bg-card shrink-0">
        <CardContent className="pt-6">
          <form onSubmit={handleRunAudit} className="flex gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input 
                placeholder="Enter URL to audit (e.g. example.com/page)" 
                value={url}
                onChange={e => setUrl(e.target.value)}
                className="pl-9 bg-secondary/50 border-border h-12 text-lg font-mono placeholder:font-sans"
              />
            </div>
            <Button 
              type="submit" 
              size="lg" 
              className="h-12 px-8" 
              disabled={runAudit.isPending || !url}
            >
              {runAudit.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Activity className="h-4 w-4 mr-2" />}
              {runAudit.isPending ? "Scanning..." : "Run Audit"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="flex gap-6 flex-1 min-h-0">
        {/* Sidebar List */}
        <Card className="w-1/3 flex flex-col overflow-hidden bg-card border-border">
          <CardHeader className="py-4 border-b border-border shrink-0 bg-secondary/20">
            <CardTitle className="text-sm">Audit History</CardTitle>
          </CardHeader>
          <div className="overflow-y-auto flex-1 p-2 space-y-1">
            {auditsLoading ? (
              Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-16 w-full mb-2" />)
            ) : audits?.length === 0 ? (
              <div className="text-center p-8 text-muted-foreground text-sm">No audits yet</div>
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
                      <span className="font-mono text-xs text-muted-foreground truncate">{audit.url.replace(/^https?:\/\//, '')}</span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1 ml-10">
                      {format(new Date(audit.createdAt), "MMM d, h:mm a")}
                    </div>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-8 w-8 opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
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
        <Card className="w-2/3 flex flex-col overflow-hidden bg-card border-border relative">
          {auditLoading ? (
            <div className="p-8 space-y-6">
              <Skeleton className="h-8 w-3/4" />
              <div className="grid grid-cols-3 gap-4"><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>
              <Skeleton className="h-[200px] w-full" />
            </div>
          ) : !selectedAudit ? (
            <div className="flex-1 flex items-center justify-center text-muted-foreground flex-col gap-4">
              <Activity className="h-12 w-12 opacity-20" />
              <p>Select an audit to view details</p>
            </div>
          ) : (
            <div className="overflow-y-auto flex-1 p-6 space-y-8">
              <div className="flex items-start justify-between border-b border-border pb-6">
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <ScoreBadge score={selectedAudit.score} size="lg" />
                    <h2 className="text-2xl font-bold truncate max-w-[400px]" title={selectedAudit.url}>
                      {selectedAudit.url.replace(/^https?:\/\//, '')}
                    </h2>
                  </div>
                  <p className="text-sm text-muted-foreground font-mono">
                    Scanned on {format(new Date(selectedAudit.createdAt), "MMM d, yyyy 'at' h:mm a")}
                  </p>
                </div>
                <div className="text-right space-y-1">
                  <div className="text-sm font-medium">Load Time</div>
                  <div className="font-mono text-lg text-primary">{selectedAudit.loadTime ? `${selectedAudit.loadTime}ms` : 'N/A'}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatBox label="Title Length" value={selectedAudit.titleLength || 0} target="50-60" />
                <StatBox label="Meta Length" value={selectedAudit.metaDescriptionLength || 0} target="150-160" />
                <StatBox label="Word Count" value={selectedAudit.wordCount} target=">300" />
                <StatBox label="Missing Alts" value={selectedAudit.imagesWithoutAlt} target="0" error={selectedAudit.imagesWithoutAlt > 0} />
                <StatBox label="H1 Tags" value={selectedAudit.h1Count} target="1" error={selectedAudit.h1Count !== 1} />
                <StatBox label="H2 Tags" value={selectedAudit.h2Count} target=">0" />
              </div>

              <div className="space-y-4">
                <h3 className="text-lg font-semibold flex items-center gap-2 border-b border-border pb-2">
                  <AlertTriangle className="h-5 w-5 text-destructive" /> Issues Found
                </h3>
                <ul className="space-y-3">
                  {JSON.parse(selectedAudit.issues || '[]').map((issue: string, i: number) => (
                    <li key={i} className="flex gap-3 bg-destructive/5 p-3 rounded border border-destructive/20 text-sm">
                      <AlertTriangle className="h-4 w-4 text-destructive shrink-0 mt-0.5" />
                      <span>{issue}</span>
                    </li>
                  ))}
                  {JSON.parse(selectedAudit.issues || '[]').length === 0 && (
                    <li className="text-muted-foreground text-sm italic">No major issues found.</li>
                  )}
                </ul>
              </div>

              <div className="space-y-4 pb-8">
                <h3 className="text-lg font-semibold flex items-center gap-2 border-b border-border pb-2">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" /> Recommendations
                </h3>
                <ul className="space-y-3">
                  {JSON.parse(selectedAudit.recommendations || '[]').map((rec: string, i: number) => (
                    <li key={i} className="flex gap-3 bg-secondary/30 p-3 rounded border border-border text-sm">
                      <ChevronRight className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                      <span>{rec}</span>
                    </li>
                  ))}
                  {JSON.parse(selectedAudit.recommendations || '[]').length === 0 && (
                    <li className="text-muted-foreground text-sm italic">No specific recommendations.</li>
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

function ScoreBadge({ score, size = "md" }: { score: number, size?: "md" | "lg" }) {
  let color = "bg-emerald-500/20 text-emerald-500 border-emerald-500/30";
  if (score < 50) color = "bg-destructive/20 text-destructive border-destructive/30";
  else if (score < 80) color = "bg-yellow-500/20 text-yellow-500 border-yellow-500/30";

  const sizeClasses = size === "lg" ? "text-xl px-3 py-1" : "text-xs px-2 py-0.5";

  return (
    <Badge className={`font-mono border font-bold ${color} ${sizeClasses}`}>
      {score}
    </Badge>
  );
}

function StatBox({ label, value, target, error }: { label: string, value: string | number, target: string, error?: boolean }) {
  return (
    <div className={`p-4 rounded-lg border ${error ? 'bg-destructive/5 border-destructive/30' : 'bg-secondary/30 border-border'}`}>
      <div className="text-xs text-muted-foreground mb-1">{label}</div>
      <div className={`text-2xl font-bold font-mono ${error ? 'text-destructive' : 'text-foreground'}`}>{value}</div>
      <div className="text-[10px] text-muted-foreground mt-1 opacity-70">Target: {target}</div>
    </div>
  );
}
