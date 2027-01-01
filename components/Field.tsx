import { cloneElement, type ReactElement } from 'react';

type Control = ReactElement<{ 'aria-invalid'?: boolean; 'aria-describedby'?: string }>;
type Props = {
  id: string; label: string; hint?: string; error?: string;
  /** 必填時傳入「必填」字樣（dict().form.required），標籤後會加上紅色標示 */
  must?: string;
  /** 表單上方已有 ErrorSummary 時設為 true，避免螢幕報讀把每一欄的錯誤各唸一次 */
  quiet?: boolean;
  children: Control;
};

export const Must = ({ text }: { text: string }) => <span className="ml-1.5 whitespace-nowrap text-xs font-bold text-danger">{text}</span>;

// 標籤＋輸入＋提示／錯誤；有錯誤時輸入框自動變紅框（.input[aria-invalid]）並和說明關聯
export default function Field({ id, label, hint, error, must, quiet = false, children }: Props) {
  const noteId = error || hint ? `${id}-note` : undefined;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold text-foreground">{label}{must && <Must text={must} />}</label>
      {cloneElement(children, { 'aria-invalid': error ? true : undefined, 'aria-describedby': noteId })}
      {error ? (
        <p id={noteId} role={quiet ? undefined : 'alert'} className="text-sm font-bold text-danger">{error}</p>
      ) : hint ? (
        <p id={noteId} className="text-sm text-muted-fg">{hint}</p>
      ) : null}
    </div>
  );
}
