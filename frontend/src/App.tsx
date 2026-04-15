import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CharacterCreator from "./components/CharacterCreator";
import AdventurersTable from "./components/AdventurersTable";

const queryClient = new QueryClient();

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <CharacterCreator />
      <AdventurersTable />
    </QueryClientProvider>
  );
}

export default App;
