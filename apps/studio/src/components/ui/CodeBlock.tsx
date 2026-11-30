import React, { useEffect, useRef, useState } from "react";
import { Check, Copy, TriangleAlert } from "lucide-react";

type CopyStatus = "idle" | "copied" | "failed";

interface CodeBlockProps {
  code: string;
  /** Short name used in the copy button's accessible label. */
  label?: string;
  className?: string;
}

/**
 * Multi-line code with a copy control. The button stays inside the block so
 * long snippets scroll without pushing the action off screen.
 */
export const CodeBlock: React.FC<CodeBlockProps> = ({
  code,
  label = "snippet",
  className = "",
}) => {
  const [status, setStatus] = useState<CopyStatus>("idle");
  const resetTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);
    };
  }, []);

  const handleCopy = async () => {
    if (resetTimer.current !== null) window.clearTimeout(resetTimer.current);

    try {
      await navigator.clipboard.writeText(code);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }

    resetTimer.current = window.setTimeout(() => {
      setStatus("idle");
      resetTimer.current = null;
    }, 3000);
  };

  return (
    <div className={`flex flex-col gap-2 ${className}`.trim()}>
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-xs uppercase tracking-[0.08em] text-warm-grey">
          {label}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="notebook-btn notebook-btn--secondary notebook-btn--sm"
          aria-label={`Copy ${label}`}
        >
          {status === "copied" ? (
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          ) : status === "failed" ? (
            <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{status === "copied" ? "Copied" : status === "failed" ? "Retry" : "Copy"}</span>
        </button>
      </div>
      <pre className="notebook-code">
        <code>{code}</code>
      </pre>
      {status === "failed" ? (
        <p className="text-sm leading-relaxed text-crimson">
          Could not copy automatically. Select the code and copy it manually.
        </p>
      ) : null}
      <p className="sr-only" role="status" aria-live="polite">
        {status === "copied"
          ? `${label} copied to clipboard.`
          : status === "failed"
            ? `Could not copy ${label}. Select the code and copy it manually.`
            : ""}
      </p>
    </div>
  );
};
