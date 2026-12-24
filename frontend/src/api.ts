export async function isServerReady(): Promise<boolean> {
  try {
    const response = await fetch("/health");
    return response.ok;
  } catch {
    // fetch throws when the server cannot be reached at all.
    return false;
  }
}
