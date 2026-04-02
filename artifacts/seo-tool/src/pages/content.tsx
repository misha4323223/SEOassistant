import React, { useState } from "react";
import { useListContent, useGenerateContent, useGetContent, useDeleteContent, getListContentQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Sparkles, Trash2, FileText, Check, Copy } from "lucide-react";
import { format } from "date-fns";
import { GenerateContentBodyContentType } from "@workspace/api-client-react";

export default function ContentGenerator() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [keyword, setKeyword] = useState("");
  const [contentType, setContentType] = useState<GenerateContentBodyContentType>(GenerateContentBodyContentType.article);
  const [language, setLanguage] = useState("English");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const { data: history, isLoading: historyLoading } = useListContent();
  const generateContent = useGenerateContent();
  const deleteContent = useDeleteContent();
  
  const { data: selectedContent, isLoading: contentLoading } = useGetContent(selectedId!, {
    query: { enabled: !!selectedId }
  });

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyword) return;

    generateContent.mutate({ 
      data: { 
        keyword, 
        contentType, 
        language 
      } 
    }, {
      onSuccess: (data) => {
        toast({ title: "Content generated successfully" });
        setSelectedId(data.id);
        queryClient.invalidateQueries({ queryKey: getListContentQueryKey() });
      }
    });
  };

  const handleDelete = (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteContent.mutate({ id }, {
      onSuccess: () => {
        if (selectedId === id) setSelectedId(null);
        queryClient.invalidateQueries({ queryKey: getListContentQueryKey() });
        toast({ title: "Deleted" });
      }
    });
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied to clipboard" });
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 h-[calc(100vh-8rem)] flex flex-col">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Content Generator</h1>
        <p className="text-muted-foreground mt-1">Generate SEO-optimized text, meta descriptions, and titles with AI.</p>
      </div>

      <div className="flex gap-6 flex-1 min-h-0">
        {/* Left Column: Form & History */}
        <div className="w-1/3 flex flex-col gap-6">
          <Card className="bg-card border-border shrink-0">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" /> Generate
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGenerate} className="space-y-4">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Target Keyword</label>
                  <Input 
                    placeholder="e.g. ergonomic office chairs" 
                    value={keyword}
                    onChange={e => setKeyword(e.target.value)}
                    className="bg-background"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Type</label>
                    <Select value={contentType} onValueChange={(v: any) => setContentType(v)}>
                      <SelectTrigger className="bg-background">
                        <SelectValue placeholder="Select type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="article">Article</SelectItem>
                        <SelectItem value="meta">Meta Tags</SelectItem>
                        <SelectItem value="title">Titles</SelectItem>
                        <SelectItem value="description">Descriptions</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="space-y-2">
                    <label className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Language</label>
                    <Select value={language} onValueChange={setLanguage}>
                      <SelectTrigger className="bg-background">
                        <SelectValue placeholder="Select language" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="English">English</SelectItem>
                        <SelectItem value="Russian">Russian</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button type="submit" className="w-full" disabled={generateContent.isPending || !keyword}>
                  {generateContent.isPending ? "Generating..." : "Generate AI Content"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="flex-1 flex flex-col overflow-hidden bg-card border-border">
            <CardHeader className="py-3 border-b border-border shrink-0 bg-secondary/20">
              <CardTitle className="text-sm">History</CardTitle>
            </CardHeader>
            <div className="overflow-y-auto flex-1 p-2 space-y-1">
              {historyLoading ? (
                Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-14 w-full mb-2" />)
              ) : history?.length === 0 ? (
                <div className="text-center p-6 text-muted-foreground text-xs">No generated content yet</div>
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
                      <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 capitalize shrink-0">{item.contentType}</Badge>
                    </div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                      <span>{format(new Date(item.createdAt), "MMM d")}</span>
                      <Trash2 
                        className="h-3 w-3 opacity-0 group-hover:opacity-100 hover:text-destructive transition-opacity" 
                        onClick={(e) => handleDelete(item.id, e)}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Right Column: Result View */}
        <Card className="w-2/3 flex flex-col overflow-hidden bg-card border-border relative">
          {contentLoading || generateContent.isPending ? (
            <div className="p-8 space-y-6">
              <Skeleton className="h-10 w-2/3" />
              <Skeleton className="h-6 w-1/3" />
              <div className="space-y-2 mt-8">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
              </div>
            </div>
          ) : !selectedContent ? (
            <div className="flex-1 flex items-center justify-center text-muted-foreground flex-col gap-4">
              <FileText className="h-12 w-12 opacity-20" />
              <p>Select or generate content to view</p>
            </div>
          ) : (
            <div className="overflow-y-auto flex-1 p-8 space-y-8">
              <div className="flex items-start justify-between border-b border-border pb-6">
                <div>
                  <Badge className="mb-3 capitalize">{selectedContent.contentType}</Badge>
                  <h2 className="text-2xl font-bold mb-2">Target: {selectedContent.keyword}</h2>
                  <p className="text-sm text-muted-foreground font-mono">
                    Generated in {selectedContent.language} on {format(new Date(selectedContent.createdAt), "MMM d, yyyy")}
                  </p>
                </div>
              </div>

              {selectedContent.title && (
                <div className="space-y-2 group">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium text-primary uppercase tracking-wider">Title</h3>
                    <Button variant="ghost" size="sm" className="h-6 px-2 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => copyToClipboard(selectedContent.title)}>
                      <Copy className="h-3 w-3 mr-1" /> Copy
                    </Button>
                  </div>
                  <div className="p-4 bg-background rounded-md border border-border font-medium text-lg">
                    {selectedContent.title}
                  </div>
                  <div className="text-xs text-muted-foreground text-right">{selectedContent.title.length} characters</div>
                </div>
              )}

              {selectedContent.metaDescription && (
                <div className="space-y-2 group">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium text-primary uppercase tracking-wider">Meta Description</h3>
                    <Button variant="ghost" size="sm" className="h-6 px-2 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => copyToClipboard(selectedContent.metaDescription)}>
                      <Copy className="h-3 w-3 mr-1" /> Copy
                    </Button>
                  </div>
                  <div className="p-4 bg-background rounded-md border border-border text-sm leading-relaxed">
                    {selectedContent.metaDescription}
                  </div>
                  <div className="text-xs text-muted-foreground text-right">{selectedContent.metaDescription.length} characters</div>
                </div>
              )}

              {selectedContent.content && (
                <div className="space-y-2 group">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium text-primary uppercase tracking-wider">Main Content</h3>
                    <Button variant="ghost" size="sm" className="h-6 px-2 opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => copyToClipboard(selectedContent.content)}>
                      <Copy className="h-3 w-3 mr-1" /> Copy
                    </Button>
                  </div>
                  <div className="p-6 bg-background rounded-md border border-border whitespace-pre-wrap leading-relaxed text-[15px]">
                    {selectedContent.content}
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
