import "./Toast.css";

export default function Toast({ message, preview }) {
  if (!message) return null;
  return (
    <div className="toast" role="status">
      <div className="toast__dot" />
      <div className="toast__body">
        <span className="toast__title">{message}</span>
        {preview && <pre className="toast__preview">{preview}</pre>}
      </div>
    </div>
  );
}
