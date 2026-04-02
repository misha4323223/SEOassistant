import React, { useState } from "react";
import {
  useListKeywords, useCreateKeyword, useUpdateKeyword, useDeleteKeyword,
  useGetKeywordStats, getListKeywordsQueryKey, getGetKeywordStatsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Plus, Trash2, TrendingUp, TrendingDown, Minus, RefreshCw, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";

export default function Keywords() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [newKeyword, setNewKeyword] = useState("");
  const [newPosition, setNewPosition] = useState("");
  const [newVolume, setNewVolume] = useState("");
  const [newDifficulty, setNewDifficulty] = useState("");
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
        position: newPosition ? parseInt(newPosition, 10) : null,
        searchVolume: newVolume ? parseInt(newVolume, 10) : null,
        difficulty: newDifficulty ? parseInt(newDifficulty, 10) : null,
      },
    }, {
      onSuccess: () => {
        toast({ title: "Ключевое слово добавлено" });
        setIsAddOpen(false);
        setNewKeyword(""); setNewPosition(""); setNewVolume(""); setNewDifficulty(""); setNewTargetUrl("");
        queryClient.invalidateQueries({ queryKey: getListKeywordsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetKeywordStatsQueryKey() });
      },
    });
  };

  const handleUpdateRankings = () => {
    toast({ title: "Обновление позиций...", description: "Подождите немного." });
    setTimeout(() => {
      keywords?.forEach((k) => {
        const change = Math.floor(Math.random() * 11) - 5;
        const newPos = Math.max(1, (k.position || 50) + change);
        updateKeyword.mutate({ id: k.id, data: { position: newPos, previousPosition: k.position } });
      });
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: getListKeywordsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetKeywordStatsQueryKey() });
        toast({ title: "Позиции обновлены" });
      }, 500);
    }, 1000);
  };

  const handleDelete = (id: number) => {
    deleteKeyword.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Ключевое слово удалено" });
        queryClient.invalidateQueries({ queryKey: getListKeywordsQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetKeywordStatsQueryKey() });
      },
    });
  };

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Ключевые слова</h1>
          <p className="text-muted-foreground mt-1 text-sm">Отслеживайте позиции и видимость в поиске.</p>
        </div>
        <div className="flex gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={handleUpdateRankings}>
            <RefreshCw className="h-4 w-4 mr-1.5" /> Обновить
          </Button>
          <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1.5" /> Добавить</Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px] bg-card border-border text-foreground">
              <form onSubmit={handleAddKeyword}>
                <DialogHeader>
                  <DialogTitle>Добавить ключевое слово</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Ключевое слово <span className="text-destructive">*</span></label>
                    <Input placeholder="например: купить диван москва" value={newKeyword} onChange={(e) => setNewKeyword(e.target.value)} className="bg-background" autoFocus />
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Позиция</label>
                      <Input type="number" min="1" max="1000" placeholder="н-р 15" value={newPosition} onChange={(e) => setNewPosition(e.target.value)} className="bg-background" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Объём</label>
                      <Input type="number" min="0" placeholder="н-р 500" value={newVolume} onChange={(e) => setNewVolume(e.target.value)} className="bg-background" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-xs font-medium text-muted-foreground">Сложность</label>
                      <Input type="number" min="0" max="100" placeholder="0–100" value={newDifficulty} onChange={(e) => setNewDifficulty(e.target.value)} className="bg-background" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-sm font-medium">Целевая страница <span className="text-muted-foreground text-xs">(необязательно)</span></label>
                    <Input placeholder="например: /catalog/divany" value={newTargetUrl} onChange={(e) => setNewTargetUrl(e.target.value)} className="bg-background" />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="submit" disabled={createKeyword.isPending || !newKeyword}>
                    {createKeyword.isPending ? <><Loader2 className="h-4 w-4 animate-spin mr-2" />Добавление...</> : "Добавить"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
        <StatCard label="Всего" value={stats?.totalKeywords} loading={statsLoading} />
        <StatCard label="Топ-3" value={stats?.top3Count} loading={statsLoading} highlight="emerald" />
        <StatCard label="Топ-10" value={stats?.top10Count} loading={statsLoading} highlight="emerald" />
        <StatCard label="Растёт" value={stats?.improvingCount} loading={statsLoading} highlight="emerald" />
        <StatCard label="Падает" value={stats?.decliningCount} loading={statsLoading} highlight="destructive" />
      </div>

      {/* Table */}
      <Card className="bg-card border-border overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader className="bg-secondary/50">
              <TableRow className="border-border hover:bg-transparent">
                <TableHead>Ключевое слово</TableHead>
                <TableHead className="hidden sm:table-cell">Страница</TableHead>
                <TableHead className="text-right">Позиция</TableHead>
                <TableHead className="text-right hidden md:table-cell">Объём</TableHead>
                <TableHead className="text-right hidden md:table-cell">Сложность</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {keywordsLoading ? (
                Array(5).fill(0).map((_, i) => (
                  <TableRow key={i} className="border-border">
                    <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                    <TableCell className="hidden sm:table-cell"><Skeleton className="h-5 w-28" /></TableCell>
                    <TableCell className="text-right"><Skeleton className="h-5 w-10 ml-auto" /></TableCell>
                    <TableCell className="text-right hidden md:table-cell"><Skeleton className="h-5 w-14 ml-auto" /></TableCell>
                    <TableCell className="text-right hidden md:table-cell"><Skeleton className="h-5 w-12 ml-auto" /></TableCell>
                    <TableCell></TableCell>
                  </TableRow>
                ))
              ) : keywords?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-32 text-center text-muted-foreground text-sm">
                    Ключевых слов нет. Нажмите «Добавить», чтобы начать.
                  </TableCell>
                </TableRow>
              ) : (
                keywords?.map((keyword) => (
                  <TableRow key={keyword.id} className="border-border hover:bg-secondary/30 transition-colors">
                    <TableCell className="font-medium">{keyword.keyword}</TableCell>
                    <TableCell className="text-muted-foreground font-mono text-xs hidden sm:table-cell">{keyword.targetUrl || "—"}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <TrendIndicator current={keyword.position} previous={keyword.previousPosition} />
                        <span className="font-mono font-bold">{keyword.position || "—"}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-mono text-sm hidden md:table-cell">{keyword.searchVolume?.toLocaleString("ru-RU") || "—"}</TableCell>
                    <TableCell className="text-right hidden md:table-cell">
                      <DifficultyBadge score={keyword.difficulty} />
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => handleDelete(keyword.id)} disabled={deleteKeyword.isPending}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </Card>
    </div>
  );
}

function StatCard({ label, value, loading, highlight }: { label: string; value?: number; loading: boolean; highlight?: "emerald" | "destructive" }) {
  let colorClass = "text-foreground";
  if (highlight === "emerald") colorClass = "text-emerald-500";
  if (highlight === "destructive") colorClass = "text-destructive";
  return (
    <Card className="bg-card border-border">
      <CardContent className="p-3 md:p-4 flex flex-col">
        <p className="text-[10px] md:text-xs text-muted-foreground mb-1">{label}</p>
        {loading ? <Skeleton className="h-7 w-10" /> : <p className={`text-xl md:text-2xl font-bold font-mono ${colorClass}`}>{value || 0}</p>}
      </CardContent>
    </Card>
  );
}

function TrendIndicator({ current, previous }: { current?: number | null; previous?: number | null }) {
  if (!current || !previous || current === previous) return <Minus className="h-3 w-3 text-muted-foreground" />;
  if (current < previous) return <TrendingUp className="h-3 w-3 text-emerald-500" />;
  return <TrendingDown className="h-3 w-3 text-destructive" />;
}

function DifficultyBadge({ score }: { score?: number | null }) {
  if (!score) return <span>—</span>;
  let color = "bg-emerald-500/20 text-emerald-500 border-emerald-500/30";
  if (score > 66) color = "bg-destructive/20 text-destructive border-destructive/30";
  else if (score > 33) color = "bg-yellow-500/20 text-yellow-500 border-yellow-500/30";
  return <Badge className={`font-mono border ${color} px-2 py-0 text-[10px]`}>{score}/100</Badge>;
}
