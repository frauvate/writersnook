export function LoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="error" role="alert">
      <p>{message}</p>
      <button className="button" onClick={onRetry}>Yeniden dene</button>
    </div>
  )
}
