import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Loader2, Paperclip, Send, X, AlertCircle, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { chatApi } from "@/api/chat.api";
import { extractErrorMessage } from "@/lib/apiClient";
import { cn } from "@/lib/utils";
import { FILE_ACCEPT, MAX_FILES_PER_MESSAGE, formatBytes, isImageName, validateFile } from "@/lib/chat";

// Text box + file picker. Files upload as soon as they are chosen; the message
// is sent with the ids of the finished uploads. `addFiles` is exposed so the
// thread can feed it dropped files.
const Composer = forwardRef(function Composer({ sending, onSend, onTyping }, ref) {
  const [text, setText] = useState("");
  const [items, setItems] = useState([]); // {key,file,status,progress,attachment,preview,error}
  const inputRef = useRef(null);
  const textRef = useRef(null);
  const typingTimer = useRef(null);
  const lastTypingSent = useRef(0);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const patch = (key, changes) => setItems((list) => list.map((i) => (i.key === key ? { ...i, ...changes } : i)));

  const addFiles = useCallback((fileList) => {
    const files = [...fileList];
    const room = MAX_FILES_PER_MESSAGE - itemsRef.current.length;
    if (files.length > room) toast.error(`You can attach up to ${MAX_FILES_PER_MESSAGE} files per message`);
    files.slice(0, Math.max(room, 0)).forEach((file) => {
      const key = `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`;
      const error = validateFile(file);
      const preview = !error && isImageName(file.name) ? URL.createObjectURL(file) : null;
      setItems((list) => [...list, { key, file, status: error ? "error" : "uploading", progress: 0, preview, error }]);
      if (error) return;
      chatApi
        .upload(file, (progress) => patch(key, { progress }))
        .then((attachment) => patch(key, { status: "done", progress: 100, attachment }))
        .catch((err) => patch(key, { status: "error", error: extractErrorMessage(err) }));
    });
  }, []);

  useImperativeHandle(ref, () => ({ addFiles }), [addFiles]);

  useEffect(
    () => () => {
      clearTimeout(typingTimer.current);
      itemsRef.current.forEach((i) => i.preview && URL.revokeObjectURL(i.preview));
    },
    []
  );

  function removeItem(key) {
    setItems((list) => {
      list.filter((i) => i.key === key && i.preview).forEach((i) => URL.revokeObjectURL(i.preview));
      return list.filter((i) => i.key !== key);
    });
  }

  function handleChange(e) {
    setText(e.target.value);
    const now = Date.now();
    if (now - lastTypingSent.current > 2500) {
      lastTypingSent.current = now;
      onTyping(true);
    }
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      lastTypingSent.current = 0;
      onTyping(false);
    }, 2500);
  }

  const uploading = items.some((i) => i.status === "uploading");
  const ready = items.filter((i) => i.status === "done");
  const canSend = !sending && !uploading && (text.trim().length > 0 || ready.length > 0);

  async function submit() {
    if (!canSend) return;
    clearTimeout(typingTimer.current);
    lastTypingSent.current = 0;
    onTyping(false);
    try {
      await onSend({ body: text.trim() || undefined, attachmentIds: ready.map((i) => i.attachment.id) });
      items.forEach((i) => i.preview && URL.revokeObjectURL(i.preview));
      setItems([]);
      setText("");
      textRef.current?.focus();
    } catch {
      /* the caller shows the error; keep the draft */
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  }

  function handlePaste(e) {
    const files = [...(e.clipboardData?.files || [])];
    if (files.length) {
      e.preventDefault();
      addFiles(files);
    }
  }

  return (
    <div className="border-t border-border bg-card p-3">
      {items.length ? (
        <div className="mb-2 flex flex-wrap gap-2">
          {items.map((i) => (
            <div key={i.key} className={cn("relative flex max-w-[220px] items-center gap-2 rounded-lg border px-2 py-1.5 text-xs", i.status === "error" ? "border-destructive/50 bg-destructive/10" : "border-border bg-secondary/50")}>
              {i.preview ? <img src={i.preview} alt="" className="h-9 w-9 rounded object-cover" /> : <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />}
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">{i.file.name}</p>
                <p className={cn("truncate", i.status === "error" ? "text-destructive" : "text-muted-foreground")}>
                  {i.status === "uploading" ? `Uploading… ${i.progress}%` : i.status === "error" ? i.error : formatBytes(i.file.size)}
                </p>
              </div>
              {i.status === "uploading" ? <Loader2 className="h-4 w-4 shrink-0 animate-spin text-muted-foreground" /> : null}
              {i.status === "error" ? <AlertCircle className="h-4 w-4 shrink-0 text-destructive" /> : null}
              <button onClick={() => removeItem(i.key)} className="rounded p-0.5 text-muted-foreground hover:text-foreground" aria-label="Remove file">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      <div className="flex items-end gap-2">
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={FILE_ACCEPT}
          className="hidden"
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = ""; // allow picking the same file again
          }}
        />
        <Button type="button" variant="ghost" size="icon" onClick={() => inputRef.current?.click()} title="Attach images, PDFs or files">
          <Paperclip className="h-5 w-5" />
        </Button>
        <textarea
          ref={textRef}
          value={text}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onPaste={handlePaste}
          rows={1}
          maxLength={4000}
          placeholder="Type a message…"
          className="max-h-32 min-h-[40px] flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
        />
        <Button type="button" size="icon" onClick={submit} disabled={!canSend} title="Send (Enter)">
          {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
        </Button>
      </div>
    </div>
  );
});

export default Composer;