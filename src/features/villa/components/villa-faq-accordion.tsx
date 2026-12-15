"use client";

import { useState } from "react";
import { cn } from "cn";
import {
  ChevronDownIcon,
  HelpCircleIcon,
  MailIcon,
  MessageCircleIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";

export interface VillaFaqItem {
  id: string;
  question: string;
  answer: string;
}

interface VillaFaqAccordionProps {
  items: readonly VillaFaqItem[];
  whatsappUrl: string | null;
  contactEmail: string | null;
}

export function VillaFaqAccordion({
  items,
  whatsappUrl,
  contactEmail,
}: VillaFaqAccordionProps) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);

  if (items.length === 0) {
    return null;
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex flex-col items-center gap-2.5 text-center">
        <div className="inline-flex items-center gap-2.5">
          <HelpCircleIcon
            aria-hidden="true"
            strokeWidth={1.75}
            className="size-7 text-accent-forest"
          />
          <h2 className="type-section text-foreground">Pertanyaan Umum</h2>
        </div>
        <p className="max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
          Temukan jawaban cepat seputar reservasi, fasilitas, tarif, dan
          ketentuan menginap.
        </p>
        <span className="rounded-full border border-accent-forest-border bg-accent-forest-soft px-3.5 py-1 text-xs font-medium text-accent-forest tabular-nums">
          {items.length} pertanyaan populer
        </span>
      </div>

      <div
        data-testid="villa-faq-accordion"
        className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card"
      >
        {items.map((item) => {
          const isOpen = openId === item.id;
          const panelId = `faq-panel-${item.id}`;
          const triggerId = `faq-trigger-${item.id}`;

          return (
            <div key={item.id}>
              <h3 className="m-0">
                <button
                  id={triggerId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenId(isOpen ? null : item.id)}
                  className="flex w-full cursor-pointer items-center justify-between gap-4 px-5 py-4.5 text-left text-sm font-semibold text-foreground transition-colors duration-150 hover:bg-secondary/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:px-6 sm:text-[0.9375rem]"
                >
                  <span>{item.question}</span>
                  <ChevronDownIcon
                    aria-hidden="true"
                    strokeWidth={1.5}
                    className={cn(
                      "size-4 shrink-0 text-muted-foreground transition-transform duration-200",
                      isOpen && "rotate-180 text-primary"
                    )}
                  />
                </button>
              </h3>

              <div
                id={panelId}
                role="region"
                aria-labelledby={triggerId}
                hidden={!isOpen}
                className="border-t border-border/60 bg-background/50 px-5 py-4 text-sm leading-relaxed text-muted-foreground sm:px-6"
              >
                {item.answer}
              </div>
            </div>
          );
        })}
      </div>

      {whatsappUrl || contactEmail ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-border bg-card px-6 py-7 text-center">
          <div className="flex flex-col gap-1">
            <p className="text-base font-semibold text-foreground">
              Masih ada pertanyaan lain?
            </p>
            <p className="text-sm text-muted-foreground">
              Tim pengelola kami siap membantu menjawab kebutuhan rencana
              menginap Anda.
            </p>
          </div>

          <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
            {whatsappUrl ? (
              <Button
                variant="outline"
                size="default"
                className="rounded-full"
                render={
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  />
                }
                nativeButton={false}
              >
                <MessageCircleIcon
                  data-icon="inline-start"
                  strokeWidth={1.5}
                />
                Tanya Admin
              </Button>
            ) : null}

            {contactEmail ? (
              <Button
                variant="outline"
                size="default"
                className="rounded-full"
                render={<a href={`mailto:${contactEmail}`} />}
                nativeButton={false}
              >
                <MailIcon data-icon="inline-start" strokeWidth={1.5} />
                Kirim Email
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
