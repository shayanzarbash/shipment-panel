"use client";

import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { isApplicationErrorCode } from "@/src/shared/errors";
import { normalizePlainTextInput } from "@/src/shared/security";
import { getResolutionSubmissionBlocker } from "../model/resolve-exception-policy";

interface ResolutionFormValues {
  resolutionNote: string;
}

export interface ResolutionFormMessages {
  alreadyResolved: string;
  conflict: string;
  failed: string;
  fieldset: string;
  networkReadOnly: string;
  networkReadOnlyAction: string;
  networkUnavailable: string;
  note: string;
  noteMaxLength: string;
  noteMinLength: string;
  noteRequired: string;
  notAllowed: string;
  permissionDenied: string;
  resolved: string;
  submit: string;
  submitting: string;
  success: string;
  unsaved: string;
}

export interface ResolutionFormProps {
  canResolveException: boolean;
  exceptionId: string;
  initialNoteError?: string;
  initialRootError?: string;
  initialStatusMessage?: string;
  initialValue?: string;
  isOffline: boolean;
  isPending?: boolean;
  isResolved: boolean;
  messages: ResolutionFormMessages;
  onResolve: (resolutionNote: string) => Promise<unknown>;
}

export function ResolutionForm({
  canResolveException,
  exceptionId,
  initialNoteError,
  initialRootError,
  initialStatusMessage,
  initialValue = "",
  isOffline,
  isPending = false,
  isResolved,
  messages,
  onResolve,
}: ResolutionFormProps) {
  const errorSummaryRef = useRef<HTMLParagraphElement>(null);
  const [submissionStatusMessage, setSubmissionStatusMessage] = useState("");
  const {
    formState: { errors, isDirty, isSubmitting },
    handleSubmit,
    register,
    reset,
    setError,
  } = useForm<ResolutionFormValues>({
    defaultValues: {
      resolutionNote: initialValue,
    },
  });
  const noteId = `resolution-note-${exceptionId}`;
  const errorId = `resolution-error-${exceptionId}`;
  const statusId = `resolution-status-${exceptionId}`;
  const offlineId = `resolution-offline-${exceptionId}`;
  const permissionId = `resolution-permission-${exceptionId}`;
  const isBusy = isSubmitting || isPending;
  const isDisabled = isOffline || !canResolveException || isResolved || isBusy;
  const statusMessage = submissionStatusMessage || initialStatusMessage || "";

  useEffect(() => {
    if (!initialRootError) return;

    setError("root", {
      type: "preview",
      message: initialRootError,
    });
  }, [initialRootError, setError]);

  useEffect(() => {
    if (!initialNoteError) return;

    setError("resolutionNote", {
      type: "preview",
      message: initialNoteError,
    });
  }, [initialNoteError, setError]);

  useEffect(() => {
    if (!isDirty) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    if (errors.resolutionNote || errors.root) {
      errorSummaryRef.current?.focus();
    }
  }, [errors.resolutionNote, errors.root]);

  const onSubmit = handleSubmit(async ({ resolutionNote }) => {
    const blocker = getResolutionSubmissionBlocker({
      canResolveException,
      isOffline,
      isResolved,
    });

    if (blocker === "offline") {
      setError("root", {
        type: "offline",
        message: messages.networkUnavailable,
      });
      return;
    }

    if (blocker === "forbidden") {
      setError("root", {
        type: "authorization",
        message: messages.permissionDenied,
      });
      return;
    }

    if (blocker === "resolved") {
      setError("root", {
        type: "conflict",
        message: messages.alreadyResolved,
      });
      return;
    }

    setSubmissionStatusMessage(messages.submitting);

    try {
      await onResolve(normalizePlainTextInput(resolutionNote, 1000));
      setSubmissionStatusMessage(messages.success);
      reset({ resolutionNote: "" });
    } catch (error) {
      setSubmissionStatusMessage("");

      if (isApplicationErrorCode(error, "exceptionResolutionConflict")) {
        setError("root", {
          type: "conflict",
          message: messages.conflict,
        });
        return;
      }

      setError("root", {
        type: "server",
        message: messages.failed,
      });
    }
  });

  return (
    <form
      className="mt-4 grid gap-3"
      noValidate
      onSubmit={(event) => void onSubmit(event)}
    >
      <fieldset className="grid gap-3">
        <legend className="sr-only">{messages.fieldset}</legend>
        <div className="grid gap-2">
          <label className="text-xs font-medium text-[#5b6675]" htmlFor={noteId}>
            {messages.note}
          </label>
          <textarea
            {...register("resolutionNote", {
              required: messages.noteRequired,
              minLength: {
                value: 8,
                message: messages.noteMinLength,
              },
              maxLength: {
                value: 1000,
                message: messages.noteMaxLength,
              },
            })}
            aria-describedby={
              [
                errors.resolutionNote || errors.root ? errorId : undefined,
                isOffline ? offlineId : undefined,
                !canResolveException ? permissionId : undefined,
                statusId,
              ]
                .filter(Boolean)
                .join(" ") || undefined
            }
            aria-invalid={Boolean(errors.resolutionNote || errors.root)}
            aria-required="true"
            className="min-h-20 rounded-md border border-[#cfd6df] bg-white px-3 py-2 text-sm outline-none focus:border-[#476887] focus:ring-2 focus:ring-[#c8d7e4] disabled:bg-[#f9fafb]"
            disabled={isDisabled}
            id={noteId}
            maxLength={1000}
            required
          />
        </div>

        {isOffline ? (
          <p className="text-xs text-[#6f4e00]" id={offlineId}>
            {messages.networkReadOnly}
          </p>
        ) : null}

        {!canResolveException ? (
          <p className="text-xs text-[#6f4e00]" id={permissionId}>
            {messages.permissionDenied}
          </p>
        ) : null}

        {isDirty && !isResolved ? (
          <p className="text-xs text-[#6f4e00]">{messages.unsaved}</p>
        ) : null}

        {errors.resolutionNote || errors.root ? (
          <p
            className="text-xs text-[#8a1f1f]"
            id={errorId}
            ref={errorSummaryRef}
            role="alert"
            tabIndex={-1}
          >
            {errors.resolutionNote?.message ?? errors.root?.message}
          </p>
        ) : null}

        <p
          aria-live="polite"
          className={
            statusMessage
              ? "text-xs text-[#17643a]"
              : "sr-only"
          }
          id={statusId}
        >
          {statusMessage}
        </p>

        <button
          aria-busy={isBusy}
          className="h-10 rounded-md border border-[#476887] bg-[#476887] px-3 text-sm font-medium text-white transition-colors hover:bg-[#38566f] disabled:cursor-not-allowed disabled:border-[#cfd6df] disabled:bg-[#eef2f6] disabled:text-[#7b8794]"
          disabled={isDisabled}
          type="submit"
        >
          {isOffline
            ? messages.networkReadOnlyAction
            : !canResolveException
              ? messages.notAllowed
              : isResolved
                ? messages.resolved
                : messages.submit}
        </button>
      </fieldset>
    </form>
  );
}
