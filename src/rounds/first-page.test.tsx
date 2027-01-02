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
import { api, ApiError } from "../api";
import { wake } from "./wake";

vi.mock("../api", () => {
  class ApiError extends Error {
    constructor(
      public status: number,
      message: string,
    ) {
      super(message);
    }
  }
  return {
    api: vi.fn(),
    post: vi.fn(),
    setCsrf: vi.fn(),
    ApiError,
  };
});
const mockApi = vi.mocked(api);

function media(...matching: string[]) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: matching.some((part) => query.includes(part)),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}
beforeEach(() => {
  mockApi.mockReset();
  media();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const role = () => screen.getByLabelText("What are you preparing for?");
const type = (element: HTMLElement, value: string) =>
  fireEvent.change(element, { target: { value } });
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const needResume =
  "Your code is used to check what your résumé says, so add your résumé too.";

describe("first page", () => {
  const show = () => {
    const onStart = vi.fn();
    const onSample = vi.fn();
    render(<FirstPage onStart={onStart} onSample={onSample} />);
    return { onStart, onSample };
  };
  it("has the headline and the labelled field", () => {
    show();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Practise the interview before the real one.",
    );
    expect(role()).toBeVisible();
  });
  it("starts with only a role", () => {
    const { onStart } = show();
    type(role(), "  Backend developer  ");
    press("Start");
    expect(onStart).toHaveBeenCalledWith({
      role: "Backend developer",
      job: "",
      resume: "",
      repo: "",
      format: "text",
    });
  });
  it("says in words that a role is needed", () => {
    const { onStart } = show();
    press("Start");
    expect(onStart).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Say what you're preparing for, in at least 3 letters.",
    );
    expect(role()).toHaveAttribute("aria-invalid", "true");
    expect(role()).toHaveFocus();
  });
  it.each([
    ["Résumé", "Your résumé"],
    ["Code", "Public GitHub repo"],
    ["Job post", "Job description"],
  ])("opens and closes the %s box without losing text", (button, label) => {
    show();
    const toggle = screen.getByRole("button", { name: button });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByLabelText(label)).not.toBeVisible();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    type(screen.getByLabelText(label), "https://github.com/you/project");
    fireEvent.click(toggle);
    expect(screen.getByLabelText(label)).not.toBeVisible();
    expect(toggle).toHaveAccessibleDescription("Added");
    fireEvent.click(toggle);
    expect(screen.getByLabelText(label)).toBeVisible();
    expect(screen.getByLabelText(label)).toHaveValue(
      "https://github.com/you/project",
    );
  });
  it("offers the résumé box when code is opened without a résumé", () => {
    show();
    press("Code");
    expect(screen.getByText(needResume)).toBeVisible();
    press("Add your résumé");
    expect(screen.getByLabelText("Your résumé")).toBeVisible();
    expect(screen.getByLabelText("Your résumé")).toHaveFocus();
    type(screen.getByLabelText("Your résumé"), "Built a sign-in.");
    press("Code");
    expect(screen.queryByText(needResume)).toBeNull();
  });
  it("stops a repo without a résumé and keeps what was typed", () => {
    const { onStart } = show();
    type(role(), "Backend developer");
    press("Code");
    type(
      screen.getByLabelText("Public GitHub repo"),
      "https://github.com/you/project",
    );
    press("Code");
    press("Start");
    expect(onStart).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(needResume);
    expect(screen.getByLabelText("Public GitHub repo")).toBeVisible();
    expect(role()).toHaveValue("Backend developer");
    expect(mockApi).not.toHaveBeenCalled();
  });
  it("says what a repo address looks like", () => {
    const { onStart } = show();
    type(role(), "Backend developer");
    press("Résumé");
    type(screen.getByLabelText("Your résumé"), "Built a sign-in.");
    press("Code");
    type(screen.getByLabelText("Public GitHub repo"), "github.com/you");
    press("Start");
    expect(onStart).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Use a public repo address, like https://github.com/you/project.",
    );
  });
  it("answers by typing and offers the other three ways", () => {
    const { onStart } = show();
    expect(screen.getByText(/You'll answer by typing/)).toBeInTheDocument();
    press("Other ways to answer");
    for (const name of [/Speaking/, /Video/, /Full screen/])
      expect(screen.getByRole("radio", { name })).toBeVisible();
    fireEvent.click(screen.getByRole("radio", { name: /Speaking/ }));
    expect(screen.getByText(/You'll answer by speaking/)).toBeInTheDocument();
    type(role(), "Nurse");
    press("Start");
    expect(onStart).toHaveBeenCalledWith(
      expect.objectContaining({ format: "audio" }),
    );
  });
  it("offers the sample", () => {
    const { onSample } = show();
    press(/Try a sample/);
    expect(onSample).toHaveBeenCalledOnce();
  });
});

describe("robot", () => {
  const images = (container: HTMLElement) =>
    [...container.querySelectorAll("img")].map((x) => x.getAttribute("src"));
  const loadStill = (container: HTMLElement) =>
    fireEvent.load(container.querySelector("img")!);
  it("shows the still at once, then only this scene's loop", () => {
    const { container } = render(<Robot scene="reading" />);
    expect(images(container)).toEqual(["/robot/d0.jpg"]);
    loadStill(container);
    expect(images(container)).toEqual(["/robot/d0.jpg", "/robot/d0-move.webp"]);
  });
  it("uses the phone pictures on a phone", () => {
    media("max-width");
    const { container } = render(<Robot scene="asking" />);
    loadStill(container);
    expect(images(container)).toEqual(["/robot/p1.jpg", "/robot/p1-move.webp"]);
  });
  it("never loads a loop with reduced motion", () => {
    media("reduced-motion");
    const { container } = render(<Robot scene="marking" />);
    loadStill(container);
    expect(images(container)).toEqual(["/robot/d2.jpg"]);
  });
  it("is still when asking and not talking", () => {
    const { container } = render(<Robot scene="asking" talking={false} />);
    loadStill(container);
    expect(images(container)).toEqual(["/robot/d1.jpg"]);
  });
});

describe("first page in the app", () => {
  const config = {
    demoEnabled: false,
    mode: "live",
    dailyLimit: 10,
    provider: "Gemini",
  };
  const signedOut = async (path: string) => {
    if (path === "/config") return config;
    if (path === "/auth/me") throw new ApiError(401, "Sign in.");
    return { items: [], hasMore: false };
  };
  const signedIn = async (path: string) => {
    if (path === "/config") return config;
    if (path === "/auth/me")
      return { user: { id: "u", name: "Test", demo: false }, csrf: "c" };
    return { items: [], hasMore: false };
  };
  const settle = () => act(async () => {});
  it("wakes the server straight, without waiting, only when told where", () => {
    const fetched = vi.fn(() => new Promise<Response>(() => {}));
    vi.stubGlobal("fetch", fetched);
    vi.stubEnv("VITE_API_WAKE_URL", "");
    wake();
    expect(fetched).not.toHaveBeenCalled();
    vi.stubEnv("VITE_API_WAKE_URL", "https://api.example.test/");
    wake();
    expect(fetched).toHaveBeenCalledWith("https://api.example.test/health", {
      mode: "no-cors",
    });
    vi.unstubAllEnvs();
  });
  it("tries the sample signed out without any API request", async () => {
    mockApi.mockImplementation(signedOut as typeof api);
    render(<App />);
    await settle();
    const before = mockApi.mock.calls.length;
    press(/Try a sample/);
    await settle();
    expect(mockApi.mock.calls).toHaveLength(before);
    expect(
      screen.getByText("The sample round isn't ready yet."),
    ).toBeInTheDocument();
  });
  it("asks a signed-out person to sign in and keeps what was typed", async () => {
    mockApi.mockImplementation(signedOut as typeof api);
    render(<App />);
    await settle();
    type(role(), "Backend developer");
    press("Start");
    expect(screen.getByRole("button", { name: "Sign in" })).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Welcome back." }),
    ).toHaveFocus();
    press("Back to the first page");
    expect(role()).toHaveValue("Backend developer");
  });
  it("says the server is waking, keeps trying, then asks for sign-in", async () => {
    vi.useFakeTimers();
    let awake = false;
    mockApi.mockImplementation((async (path: string) => {
      if (!awake) throw Error("Unexpected token <");
      return signedOut(path);
    }) as typeof api);
    render(<App />);
    await settle();
    type(role(), "Backend developer");
    press("Start");
    expect(screen.getByRole("status")).toHaveTextContent(
      "Waking the server. This can take about a minute.",
    );
    await act(() => vi.advanceTimersByTimeAsync(80_000));
    expect(screen.getByRole("status")).toHaveTextContent("Waking the server.");
    awake = true;
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
  });
  it("gives up after 90 seconds, in words, and can try again", async () => {
    vi.useFakeTimers();
    mockApi.mockRejectedValue(Error("down"));
    render(<App />);
    await settle();
    type(role(), "Backend developer");
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    press("Start");
    await act(() => vi.advanceTimersByTimeAsync(91_000));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "The server didn't answer. What you typed is still here. Press Start to try again.",
    );
    expect(role()).toHaveValue("Backend developer");
    const before = mockApi.mock.calls.length;
    press("Start");
    await settle();
    expect(mockApi.mock.calls.length).toBeGreaterThan(before);
  });
  it("takes a signed-in person to the practice start with their words", async () => {
    mockApi.mockImplementation(signedIn as typeof api);
    render(<App />);
    type(role(), "Backend developer");
    await settle();
    expect(screen.getByRole("link", { name: "Your practice" })).toBeVisible();
    press("Start");
    await settle();
    expect(screen.getByLabelText("Target role")).toHaveValue(
      "Backend developer",
    );
  });
  it("keeps the first page reachable from the practice pages", async () => {
    mockApi.mockImplementation(signedIn as typeof api);
    render(<App />);
    await settle();
    press("First page");
    expect(role()).toBeVisible();
  });
});
