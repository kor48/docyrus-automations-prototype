import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

function resizeWindow(width: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width
  });
  window.dispatchEvent(new Event("resize"));
}

describe("App shell", () => {
  beforeEach(() => {
    resizeWindow(1366);
    window.localStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  it("renders automation editor on root path", () => {
    render(<App />);

    expect(screen.getByRole("heading", { name: /Docyrus Automations/i })).toBeInTheDocument();
  });

  it("opens MDR studio modal from toolbar button", async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole("button", { name: "MDR" }));

    expect(screen.getByRole("heading", { name: /MDR Forms/i })).toBeInTheDocument();
  });
});
