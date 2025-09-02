"use client";

import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import {
  Form,
  FormField,
  FormItem,
  FormLabel,
  FormControl,
  FormMessage,
} from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { useState, useEffect } from "react";

import { z } from "zod";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { supabase } from "@/lib/supabase";
import { ScrollArea } from "./ui/scroll-area";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";

const formSchema = z.object({
  input: z.string().min(1),
});

const languages = [
  {
    language: "EN",
    name: "English",
  },

  {
    language: "ES",
    name: "Español",
  },
  {
    language: "FR",
    name: "Français",
  },
  {
    language: "DE",
    name: "Deutsch",
  },
  {
    language: "IT",
    name: "Italiano",
  },
];

interface Translation {
  id: string;
  text: string;
  translated_text?: string;
  source_language: string;
  target_language: string;
  user_email: string;
  status?: string;
  created_at: string;
  updated_at: string;
}

const TranslateComponent = () => {
  const [translationId, setTranslationId] = useState<string>("");
  const [translationData, setTranslationData] = useState<string>("");
  const [translationStatus, setTranslationStatus] = useState<string>("");
  const [isLoading, setIsLoading] = useState(false);

  const [targetLanguage, setTargetLanguage] = useState<string>("");

  const [translationHistory, setTranslationHistory] = useState<Translation[]>(
    []
  );

  useEffect(() => {
    fetchTranslationHistory();
  }, []);

  const fetchTranslationHistory = async () => {
    try {
      const { data, error } = await supabase
        .from("translations")
        .select("*")
        .eq("user_email", "test@test.com")
        .eq("status", "completed");

      console.log(data, error);
      if (data) {
        setTranslationHistory(data);
      }

      if (error) {
        throw error;
      }
    } catch (error) {
      console.log(error);
    }
  };

  // Set up realtime subscription
  useEffect(() => {
    // if (!translationId) return;

    const subscription = supabase
      .channel(`translation-${translationId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "translations",
          filter: `id=eq.${translationId}`,
        },
        (payload) => {
          if (payload.new) {
            console.log(payload.new);
            setTranslationData(payload.new.translated_text);
            setTranslationStatus(payload.new.status);
          }
        }
      )
      .subscribe();

    // Cleanup subscription
    return () => {
      subscription.unsubscribe();
    };
  }, [translationId]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      input: "",
    },
  });

  const onSubmit = async (data: z.infer<typeof formSchema>) => {
    try {
      const response = await fetch(
        process.env.NEXT_PUBLIC_ENDPOINT! + "translate",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text: data.input,
            target_language: targetLanguage || "EN",
            user_email: "test@test.com",
          }),
        }
      );
      const result = await response.json();

      console.log(result);
      setTranslationId(result.translation.id);
    } catch (error) {
      console.log(error);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center gap-8 min-h-screen">
      <div className="flex gap-4 w-full h-96">
        <Card className="w-full max-w-xl p-4">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} id="translation-form">
              <FormField
                control={form.control}
                name="input"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Message</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        className="h-80 resize-none border-none"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </form>
          </Form>
        </Card>

        {/* Display translation data */}
        <Card className="w-full max-w-xl p-4">
          <div className="flex justify-between items-center">
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2">
                <p>{targetLanguage ? targetLanguage : "Language"}</p>
                <ChevronDownIcon className="w-4 h-4" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="grid grid-cols-3 gap-2 w-96"
                align="start"
              >
                {languages.map((language) => (
                  <DropdownMenuItem
                    key={language.language}
                    className="focus:bg-blue-50"
                    onClick={() => {
                      setTargetLanguage(language.language);
                    }}
                  >
                    {language.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <Button
              type="submit"
              form="translation-form"
              className="rounded-full w-32"
            >
              Translate
            </Button>
          </div>
          <ScrollArea className="h-full">
            {translationStatus !== "failed" && !translationData ? (
              <p>Translating...</p>
            ) : translationData ? (
              <div className="space-y-2">
                <p>{translationData || "Processing..."}</p>
              </div>
            ) : (
              <p>No translation data found</p>
            )}
          </ScrollArea>
        </Card>
      </div>
      <div className="flex flex-col items-start w-full gap-4">
        <h2 className="text-2xl font-bold">Translation History</h2>
        {translationHistory.slice(0, 10).map((translation) => (
          <div
            key={translation.id}
            className="flex flex-row justify-between gap-4 w-full"
          >
            <p className="w-96 truncate">{translation.translated_text}</p>
            <div className="flex flex-row items-end gap-4">
              <p>
                {translation.source_language
                  ? translation.source_language
                  : "Auto"}
              </p>
              <ChevronRightIcon className="w-4 h-4" />
              <p>{translation.target_language}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TranslateComponent;
