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

// All four numbers are pixels of the original video, never of the screen.
export type Rect = { x: number; y: number; w: number; h: number };

export type NewBox = Rect & { frame_index: number; label: string };

export type SavedBox = NewBox & { id: number; version: number };

export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly body: any) {
    super(message);
  }
}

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
    const message = hasMessage ? body.detail : `The server returned error ${response.status}.`;
    throw new ApiError(message, response.status, body);
  }
  return response.status === 204 ? (undefined as T) : response.json();
}

export function listVideos() {
  return request<VideoSummary[]>("/videos");
}

// The id can come from the page address, so it may be text.
export function getVideo(id: number | string) {
  return request<VideoDetails>(`/videos/${encodeURIComponent(id)}`);
}

export function uploadVideo(file: File) {
  const form = new FormData();
  form.append("file", file);
  return request<{ id: number; frame_count: number }>("/videos", { method: "POST", body: form });
}

function jsonOptions(method: string, body: object): RequestInit {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

export function listBoxes(videoId: number) {
  return request<SavedBox[]>(`/videos/${videoId}/boxes`);
}

export function createBox(videoId: number, box: NewBox) {
  return request<SavedBox>(`/videos/${videoId}/boxes`, jsonOptions("POST", box));
}

export function updateBox(videoId: number, boxId: number, version: number, box: NewBox) {
  const changes = { ...box, version };
  return request<SavedBox>(`/videos/${videoId}/boxes/${boxId}`, jsonOptions("PATCH", changes));
}

export function deleteBox(videoId: number, boxId: number) {
  return request<void>(`/videos/${videoId}/boxes/${boxId}`, { method: "DELETE" });
}
