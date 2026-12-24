'use client';

import {
  useListToolbarButton,
  useListToolbarButtonState,
} from '@platejs/list/react';
import {
  BoldIcon,
  CodeIcon,
  Heading2Icon,
  Heading3Icon,
  ItalicIcon,
  ListIcon,
  ListOrderedIcon,
  QuoteIcon,
  StrikethroughIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { KEYS } from 'platejs';
import {
  useEditorRef,
  useEditorSelector,
  useMarkToolbarButton,
  useMarkToolbarButtonState,
} from 'platejs/react';
import type { LucideIcon } from 'lucide-react';

import { Button } from '@blueprint/ui/components/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@blueprint/ui/components/tooltip';

import { ImageTool, type UploadImage } from './image-tool';

interface ToolProps {
  label: string;
  icon: LucideIcon;
  isPressed: boolean;
  onClick: () => void;
}

/** Keeps the editor selection when a toolbar button takes the pointer. */
const keepSelection = (event: React.MouseEvent) => event.preventDefault();

const Tool = ({ label, icon: Icon, isPressed, onClick }: ToolProps) => (
  <Tooltip>
    <TooltipTrigger
      render={
        <Button
          type="button"
          size="icon-sm"
          variant={isPressed ? 'secondary' : 'ghost'}
          aria-label={label}
          aria-pressed={isPressed}
          onMouseDown={keepSelection}
          onClick={onClick}
        />
      }
    >
      <Icon />
    </TooltipTrigger>
    <TooltipContent>{label}</TooltipContent>
  </Tooltip>
);

const MarkTool = ({
  nodeType,
  ...props
}: Omit<ToolProps, 'isPressed' | 'onClick'> & { nodeType: string }) => {
  const { props: mark } = useMarkToolbarButton(
    useMarkToolbarButtonState({ nodeType }),
  );
  return <Tool {...props} isPressed={mark.pressed} onClick={mark.onClick} />;
};

const BlockTool = ({
  nodeType,
  ...props
}: Omit<ToolProps, 'isPressed' | 'onClick'> & { nodeType: string }) => {
  const editor = useEditorRef();
  const isPressed = useEditorSelector(
    (e) => e.api.some({ match: { type: nodeType } }),
    [nodeType],
  );
  return (
    <Tool
      {...props}
      isPressed={isPressed}
      onClick={() => {
        // A quote holds other blocks, so it wraps them instead of replacing their type.
        editor.tf.toggleBlock(nodeType, { wrap: nodeType === KEYS.blockquote });
        editor.tf.focus();
      }}
    />
  );
};

const ListTool = ({
  nodeType,
  ...props
}: Omit<ToolProps, 'isPressed' | 'onClick'> & { nodeType: string }) => {
  const { props: list } = useListToolbarButton(
    useListToolbarButtonState({ nodeType }),
  );
  return <Tool {...props} isPressed={list.pressed} onClick={list.onClick} />;
};

/** Offers only formatting that Markdown can store, so nothing is lost on save. */
export const EditorToolbar = ({
  uploadImage,
}: {
  uploadImage?: UploadImage;
}) => {
  const t = useTranslations('editor');
  return (
    <TooltipProvider>
      <fieldset className="flex flex-wrap items-center gap-1 border-b p-1">
        <legend className="sr-only">{t('toolbar')}</legend>
        <BlockTool
          nodeType={KEYS.h2}
          label={t('heading2')}
          icon={Heading2Icon}
        />
        <BlockTool
          nodeType={KEYS.h3}
          label={t('heading3')}
          icon={Heading3Icon}
        />
        <BlockTool
          nodeType={KEYS.blockquote}
          label={t('quote')}
          icon={QuoteIcon}
        />
        <MarkTool nodeType={KEYS.bold} label={t('bold')} icon={BoldIcon} />
        <MarkTool
          nodeType={KEYS.italic}
          label={t('italic')}
          icon={ItalicIcon}
        />
        <MarkTool
          nodeType={KEYS.strikethrough}
          label={t('strikethrough')}
          icon={StrikethroughIcon}
        />
        <MarkTool nodeType={KEYS.code} label={t('code')} icon={CodeIcon} />
        <ListTool
          nodeType={KEYS.ul}
          label={t('bulletedList')}
          icon={ListIcon}
        />
        <ListTool
          nodeType={KEYS.ol}
          label={t('numberedList')}
          icon={ListOrderedIcon}
        />
        {uploadImage ? <ImageTool uploadImage={uploadImage} /> : null}
      </fieldset>
    </TooltipProvider>
  );
};
