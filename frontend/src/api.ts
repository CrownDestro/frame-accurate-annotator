export type VideoSummary = {
  id: number;
  name: string;
  width: number;
  height: number;
  frame_count: number;
};

export type VideoDetails = VideoSummary & {
  // The display time of every frame in seconds. The index is the frame number.
  frame_times: number[];
};

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, options);
  } catch {
    // fetch throws only when the server cannot be reached at all.
    throw new Error("The server cannot be reached. Check that it is running, then try again.");
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const hasMessage = typeof body?.detail === "string";
    throw new Error(hasMessage ? body.detail : `The server returned error ${response.status}.`);
  }
  return response.json();
}

export function listVideos() {
  return request<VideoSummary[]>("/videos");
}

export function getVideo(id: number) {
  return request<VideoDetails>(`/videos/${id}`);
}

export function uploadVideo(file: File) {
  const form = new FormData();
  form.append("file", file);
  return request<{ id: number; frame_count: number }>("/videos", { method: "POST", body: form });
}
