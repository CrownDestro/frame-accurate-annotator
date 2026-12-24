import { useEffect, useState } from "react";
import { isServerReady } from "./api";

export default function App() {
  const [status, setStatus] = useState("Checking the server…");

  useEffect(() => {
    isServerReady().then((ready) =>
      setStatus(
        ready
          ? "Server and database are ready."
          : "The server or database is not ready. Wait a few seconds, then reload the page.",
      ),
    );
  }, []);

  return (
    <main>
      <h1>Frame-accurate annotator</h1>
      <p role="status">{status}</p>
    </main>
  );
}
