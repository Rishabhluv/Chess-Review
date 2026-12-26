// playerform.tsx
import { useState } from "react";
 
interface PlayerFormProps {
  loading: boolean;
  onSubmit: (username: string) => void;
  label?: string;
}
 
function PlayerForm({ loading, onSubmit, label = "Show games" }: PlayerFormProps) {
  const [username, setUsername] = useState("");
 
  return (
    <form
      className="player-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (username.trim()) onSubmit(username.trim());
      }}
    >
      <input
        aria-label="Chess.com username"
        placeholder="Chess.com username"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        value={username}
        onChange={(event) => setUsername(event.target.value)}
      />
      <button type="submit" className="button-primary" disabled={loading}>
        {loading ? "Loading…" : label}
      </button>
    </form>
  );
}
 
export default PlayerForm;