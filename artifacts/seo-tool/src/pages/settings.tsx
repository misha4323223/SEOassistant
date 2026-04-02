import React, { useEffect } from "react";
import { useGetSiteConfig, useSaveSiteConfig } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Save, Globe, Info } from "lucide-react";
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
    defaultValues: {
      domain: "",
      siteName: "",
      targetKeywords: ""
    }
  });

  useEffect(() => {
    if (config) {
      form.reset({
        domain: config.domain || "",
        siteName: config.siteName || "",
        targetKeywords: config.targetKeywords || ""
      });
    }
  }, [config, form]);

  const onSubmit = (data: ConfigFormValues) => {
    saveConfig.mutate({ data }, {
      onSuccess: () => {
        toast({ title: "Settings saved successfully", description: "Your global site configuration has been updated." });
      },
      onError: () => {
        toast({ title: "Error", description: "Failed to save settings.", variant: "destructive" });
      }
    });
  };

  return (
    <div className="space-y-6 max-w-3xl animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Project Settings</h1>
        <p className="text-muted-foreground mt-1">Configure your site details and global SEO targets.</p>
      </div>

      <Card className="bg-card border-border">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-primary" /> Site Profile
          </CardTitle>
          <CardDescription>
            These details are used across the dashboard to contextualize audits and content generation.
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
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="siteName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Project Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. My Awesome Startup" className="bg-background" {...field} />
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
                      <FormLabel>Primary Domain</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. example.com" className="bg-background font-mono" {...field} />
                      </FormControl>
                      <FormDescription>Exclude https:// or www. for better tracking matching.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="targetKeywords"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Core Target Keywords (Global)</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Comma separated: seo tools, content generator, website audit" 
                          className="bg-background min-h-[100px]" 
                          {...field} 
                        />
                      </FormControl>
                      <FormDescription>Your high-level strategy keywords. Used for AI context.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="pt-4 border-t border-border flex justify-end">
                  <Button type="submit" disabled={saveConfig.isPending}>
                    {saveConfig.isPending ? (
                      "Saving..."
                    ) : (
                      <>
                        <Save className="h-4 w-4 mr-2" /> Save Configuration
                      </>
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
          Changes made here affect global reporting. Individual page audits will still scan specific URLs independently of the primary domain configured here.
        </p>
      </div>
    </div>
  );
}
