import React, { useState } from "react";
import { useListKeywords, useCreateKeyword, useUpdateKeyword, useDeleteKeyword, useGetKeywordStats, getListKeywordsQueryKey, getGetKeywordStatsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, TrendingUp, TrendingDown, Minus, RefreshCw } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";

export default function Keywords() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newKeyword, setNewKeyword] = useState("");
  const [newTargetUrl, setNewTargetUrl] = useState("");

  const { data: keywords, isLoading: keywordsLoading } = useListKeywords();
  const { data: stats, isLoading: statsLoading } = useGetKeywordStats();
  
  const createKeyword = useCreateKeyword();
  const updateKeyword = useUpdateKeyword();
  const deleteKeyword = useDeleteKeyword();

  const handleAddKeyword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyword) return;

    createKeyword.mutate({ 
      data: { 
        keyword: newKeyword, 
        targetUrl: newTargetUrl || null,
        position: Math.floor(Math.random() * 100) + 1, // Mock data for initial position
        searchVolume: Math.floor(Math.random() * 10000),
        difficulty: Math.floor(Math.random() * 100)
      } 
    }, {
      onSuccess: () => {
        toast({ title: "Keyword added" });
        setIsAddOpen(false);
        setNewKeyword("");
        setNewTargetUrl("");
        queryClient.invalidateQueries({ queryKey: getListKeywordsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetKeywordStatsQueryKey() });
      }
    });
  };

  const handleUpdateRankings = () => {
    toast({ title: "Updating rankings...", description: "This might take a moment." });
    
    // Simulate updating all keywords
    setTimeout(() => {
      keywords?.forEach(k => {
        const change = Math.floor(Math.random() * 11) - 5; // -5 to +5 change
        const newPos = Math.max(1, (k.position || 50) + change);
        
        updateKeyword.mutate({
          id: k.id,
          data: {
            position: newPos,
            previousPosition: k.position
          }
        });
      });
      
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: getListKeywordsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetKeywordStatsQueryKey() });
        toast({ title: "Rankings updated" });
      }, 500);
    }, 1000);
  };

  const handleDelete = (id: number) => {
    deleteKeyword.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Keyword removed" });
        queryClient.invalidateQueries({ queryKey: getListKeywordsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetKeywordStatsQueryKey() });
      }
    });
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Keywords</h1>
          <p className="text-muted-foreground mt-1">Track rankings and monitor search visibility.</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={handleUpdateRankings}>
            <RefreshCw className="h-4 w-4 mr-2" /> Refresh
          </Button>
          <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4 mr-2" /> Add Keyword</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] bg-card border-border text-foreground">
              <form onSubmit={handleAddKeyword}>
                <DialogHeader>
                  <DialogTitle>Track New Keyword</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Keyword Phase</label>
                    <Input 
                      placeholder="e.g. best seo tools" 
                      value={newKeyword} 
                      onChange={e => setNewKeyword(e.target.value)} 
                      className="bg-background border-border"
                      autoFocus
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">Target URL (Optional)</label>
                    <Input 
                      placeholder="e.g. /blog/seo-tools" 
                      value={newTargetUrl} 
                      onChange={e => setNewTargetUrl(e.target.value)} 
                      className="bg-background border-border"
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={createKeyword.isPending || !newKeyword}>
                    {createKeyword.isPending ? "Adding..." : "Add Keyword"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <StatCard label="Total Tracked" value={stats?.totalKeywords} loading={statsLoading} />
        <StatCard label="Top 3" value={stats?.top3Count} loading={statsLoading} highlight="emerald" />
        <StatCard label="Top 10" value={stats?.top10Count} loading={statsLoading} highlight="emerald" />
        <StatCard label="Improving" value={stats?.improvingCount} loading={statsLoading} highlight="emerald" />
        <StatCard label="Declining" value={stats?.decliningCount} loading={statsLoading} highlight="destructive" />
      </div>

      <Card className="bg-card border-border overflow-hidden">
        <Table>
          <TableHeader className="bg-secondary/50">
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="w-[300px]">Keyword</TableHead>
              <TableHead>Target URL</TableHead>
              <TableHead className="text-right">Position</TableHead>
              <TableHead className="text-right">Volume</TableHead>
              <TableHead className="text-right">Difficulty</TableHead>
              <TableHead className="w-[70px]"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {keywordsLoading ? (
              Array(5).fill(0).map((_, i) => (
                <TableRow key={i} className="border-border">
                  <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-48" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="h-5 w-12 ml-auto" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="h-5 w-16 ml-auto" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="h-5 w-12 ml-auto" /></TableCell>
                  <TableCell></TableCell>
                </TableRow>
              ))
            ) : keywords?.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="h-32 text-center text-muted-foreground">
                  No keywords tracked yet. Click "Add Keyword" to start.
                </TableCell>
              </TableRow>
            ) : (
              keywords?.map((keyword) => (
                <TableRow key={keyword.id} className="border-border hover:bg-secondary/30 transition-colors">
                  <TableCell className="font-medium">{keyword.keyword}</TableCell>
                  <TableCell className="text-muted-foreground font-mono text-xs">{keyword.targetUrl || '-'}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <TrendIndicator current={keyword.position} previous={keyword.previousPosition} />
                      <span className="font-mono font-bold">{keyword.position || '-'}</span>
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-mono text-sm">{keyword.searchVolume?.toLocaleString() || '-'}</TableCell>
                  <TableCell className="text-right">
                    <DifficultyBadge score={keyword.difficulty} />
                  </TableCell>
                  <TableCell>
                    <Button 
                      variant="ghost" 
                      size="icon" 
                      className="h-8 w-8 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDelete(keyword.id)}
                      disabled={deleteKeyword.isPending}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </Card>
    </div>
  );
}

function StatCard({ label, value, loading, highlight }: { label: string, value?: number, loading: boolean, highlight?: "emerald" | "destructive" }) {
  let colorClass = "text-foreground";
  if (highlight === "emerald") colorClass = "text-emerald-500";
  if (highlight === "destructive") colorClass = "text-destructive";

  return (
    <Card className="bg-card border-border">
      <CardContent className="p-4 flex flex-col justify-center">
        <p className="text-xs text-muted-foreground mb-1">{label}</p>
        {loading ? (
          <Skeleton className="h-8 w-12" />
        ) : (
          <p className={`text-2xl font-bold font-mono ${colorClass}`}>{value || 0}</p>
        )}
      </CardContent>
    </Card>
  );
}

function TrendIndicator({ current, previous }: { current?: number | null, previous?: number | null }) {
  if (!current || !previous || current === previous) return <Minus className="h-3 w-3 text-muted-foreground" />;
  if (current < previous) return <TrendingUp className="h-3 w-3 text-emerald-500" title={`Up from ${previous}`} />;
  return <TrendingDown className="h-3 w-3 text-destructive" title={`Down from ${previous}`} />;
}

function DifficultyBadge({ score }: { score?: number | null }) {
  if (!score) return <span>-</span>;
  
  let color = "bg-emerald-500/20 text-emerald-500 border-emerald-500/30";
  if (score > 66) color = "bg-destructive/20 text-destructive border-destructive/30";
  else if (score > 33) color = "bg-yellow-500/20 text-yellow-500 border-yellow-500/30";

  return (
    <Badge className={`font-mono border ${color} px-2 py-0 text-[10px]`}>
      {score}/100
    </Badge>
  );
}
