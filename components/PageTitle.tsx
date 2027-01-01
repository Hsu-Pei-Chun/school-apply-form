// 每一頁的標題與一句說明；大小與顏色只在這裡決定
export default function PageTitle({ title, intro, className = '' }: { title: string; intro?: string; className?: string }) {
  return (
    <div className={className}>
      <h1 className="text-2xl font-bold leading-snug text-primary sm:text-[28px]">{title}</h1>
      {intro && <p className="mt-1 text-muted-fg">{intro}</p>}
    </div>
  );
}
