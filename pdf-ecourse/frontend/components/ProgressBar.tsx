export default function ProgressBar({ percentage }: { percentage: number }) {
  return (
    <div>
      <div className="flex justify-between text-xs text-ink/60 mb-1">
        <span>Progress</span>
        <span>{percentage}%</span>
      </div>
      <div className="h-2 rounded-full bg-accentSoft overflow-hidden">
        <div className="h-full bg-accent transition-all" style={{ width: `${percentage}%` }} />
      </div>
    </div>
  );
}
