import { Check, CheckCheck, Download, File, FileArchive, FileAudio, FileText, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { chatApi } from "@/api/chat.api";
import { extensionOf, formatBytes, formatTime } from "@/lib/chat";

function FileIcon({ name }) {
  const ext = extensionOf(name);
  if (["mp3", "wav", "m4a"].includes(ext)) return <FileAudio className="h-5 w-5 shrink-0" />;
  if (ext === "zip") return <FileArchive className="h-5 w-5 shrink-0" />;
  if (["pdf", "doc", "docx", "txt", "csv", "xls", "xlsx", "ppt", "pptx"].includes(ext)) return <FileText className="h-5 w-5 shrink-0" />;
  return <File className="h-5 w-5 shrink-0" />;
}

function Attachment({ a, mine, onMediaLoad }) {
  if (a.kind === "IMAGE") {
    return (
      <a href={chatApi.attachmentUrl(a.id)} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg">
        <img src={chatApi.attachmentUrl(a.id)} alt={a.fileName} loading="lazy" onLoad={onMediaLoad} className="max-h-64 max-w-full rounded-lg object-cover" />
      </a>
    );
  }
  const isPdf = a.mimeType === "application/pdf";
  return (
    <div className={cn("flex items-center gap-3 rounded-lg px-3 py-2", mine ? "bg-primary-foreground/15" : "bg-muted")}>
      <FileIcon name={a.fileName} />
      <a
        href={chatApi.attachmentUrl(a.id, !isPdf)}
        target={isPdf ? "_blank" : undefined}
        rel="noreferrer"
        className="min-w-0 flex-1"
        {...(isPdf ? {} : { download: a.fileName })}
      >
        <p className="truncate text-sm font-medium">{a.fileName}</p>
        <p className="text-[11px] opacity-70">{formatBytes(a.size)}</p>
      </a>
      <a href={chatApi.attachmentUrl(a.id, true)} download={a.fileName} title="Download" aria-label={`Download ${a.fileName}`} className="rounded-md p-1.5 hover:bg-black/10">
        <Download className="h-4 w-4" />
      </a>
    </div>
  );
}

export default function MessageBubble({ message, mine, read, onDelete, onMediaLoad }) {
  if (message.deleted) {
    return (
      <div className={cn("flex", mine ? "justify-end" : "justify-start")}>
        <p className="rounded-xl border border-dashed border-border px-3 py-1.5 text-xs text-muted-foreground">This message was deleted</p>
      </div>
    );
  }

  return (
    <div className={cn("group flex items-end gap-1", mine ? "justify-end" : "justify-start")}>
      {mine ? (
        <button type="button" onClick={() => onDelete(message)} aria-label="Delete message" title="Delete message" className="mb-1 rounded-md p-1 text-muted-foreground opacity-0 transition-opacity hover:text-destructive focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover:opacity-100">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      ) : null}
      <div className={cn("max-w-[80%] space-y-1.5 rounded-xl px-3 py-2 text-sm", mine ? "rounded-br bg-primary text-primary-foreground" : "rounded-bl border border-border bg-card text-foreground")}>
        {message.attachments.map((a) => (
          <Attachment key={a.id} a={a} mine={mine} onMediaLoad={onMediaLoad} />
        ))}
        {message.body ? <p className="whitespace-pre-wrap break-words">{message.body}</p> : null}
        <div className={cn("flex items-center justify-end gap-1 text-[11px] tabular-nums", mine ? "text-primary-foreground/70" : "text-muted-foreground")}>
          {formatTime(message.createdAt)}
          {mine ? read ? <CheckCheck className="h-3.5 w-3.5" aria-label="Read" /> : <Check className="h-3.5 w-3.5" aria-label="Sent" /> : null}
        </div>
      </div>
    </div>
  );
}