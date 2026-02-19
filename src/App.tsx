import AutomationEditorPage from "./features/editor/AutomationEditorPage";
import MdrPublicPreviewPage from "./features/mdr/MdrPublicPreviewPage";
import { useAppRouter } from "./features/navigation/router";

function App() {
  const { route, navigate } = useAppRouter();

  if (route.view === "mdr_public" && route.params.slug) {
    return (
      <MdrPublicPreviewPage
        slug={route.params.slug}
        onBackToList={() => navigate("/")}
      />
    );
  }

  return <AutomationEditorPage />;
}

export default App;
