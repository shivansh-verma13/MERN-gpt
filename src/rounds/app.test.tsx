// @vitest-environment jsdom
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import {
  render,
  screen,
  cleanup,
  fireEvent,
  act,
} from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import App from "../App";
import FirstPage from "./FirstPage";
import Robot from "./Robot";
import { api, post, ApiError } from "../api";

vi.mock("../api", () => {
  class ApiError extends Error {
    constructor(
      public status: number,
      message: string,
    ) {
      super(message);
    }
  }
  return { api: vi.fn(), post: vi.fn(), setCsrf: vi.fn(), ApiError };
});
const mockApi = vi.mocked(api);

function media(...matching: string[]) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: matching.some((part) => query.includes(part)),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}
const user = { id: "u", name: "Test", demo: false };
const saved = {
  id: "i1",
  format: "text",
  profile: {
    role: "OLD ROLE",
    level: "early-career",
    focus: "full-stack",
    resume: "x",
    job: "y",
  },
  questions: [{ text: "Q?", category: "c", contextQuote: "q" }],
  cursor: 0,
  pendingFollowUp: null,
  followUpUsed: false,
  turns: [],
  status: "active",
  version: 1,
  mode: "demo",
  createdAt: "2027-01-01",
  updatedAt: "2027-01-01",
  currentQuestion: "Q?",
  report: {
    completed: false,
    answered: 0,
    primaryAnswered: 0,
    strengths: [],
    nextSteps: [],
    disclaimer: "",
  },
};
// A server that knows who is signed in.
function server({ signedIn = false, interview = saved as object } = {}) {
  const state = { signedIn, up: true };
  mockApi.mockImplementation((async (path: string) => {
    if (!state.up) throw Error("starting");
    if (path === "/config")
      return {
        demoEnabled: false,
        mode: "demo",
        dailyLimit: 10,
        provider: "Gemini",
      };
    if (path === "/auth/me") {
      if (!state.signedIn) throw new ApiError(401, "Sign in.");
      return { user, csrf: "c" };
    }
    if (path === "/interviews/i1") return interview;
    return { items: [], hasMore: false };
  }) as typeof api);
  vi.mocked(post).mockImplementation((async (path: string) => {
    state.signedIn = path !== "/auth/logout";
    return { user, csrf: "c" };
  }) as typeof post);
  return state;
}

