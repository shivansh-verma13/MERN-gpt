// @vitest-environment jsdom
import { afterEach, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import MediaRoom from "./components/MediaRoom";
import type { Interview } from "./types";
vi.mock("./api", () => ({
  post: vi.fn().mockResolvedValue({ ok: true }),
  api: vi.fn().mockResolvedValue({ transcript: "A real transcript." }),
}));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const interview = {
  id: "test",
  format: "simulation",
  mode: "live",
  currentQuestion: "Explain your design.",
  version: 0,
} as Interview;
function stubRecording() {
  const track = {
    kind: "audio",
    readyState: "live",
    stop: vi.fn(),
    onended: null,
  };
  const s = {
    getTracks: () => [track],
    getAudioTracks: () => [track],
    getVideoTracks: () => [],
  };
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: vi.fn().mockResolvedValue(s) },
  });
  class Recorder {
    static isTypeSupported() {
      return true;
    }
    state = "inactive";
    ondataavailable: ((e: { data: Blob }) => void) | null = null;
    onstop: (() => void) | null = null;
    start() {
      this.state = "recording";
    }
    stop() {
      this.state = "inactive";
      this.ondataavailable?.({ data: new Blob(["synthetic recording"]) });
      this.onstop?.();
    }
  }
  vi.stubGlobal("MediaRecorder", Recorder);
  vi.stubGlobal(
    "MediaStream",
    class {
      constructor(public tracks: unknown[]) {}
    },
  );
}
it("requires fullscreen and devices, pauses on escape, resumes with a user action and cleans up devices", async () => {
  let full: Element | null = null;
  Object.defineProperty(document, "fullscreenElement", {
    configurable: true,
    get: () => full,
  });
  const enter = vi.fn(async () => {
    full = document.documentElement;
    document.dispatchEvent(new Event("fullscreenchange"));
  });
  Object.defineProperty(document.documentElement, "requestFullscreen", {
    configurable: true,
    value: enter,
  });
  Object.defineProperty(document, "exitFullscreen", {
    configurable: true,
    value: vi.fn(async () => {
      full = null;
    }),
  });
  const tracks = [
    { kind: "audio", readyState: "live", stop: vi.fn(), onended: null },
    { kind: "video", readyState: "live", stop: vi.fn(), onended: null },
  ];
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: vi.fn().mockResolvedValue({
        getTracks: () => tracks,
        getAudioTracks: () => [tracks[0]],
        getVideoTracks: () => [tracks[1]],
      }),
    },
  });
  const state = vi.fn();
  const view = render(
    <MediaRoom interview={interview} onState={state} onTranscript={vi.fn()} />,
  );
  expect(state).toHaveBeenLastCalledWith(
    expect.objectContaining({ locked: true }),
  );
  await screen.findByText("Ready to enter fullscreen");
  expect(enter).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole("button", { name: "Enter fullscreen & enable devices" }),
  );
  await waitFor(() =>
    expect(state).toHaveBeenLastCalledWith(
      expect.objectContaining({
        locked: false,
        fullscreen: true,
        camera: true,
        microphone: true,
      }),
    ),
  );
  full = null;
  document.dispatchEvent(new Event("fullscreenchange"));
  await screen.findByText("Interview paused");
  expect(state).toHaveBeenLastCalledWith(
    expect.objectContaining({ locked: true, fullscreen: false }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Resume interview" }));
  await waitFor(() => expect(enter).toHaveBeenCalledTimes(2));
  view.unmount();
  expect(tracks[0].stop).toHaveBeenCalled();
  expect(tracks[1].stop).toHaveBeenCalled();
});
it("permission rejection stays locked and gives a recoverable error", async () => {
  Object.defineProperty(document.documentElement, "requestFullscreen", {
    configurable: true,
    value: vi.fn().mockResolvedValue(undefined),
  });
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: {
      getUserMedia: vi.fn().mockRejectedValue(Error("Permission denied")),
    },
  });
  const state = vi.fn();
  render(
    <MediaRoom interview={interview} onState={state} onTranscript={vi.fn()} />,
  );
  await screen.findByText("Permission denied");
  expect(state).toHaveBeenLastCalledWith(
    expect.objectContaining({ locked: true }),
  );
});
it("records audio and local video, requires audio consent, transcribes to an editable answer and releases URLs", async () => {
  const { api } = await import("./api");
  stubRecording();
  const create = vi.fn(() => "blob:local-test"),
    revoke = vi.fn();
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: create,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: revoke,
  });
  const transcript = vi.fn();
  const view = render(
    <MediaRoom
      interview={{ ...interview, format: "video" }}
      onState={vi.fn()}
      onTranscript={transcript}
    />,
  );

  await screen.findByText("Your practice studio");
  fireEvent.click(screen.getByLabelText(/Also record video locally/));
  fireEvent.click(screen.getByRole("button", { name: "Record answer" }));
  fireEvent.click(screen.getByRole("button", { name: "Stop recording" }));
  expect(
    screen.getByRole("button", { name: "Transcribe answer" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("link", { name: "Download local video" }),
  ).toHaveAttribute("href", "blob:local-test");
  fireEvent.click(screen.getByLabelText(/Send this audio clip/));
  fireEvent.click(screen.getByRole("button", { name: "Transcribe answer" }));
  await waitFor(() =>
    expect(transcript).toHaveBeenCalledWith("A real transcript."),
  );
  expect(api).toHaveBeenCalledWith(
    "/interviews/test/transcribe",
    expect.objectContaining({
      body: expect.any(Blob),
      headers: expect.objectContaining({ "X-Audio-Consent": "true" }),
    }),
  );
  view.unmount();
  expect(revoke).toHaveBeenCalledWith("blob:local-test");
});
async function openAudio(mode: "demo" | "live") {
  stubRecording();
  const view = render(
    <MediaRoom
      interview={{ ...interview, format: "audio", mode }}
      onState={vi.fn()}
      onTranscript={vi.fn()}
    />,
  );
  await screen.findByText("Your practice studio");
  return view.container;
}
function recordClip() {
  fireEvent.click(screen.getByRole("button", { name: "Record answer" }));
  fireEvent.click(screen.getByRole("button", { name: "Stop recording" }));
}
it("a demo audio session never offers Gemini transcription", async () => {
  const room = await openAudio("demo");
  expect(room).toHaveTextContent(
    "Live captions are unavailable in this browser. Type your answer on the left.",
  );
  expect(room).not.toHaveTextContent("Gemini");
  fireEvent.click(screen.getByRole("button", { name: "Record answer" }));
  expect(room).not.toHaveTextContent("transcribing");
  fireEvent.click(screen.getByRole("button", { name: "Stop recording" }));
  expect(room).toHaveTextContent("Type your answer to continue.");
  expect(room).not.toHaveTextContent("Gemini");
  expect(screen.queryByRole("checkbox")).toBeNull();
  expect(
    screen.queryByRole("button", { name: "Transcribe answer" }),
  ).toBeNull();
  expect(screen.getByRole("button", { name: "Discard clip" })).toBeEnabled();
});
it("a demo session still offers live captions with their disclosure", async () => {
  vi.stubGlobal(
    "SpeechRecognition",
    class {
      start() {}
      abort() {}
    },
  );
  await openAudio("demo");
  const captions = screen.getByLabelText(
    /browser speech service may send audio/,
  );
  fireEvent.click(captions);
  expect(captions).toBeChecked();
});
it("a live audio session keeps the Gemini transcription controls", async () => {
  const room = await openAudio("live");
  expect(room).toHaveTextContent(
    "Record an answer and transcribe it with Gemini, or type on the left.",
  );
  expect(room).toHaveTextContent(
    "Audio clips are sent to Gemini only when you choose transcription.",
  );
  recordClip();
  expect(screen.getByLabelText(/Send this audio clip to Gemini/)).toBeEnabled();
  expect(
    screen.getByRole("button", { name: "Transcribe answer" }),
  ).toBeInTheDocument();
});
