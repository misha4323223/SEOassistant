import React, { useEffect } from "react";
import { useGetSiteConfig, useSaveSiteConfig } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Save, Globe, Info, Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface ConfigFormValues {
  domain: string;
  siteName: string;
  targetKeywords: string;
}

export default function Settings() {
  const { toast } = useToast();
  const { data: config, isLoading } = useGetSiteConfig();
  const saveConfig = useSaveSiteConfig();

  const form = useForm<ConfigFormValues>({
    defaultValues: { domain: "", siteName: "", targetKeywords: "" },
  });

  useEffect(() => {
    if (config) {
      form.reset({
        domain: config.domain || "",
        siteName: config.siteName || "",
        targetKeywords: config.targetKeywords || "",
      });
    }
  }, [config, form]);

  const onSubmit = (data: ConfigFormValues) => {
    saveConfig.mutate({ data }, {
      onSuccess: () => {
        toast({ title: "Настройки сохранены", description: "Конфигурация сайта обновлена." });
      },
      onError: () => {
        toast({ title: "Ошибка", description: "Не удалось сохранить настройки.", variant: "destructive" });
      },
    });
  };

  return (
    <div className="space-y-6 max-w-3xl animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Настройки проекта</h1>
        <p className="text-muted-foreground mt-1 text-sm">Укажите данные вашего сайта и глобальные SEO-цели.</p>
      </div>

      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base md:text-lg">
            <Globe className="h-5 w-5 text-primary" /> Профиль сайта
          </CardTitle>
          <CardDescription>
            Эти данные используются в дашборде для аудитов и генерации контента.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                <FormField
                  control={form.control}
                  name="siteName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Название проекта / сайта</FormLabel>
                      <FormControl>
                        <Input placeholder="например: Мой интернет-магазин" className="bg-background" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="domain"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Основной домен</FormLabel>
                      <FormControl>
                        <Input placeholder="например: mysite.ru" className="bg-background font-mono" {...field} />
                      </FormControl>
                      <FormDescription>Без https:// и www — например, <span className="font-mono">mysite.ru</span></FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="targetKeywords"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Основные ключевые слова</FormLabel>
                      <FormControl>
                        <Textarea
                          placeholder="Через запятую: купить диван, мебель москва, доставка мебели"
                          className="bg-background min-h-[100px]"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>Главные ключевые слова стратегии. Используются как контекст для AI.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <div className="pt-4 border-t border-border flex justify-end">
                  <Button type="submit" disabled={saveConfig.isPending}>
                    {saveConfig.isPending ? (
                      <><Loader2 className="h-4 w-4 animate-spin mr-2" />Сохранение...</>
                    ) : (
                      <><Save className="h-4 w-4 mr-2" />Сохранить настройки</>
                    )}
                  </Button>
                </div>
              </form>
            </Form>
          )}
        </CardContent>
      </Card>

      <div className="bg-secondary/30 border border-border rounded-lg p-4 flex gap-3 items-start text-sm text-muted-foreground">
        <Info className="h-5 w-5 text-primary shrink-0 mt-0.5" />
        <p>
          Изменения здесь влияют на общую отчётность. Аудиты отдельных страниц по-прежнему проверяют конкретные URL независимо от основного домена.
        </p>
      </div>
    </div>
  );
}