beforeEach(() => {
  mockApi.mockReset();
  vi.mocked(post).mockReset();
  media();
  sessionStorage.clear();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const settle = () => act(async () => {});
const role = () => screen.getByLabelText("What are you preparing for?");
const type = (element: HTMLElement, value: string) =>
  fireEvent.change(element, { target: { value } });
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
async function open() {
  const view = render(<App />);
  await settle();
  return view;
}
async function signIn() {
  type(screen.getByLabelText("Email"), "a@b.co");
  type(screen.getByLabelText("Password"), "0123456789");
  press("Sign in");
  await settle();
}
const sidebar = () => document.querySelector(".sidebar")!;
const repoAddress = "https://github.com/you/project";

describe("people's work", () => {
  it("keeps the boxes through sign-in", async () => {
    server();
    await open();
    type(role(), "Nurse");
    press("Résumé");
    type(screen.getByLabelText("Your résumé"), "Ran a ward.");
    press("Job post");
    type(screen.getByLabelText("Job description"), "Night shifts.");
    press("Start");
    await signIn();
    expect(screen.getByLabelText("Target role")).toHaveValue("Nurse");
    expect(screen.getByLabelText("Résumé / experience")).toHaveValue(
      "Ran a ward.",
    );
    expect(screen.getByLabelText("Job description")).toHaveValue(
      "Night shifts.",
    );
  });
  it("is cleared by signing out, so the next person doesn't see it", async () => {
    server();
    await open();
    type(role(), "Nurse");
    press("Résumé");
    type(screen.getByLabelText("Your résumé"), "Ran a ward.");
    press("Start");
    await signIn();
    press("Sign out");
    await settle();
    expect(role()).toHaveValue("");
    expect(screen.getByLabelText("Your résumé")).toHaveValue("");
    fireEvent.click(screen.getByRole("link", { name: "Sign in" }));
    await signIn();
    expect(screen.getByLabelText("Résumé / experience")).toHaveValue("");
  });
  it("opens the saved interview when nothing new was typed", async () => {
    server();
    sessionStorage.setItem("interview:u", "i1");
    await open();
    fireEvent.click(screen.getByRole("link", { name: "Sign in" }));
    await signIn();
    expect(screen.getByLabelText("Your answer")).toBeVisible();
  });
  it.each(["Start", "Sign in"])(
    "lets a new start typed before %s win over the saved interview",
    async (way) => {
      server();
      sessionStorage.setItem("interview:u", "i1");
      await open();
      type(role(), "NEW ROLE");
      if (way === "Start") press("Start");
      else fireEvent.click(screen.getByRole("link", { name: "Sign in" }));
      await signIn();
      expect(screen.getByLabelText("Target role")).toHaveValue("NEW ROLE");
      expect(screen.queryByLabelText("Your answer")).toBeNull();
      expect(mockApi).not.toHaveBeenCalledWith(
        "/interviews/i1",
        expect.objectContaining({ method: "DELETE" }),
      );
    },
  );
});

describe("the first page and back", () => {
  async function goAndReturn() {
    press("First page");
    await settle();
    fireEvent.click(screen.getByRole("link", { name: "Your practice" }));
    await settle();
  }
  it("keeps a half-typed answer, and hides the page it left", async () => {
    server({ signedIn: true });
    sessionStorage.setItem("interview:u", "i1");
    await open();
    type(screen.getByLabelText("Your answer"), "my long unsent answer");
    press("First page");
    expect(
      screen.getByRole("heading", {
        name: "Practise the interview before the real one.",
      }),
    ).toHaveFocus();
    expect(screen.queryByRole("textbox", { name: /Your answer/ })).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "Your practice" }));
    expect(screen.getByLabelText("Your answer")).toHaveValue(
      "my long unsent answer",
    );
  });
  it("keeps edits to the setup form", async () => {
    server({ signedIn: true });
    await open();
    type(screen.getByLabelText("Target role"), "Pilot");
    await goAndReturn();
    expect(screen.getByLabelText("Target role")).toHaveValue("Pilot");
  });
  it("opens the setup with the new words only on Start", async () => {
    server({ signedIn: true });
    sessionStorage.setItem("interview:u", "i1");
    await open();
    press("First page");
    type(role(), "Chef");
    press("Start");
    await settle();
    expect(screen.getByLabelText("Target role")).toHaveValue("Chef");
    expect(
      screen.getByRole("heading", { name: /Practice with purpose/ }),
    ).toHaveFocus();
  });
  it("turns the microphone off while the interview is hidden", async () => {
    server({ signedIn: true, interview: { ...saved, format: "audio" } });
    sessionStorage.setItem("interview:u", "i1");
    const stop = vi.fn();
    const track = { kind: "audio", readyState: "live", stop, onended: null };
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [track],
          getAudioTracks: () => [track],
          getVideoTracks: () => [],
        }),
      },
    });
    await open();
    expect(stop).not.toHaveBeenCalled();
    press("First page");
    expect(stop).toHaveBeenCalled();
  });
  it("focuses the heading after Back", async () => {
    server();
    await open();
    fireEvent.click(screen.getByRole("link", { name: "Sign in" }));
    press("Back to the first page");
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });
});

describe("the phone menu", () => {
  beforeEach(() => media("max-width: 700px"));
  it("is inert while closed, however the practice page was reached", async () => {
    server({ signedIn: true });
    await open();
    expect(sidebar()).toHaveAttribute("inert");
    press("First page");
    fireEvent.click(screen.getByRole("link", { name: "Your practice" }));
    expect(sidebar()).toHaveAttribute("inert");
  });
  it("is inert after a Start that waited for the server", async () => {
    vi.useFakeTimers();
    const state = server({ signedIn: true });
    state.up = false;
    await open();
    type(role(), "Nurse");
    press("Start");
    state.up = true;
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(sidebar()).toHaveAttribute("inert");
  });
  it("opens and closes, with Escape too", async () => {
    server({ signedIn: true });
    await open();
    press("Open navigation");
    expect(sidebar()).toHaveClass("open");
    expect(sidebar()).not.toHaveAttribute("inert");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(sidebar()).not.toHaveClass("open");
    expect(sidebar()).toHaveAttribute("inert");
  });
});

