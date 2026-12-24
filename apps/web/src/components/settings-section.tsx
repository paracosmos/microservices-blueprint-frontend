'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@blueprint/ui/components/accordion';

import { TWO_STEP_ANCHOR } from '@/components/confirm-with-code';

/** The account page's sections; each value is also the anchor that opens it. */
export const SECTION = {
  signIn: 'sign-in',
  password: 'password',
  twoStep: TWO_STEP_ANCHOR,
  notifications: 'notifications',
  mailLanguage: 'mail-language',
} as const;

type SectionValue = (typeof SECTION)[keyof typeof SECTION];

const isSection = (value: string): value is SectionValue =>
  (Object.values(SECTION) as string[]).includes(value);

const RevealContext = createContext<(value: SectionValue) => void>(() => {});

interface SettingsAccordionProps {
  /** Sections open on arrival, besides the one the URL fragment names. */
  initial?: SectionValue[];
  children: ReactNode;
}

/** The account page's sections, any number open; a `#section` fragment opens its section. */
export function SettingsAccordion({
  initial = [],
  children,
}: Readonly<SettingsAccordionProps>) {
  const [open, setOpen] = useState<SectionValue[]>(initial);
  const reveal = useCallback((value: SectionValue) => {
    setOpen((now) => (now.includes(value) ? now : [...now, value]));
  }, []);
  useEffect(() => {
    const revealTarget = () => {
      const target = decodeURIComponent(globalThis.location.hash.slice(1));
      if (isSection(target)) {
        reveal(target);
      }
    };
    revealTarget();
    globalThis.addEventListener('hashchange', revealTarget);
    return () => globalThis.removeEventListener('hashchange', revealTarget);
  }, [reveal]);

  return (
    <Accordion
      multiple
      hiddenUntilFound
      value={open}
      onValueChange={(value) => setOpen(value as SectionValue[])}
      className="gap-3"
    >
      <RevealContext value={reveal}>{children}</RevealContext>
    </Accordion>
  );
}

interface SettingsSectionProps {
  value: SectionValue;
  title: string;
  description?: ReactNode;
  /** Something here needs the member: the section opens itself. */
  attention?: boolean;
  children: ReactNode;
}

/** One collapsible section of the account page, styled as a card. */
export function SettingsSection({
  value,
  title,
  description,
  attention = false,
  children,
}: Readonly<SettingsSectionProps>) {
  const reveal = useContext(RevealContext);
  useEffect(() => {
    if (attention) {
      reveal(value);
    }
  }, [attention, reveal, value]);

  return (
    <AccordionItem
      value={value}
      id={value}
      className="scroll-mt-20 rounded-xl bg-card px-4 text-card-foreground ring-1 ring-foreground/10 not-last:border-b-0"
    >
      <AccordionTrigger className="items-center py-4 text-base">
        {title}
      </AccordionTrigger>
      <AccordionContent className="flex flex-col gap-3 pb-4">
        {description ? (
          <p className="text-muted-foreground">{description}</p>
        ) : null}
        {children}
      </AccordionContent>
    </AccordionItem>
  );
}
