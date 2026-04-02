import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";
import { Link } from "wouter";

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md bg-card border-border">
        <CardContent className="pt-6 pb-8 text-center space-y-4">
          <AlertCircle className="h-12 w-12 text-destructive mx-auto" />
          <h1 className="text-2xl font-bold">404 — Страница не найдена</h1>
          <p className="text-muted-foreground text-sm">
            Такой страницы не существует или она была перемещена.
          </p>
          <Link href="/" className="inline-block mt-2 text-primary hover:underline text-sm">
            Вернуться на главную
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
