import { render, screen } from "@testing-library/react";
import AutomationEditorPage from "./AutomationEditorPage";

function resizeWindow(width: number) {
  Object.defineProperty(window, "innerWidth", {
    configurable: true,
    writable: true,
    value: width
  });
  window.dispatchEvent(new Event("resize"));
}

describe("AutomationEditorPage viewport guard", () => {
  it("shows desktop-required message under 1024px", () => {
    resizeWindow(900);

    render(<AutomationEditorPage />);

    expect(screen.getByText(/Desktop required/i)).toBeInTheDocument();
  });

  it("renders editor toolbar on desktop viewports", () => {
    resizeWindow(1366);

    render(<AutomationEditorPage />);

    expect(screen.getByRole("heading", { name: /Docyrus Automations/i })).toBeInTheDocument();
  });
});
