"use client";

import { useLayoutEffect, useRef } from "react";

import type { GetCodeOutputSchema, SnapshotSchema } from "@ovr/api/contracts/snapshots";
import { Skeleton } from "@ovr/ui/components/skeleton";
import { Typography, TypographySkeleton } from "@ovr/ui/components/typography";

import { ExternalLink } from "@/lib/components/external-link/ExternalLink";
import { MultiLineCodeBlock } from "@/lib/components/multi-line-code-block/MultiLineCodeBlock";
import { MultiLineCodeBlockBody } from "@/lib/components/multi-line-code-block/MultiLineCodeBlockBody";
import { MultiLineCodeBlockCopyButton } from "@/lib/components/multi-line-code-block/MultiLineCodeBlockCopyButton";
import { MultiLineCodeBlockFilename } from "@/lib/components/multi-line-code-block/MultiLineCodeBlockFilename";
import { MultiLineCodeBlockHeader } from "@/lib/components/multi-line-code-block/MultiLineCodeBlockHeader";
import { MultiLineCodeBlockLabel } from "@/lib/components/multi-line-code-block/MultiLineCodeBlockLabel";
import { MultiLineCodeBlockLine } from "@/lib/components/multi-line-code-block/MultiLineCodeBlockLine";
import { MultiLineCodeBlockLineCount } from "@/lib/components/multi-line-code-block/MultiLineCodeBlockLineCount";
import { MultiLineCodeBlockToken } from "@/lib/components/multi-line-code-block/MultiLineCodeBlockToken";

export type SnapshotCodeProps = {
  code: GetCodeOutputSchema["code"];
  fileUrl: SnapshotSchema["fileUrl"];
};

export const SnapshotCode = ({ code, fileUrl }: SnapshotCodeProps) => {
  const bodyRef = useRef<HTMLDivElement>(null);
  const highlightedLineRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!bodyRef.current || !highlightedLineRef.current) {
      return;
    }

    bodyRef.current.scrollTop =
      highlightedLineRef.current.offsetTop - bodyRef.current.clientHeight / 2;
  }, [code]);

  if (!code) {
    return <Typography variant="body-muted">no code to show</Typography>;
  }

  const lines = code.content.trimEnd().split(/\r?\n/);
  const filename = code.file.split("/").at(-1);

  return (
    <MultiLineCodeBlock lines={lines} className="flex min-h-0 flex-col">
      <MultiLineCodeBlockHeader className="shrink-0">
        <MultiLineCodeBlockLabel>code</MultiLineCodeBlockLabel>
        {fileUrl ? (
          <ExternalLink href={fileUrl} className="min-w-0 shrink normal-case">
            <span className="truncate">{filename}</span>
          </ExternalLink>
        ) : (
          <MultiLineCodeBlockFilename>{filename}</MultiLineCodeBlockFilename>
        )}
        <MultiLineCodeBlockLineCount />
        <MultiLineCodeBlockCopyButton />
      </MultiLineCodeBlockHeader>
      <MultiLineCodeBlockBody ref={bodyRef} className="relative min-h-0 overflow-y-auto">
        {lines.map((line, index) => {
          const lineNumber = index + 1;
          const highlighted = lineNumber === code.line;

          return (
            <MultiLineCodeBlockLine
              key={lineNumber}
              ref={highlighted ? highlightedLineRef : undefined}
              lineNumber={lineNumber}
              highlighted={highlighted}
            >
              {code.tokens?.[index]?.map((token, tokenIndex) => (
                <MultiLineCodeBlockToken key={tokenIndex} tone={token.tone}>
                  {token.content}
                </MultiLineCodeBlockToken>
              )) ?? line}
            </MultiLineCodeBlockLine>
          );
        })}
      </MultiLineCodeBlockBody>
    </MultiLineCodeBlock>
  );
};

export const SnapshotCodeSkeleton = () => (
  <MultiLineCodeBlock lines={[]}>
    <MultiLineCodeBlockHeader>
      <MultiLineCodeBlockLabel>code</MultiLineCodeBlockLabel>
      <TypographySkeleton variant="body-sm" className="w-32" />
      <TypographySkeleton variant="body-sm" className="ml-auto w-12 shrink-0" />
      <Skeleton className="h-6 w-16 shrink-0 rounded-lg" />
    </MultiLineCodeBlockHeader>
    <MultiLineCodeBlockBody aria-hidden>
      {["w-60", "w-48", "w-36", "w-64", "w-40", "w-52"].map((width) => (
        <div key={width} className="flex items-start gap-3 px-3">
          <TypographySkeleton variant="code" className="w-5 shrink-0" />
          <TypographySkeleton variant="code" className={width} />
        </div>
      ))}
    </MultiLineCodeBlockBody>
  </MultiLineCodeBlock>
);