describe("waiting for the server", () => {
  it("wakes the server on opening", async () => {
    server();
    const fetched = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("fetch", fetched);
    vi.stubEnv("VITE_API_WAKE_URL", "https://api.example.test");
    await open();
    expect(fetched).toHaveBeenCalledWith("https://api.example.test/health", {
      mode: "no-cors",
    });
  });
  it("gives up on a request that never answers, and ignores it later", async () => {
    vi.useFakeTimers();
    let answer: (value: object) => void = () => {};
    let signal: AbortSignal | undefined;
    mockApi.mockImplementation(((_: string, options?: RequestInit) => {
      signal = options?.signal ?? undefined;
      return new Promise<object>((resolve) => (answer = resolve));
    }) as typeof api);
    await open();
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    type(role(), "Nurse");
    press("Start");
    await act(() => vi.advanceTimersByTimeAsync(89_000));
    expect(screen.queryByRole("alert")).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(2_000));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The server didn't answer.",
    );
    expect(signal?.aborted).toBe(true);
    await act(async () => answer({ mode: "demo" }));
    expect(screen.getByRole("alert")).toBeVisible();
    expect(screen.queryByLabelText("Password")).toBeNull();
    press("Start");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("status")).toHaveTextContent("Waking the server.");
  });
  it("says so when nobody pressed Start and the server stays down", async () => {
    vi.useFakeTimers();
    mockApi.mockRejectedValue(Error("down"));
    await open();
    await act(() => vi.advanceTimersByTimeAsync(91_000));
    expect(screen.getByRole("status")).toHaveTextContent(
      "We can't reach the server, so you can't sign in or open saved practice. Press Start or Sign in to try again.",
    );
  });
  it("stops waiting when the sample is asked for", async () => {
    vi.useFakeTimers();
    const state = server();
    state.up = false;
    await open();
    type(role(), "Nurse");
    press("Start");
    press(/Try a sample/);
    expect(screen.getByRole("status")).toHaveTextContent(
      "The sample round isn't ready yet.",
    );
    state.up = true;
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(screen.queryByLabelText("Password")).toBeNull();
  });
  it("trims and checks what was edited after Start", async () => {
    vi.useFakeTimers();
    const state = server({ signedIn: true });
    state.up = false;
    await open();
    type(role(), "Nurse");
    press("Start");
    type(role(), "  x ");
    state.up = true;
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(screen.getByRole("alert")).toHaveTextContent("at least 3 letters");
    expect(screen.getByLabelText("Target role")).not.toBeVisible();
    type(role(), "  Midwife  ");
    press("Start");
    await settle();
    expect(screen.getByLabelText("Target role")).toHaveValue("Midwife");
  });
});

describe("a repo without a résumé", () => {
  it("turns the note into an error tied to the repo field", () => {
    render(<FirstPage onStart={vi.fn()} onSample={vi.fn()} />);
    type(role(), "Backend developer");
    press("Code");
    const field = screen.getByLabelText("Public GitHub repo");
    type(field, repoAddress);
    expect(screen.queryByRole("alert")).toBeNull();
    press("Start");
    const alert = screen.getByRole("alert");
    expect(alert).toHaveClass("lab-error");
    expect(alert).toHaveTextContent("so add your résumé too.");
    expect(screen.getAllByText(/so add your résumé too/)).toHaveLength(1);
    expect(field).toHaveAttribute("aria-invalid", "true");
    expect(field).toHaveAttribute("aria-describedby", alert.id);
    expect(field).toHaveFocus();
  });
});

describe("pausing the robot", () => {
  const loop = () => document.querySelector(".lab-loop");
  const still = () => fireEvent.load(document.querySelector("img")!);
  it("drops the loop, and remembers that", () => {
    render(<Robot scene="reading" />);
    still();
    expect(loop()).not.toBeNull();
    press("Pause the robot");
    expect(loop()).toBeNull();
    expect(
      screen.getByRole("button", { name: "Play the robot" }),
    ).toBeVisible();
    cleanup();
    render(<Robot scene="reading" />);
    still();
    expect(loop()).toBeNull();
    press("Play the robot");
    expect(loop()).not.toBeNull();
  });
  it("lasts for the visit when storage is blocked", () => {
    const blocked = () => {
      throw Error("blocked");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    render(<Robot scene="reading" />);
    still();
    press("Pause the robot");
    cleanup();
    render(<Robot scene="reading" />);
    still();
    expect(loop()).toBeNull();
    press("Play the robot");
  });
  it("has no button with reduced motion", () => {
    media("reduced-motion");
    render(<Robot scene="reading" />);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
