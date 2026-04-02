import React, { useState } from "react";
import {
  useListContent, useGenerateContent, useGetContent, useDeleteContent, getListContentQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Sparkles, Trash2, FileText, Copy, Loader2, ArrowLeft } from "lucide-react";
import { format } from "date-fns";
import { ru } from "date-fns/locale";
import { GenerateContentBodyContentType } from "@workspace/api-client-react";

const contentTypeLabels: Record<string, string> = {
  article: "Статья",
  meta: "Мета-теги",
  title: "Заголовки",
  description: "Описания",
};

export default function ContentGenerator() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [keyword, setKeyword] = useState("");
  const [contentType, setContentType] = useState<GenerateContentBodyContentType>(GenerateContentBodyContentType.article);
  const [language, setLanguage] = useState("ru");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const { data: history, isLoading: historyLoading } = useListContent();
  const generateContent = useGenerateContent();
  const deleteContent = useDeleteContent();

  const { data: selectedContent, isLoading: contentLoading } = useGetContent(selectedId!, {
    query: { enabled: !!selectedId },
  });

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyword) return;
    generateContent.mutate({ data: { keyword, contentType, language } }, {
      onSuccess: (data) => {
        toast({ title: "Контент сгенерирован" });
        setSelectedId(data.id);
        queryClient.invalidateQueries({ queryKey: getListContentQueryKey() });
      },
      onError: () => {
        toast({ title: "Ошибка генерации", description: "Попробуйте ещё раз.", variant: "destructive" });
      },
    });
  };

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteContent.mutate({ id }, {
      onSuccess: () => {
        if (selectedId === id) setSelectedId(null);
        queryClient.invalidateQueries({ queryKey: getListContentQueryKey() });
        toast({ title: "Удалено" });
      },
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Скопировано в буфер обмена" });
  };

  const showDetail = selectedContent || contentLoading || generateContent.isPending;

  return (
    <div className="space-y-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Генерация контента</h1>
        <p className="text-muted-foreground mt-1 text-sm">Создайте SEO-оптимизированные тексты, заголовки и описания с помощью AI.</p>
      </div>

      <div className="flex flex-col md:flex-row gap-4 md:gap-5">
        {/* Left Column */}
        <div className={`md:w-1/3 flex flex-col gap-4 ${showDetail ? "hidden md:flex" : "flex"}`}>
          {/* Generate Form */}
          <Card className="bg-card border-border shrink-0">
            <CardHeader className="pb-3 pt-4 px-4">
              <CardTitle className="text-base flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" /> Сгенерировать
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <form onSubmit={handleGenerate} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Ключевое слово</label>
                  <Input
                    placeholder="например: купить диван москва"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    className="bg-background"
                    data-testid="input-content-keyword"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Тип</label>
                    <Select value={contentType} onValueChange={(v: any) => setContentType(v)}>
                      <SelectTrigger className="bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="article">Статья</SelectItem>
                        <SelectItem value="meta">Мета-теги</SelectItem>
                        <SelectItem value="title">Заголовки</SelectItem>
                        <SelectItem value="description">Описания</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Язык</label>
                    <Select value={language} onValueChange={setLanguage}>
                      <SelectTrigger className="bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ru">Русский</SelectItem>
                        <SelectItem value="en">Английский</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button type="submit" className="w-full" disabled={generateContent.isPending || !keyword} data-testid="button-generate-content">
                  {generateContent.isPending ? (
                    <><Loader2 className="h-4 w-4 animate-spin mr-2" />Генерация...</>
                  ) : (
                    "Сгенерировать контент"
                  )}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* History */}
          <Card className="flex flex-col overflow-hidden bg-card border-border" style={{ maxHeight: "40vh" }}>
            <CardHeader className="py-3 px-4 border-b border-border shrink-0 bg-secondary/20">
              <CardTitle className="text-sm">История</CardTitle>
            </CardHeader>
            <div className="overflow-y-auto flex-1 p-2 space-y-1">
              {historyLoading ? (
                Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-14 w-full" />)
              ) : history?.length === 0 ? (
                <div className="text-center p-6 text-muted-foreground text-xs">Сгенерированного контента нет</div>
              ) : (
                history?.map((item) => (
                  <div
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`p-3 rounded-md cursor-pointer border transition-colors group ${
                      selectedId === item.id
                        ? "bg-primary/10 border-primary/50"
                        : "bg-card border-transparent hover:bg-secondary/50"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="font-medium text-sm truncate pr-2">{item.keyword}</div>
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 shrink-0">
                        {contentTypeLabels[item.contentType] || item.contentType}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{format(new Date(item.createdAt), "d MMM", { locale: ru })}</span>
                      <Trash2
                        className="h-3 w-3 opacity-0 group-hover:opacity-100 hover:text-destructive transition-opacity cursor-pointer"
                        onClick={(e) => handleDelete(item.id, e)}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Right Column: Result */}
        <Card className={`md:w-2/3 flex flex-col overflow-hidden bg-card border-border ${showDetail ? "flex" : "hidden md:flex"}`} style={{ minHeight: "300px" }}>
          {contentLoading || generateContent.isPending ? (
            <div className="p-6 space-y-4">
              <Skeleton className="h-8 w-2/3" />
              <Skeleton className="h-5 w-1/3" />
              <div className="space-y-2 mt-6">
                {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-4 w-full" />)}
              </div>
            </div>
          ) : !selectedContent ? (
            <div className="flex-1 flex items-center justify-center text-muted-foreground flex-col gap-4 p-8">
              <FileText className="h-12 w-12 opacity-20" />
              <p className="text-center">Выберите контент из истории или сгенерируйте новый</p>
            </div>
          ) : (
            <div className="overflow-y-auto flex-1 p-4 md:p-6 space-y-6">
              {/* Mobile back button */}
              <button
                className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground md:hidden"
                onClick={() => setSelectedId(null)}
              >
                <ArrowLeft className="h-4 w-4" /> Назад
              </button>

              <div className="border-b border-border pb-4">
                <Badge className="mb-2 capitalize">{contentTypeLabels[selectedContent.contentType] || selectedContent.contentType}</Badge>
                <h2 className="text-lg md:text-xl font-bold mb-1">Слово: {selectedContent.keyword}</h2>
                <p className="text-sm text-muted-foreground font-mono">
                  {selectedContent.language === "ru" ? "Русский" : "Английский"} · {format(new Date(selectedContent.createdAt), "d MMMM yyyy", { locale: ru })}
                </p>
              </div>

              {selectedContent.title && (
                <ContentBlock label="Заголовок" text={selectedContent.title} onCopy={copyToClipboard} />
              )}
              {selectedContent.metaDescription && (
                <ContentBlock label="Мета-описание" text={selectedContent.metaDescription} onCopy={copyToClipboard} />
              )}
              {selectedContent.content && (
                <ContentBlock label="Основной контент" text={selectedContent.content} onCopy={copyToClipboard} large />
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function ContentBlock({ label, text, onCopy, large }: { label: string; text: string; onCopy: (t: string) => void; large?: boolean }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-medium text-primary uppercase tracking-wider">{label}</h3>
        <Button variant="ghost" size="sm" className="h-6 px-2 text-xs" onClick={() => onCopy(text)}>
          <Copy className="h-3 w-3 mr-1" /> Копировать
        </Button>
      </div>
      <div className={`p-3 md:p-4 bg-background rounded-md border border-border ${large ? "whitespace-pre-wrap leading-relaxed text-sm" : "font-medium"}`}>
        {text}
      </div>
      <div className="text-xs text-muted-foreground text-right">{text.length} символов</div>
    </div>
  );
}
